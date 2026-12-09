// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import type { FastifyInstance, FastifyRequest } from 'fastify';
import { maskPersonalData } from '@kmbhelp/ai';
import type { Database } from '@kmbhelp/db';
import {
  mailboxListSchema,
  mailboxMessageSchema,
  mailboxReadSchema,
  mailcheckInputMax,
  mailcheckModels,
  mailTestActiveRequestSchema,
  mailTestActiveResultSchema,
  mailTestEmailMax,
  mailTestModelRequestSchema,
  mailTestModelResultSchema,
  mailTestPromptMax,
  mailTestPromptSaveResultSchema,
  mailTestPromptSaveSchema,
  mailTestPromptSchema,
  mailTestRequestSchema,
  mailTestResultSchema,
  publicErrors,
  resolveMailcheckModel,
  resolveMailcheckPrompt,
} from '@kmbhelp/shared';
import type { ZodError } from 'zod';
import { requireAdministrator } from './auth.js';
import { writeActivity } from './activity-log.js';
import { saveConfigValue } from './config-store.js';
import { inboxListCap, mailboxFromEnv, type InboundMail, type Mailbox } from './graph.js';
import { clientAddress, PublicError } from './http.js';
import {
  askOllama,
  defaultOllamaModel,
  defaultOllamaUrl,
  formatMailSource,
  listOllamaModels,
  mailcheckAiActive,
  mailcheckProvider,
  parsePastedMail,
  probeOllamaModel,
  type MailAsk,
  type MailExchange,
} from './ollama-mail.js';
import { listOpenRouterTextModels } from './openrouter-models.js';

function openRouterKey(env: NodeJS.ProcessEnv): string {
  return env.OPENROUTER_API_KEY?.trim() ?? '';
}

function openRouterModel(env: NodeJS.ProcessEnv): string {
  return env.OPENROUTER_MODEL?.trim() ?? '';
}

function mailcheckPrompt(env: NodeJS.ProcessEnv): string {
  return resolveMailcheckPrompt(env.MAILCHECK_AI_PROMPT);
}

const missingMail = {
  de: 'Die E-Mail fehlt.',
  en: 'The email is missing.',
};

export function registerAdminTests(
  app: FastifyInstance,
  options: {
    database: Database | undefined;
    adminAllowlist: string;
    now?: (() => Date) | undefined;
    env?: NodeJS.ProcessEnv | undefined;
    mailbox?: Mailbox | undefined;
    fetchImpl?: typeof fetch | undefined;
  },
): void {
  const now = options.now ?? (() => new Date());
  const env = options.env ?? process.env;

  function mailbox(): Mailbox {
    return options.mailbox ?? mailboxFromEnv(env, options.fetchImpl);
  }

  async function administrator(request: FastifyRequest, writing: boolean) {
    return requireAdministrator(options.database, request, options.adminAllowlist, now(), writing);
  }

  app.get('/api/v1/admin/mail-test', async (request) => {
    await administrator(request, false);
    const key = openRouterKey(env);
    const openRouterReady = key !== '';
    let openRouterModels: { id: string; name: string; promptCostPerMillion: number }[] = [];
    if (openRouterReady) {
      try {
        openRouterModels = await listOpenRouterTextModels({
          apiKey: key,
          fetchImpl: options.fetchImpl,
          env,
        });
      } catch {
        openRouterModels = [];
      }
    }
    const ollamaUrl = env.MAILCHECK_AI_URL?.trim() || defaultOllamaUrl;
    const selectedLocal = resolveMailcheckModel(env.MAILCHECK_AI_MODEL);
    let localModels = await listOllamaModels({
      baseUrl: ollamaUrl,
      fetchImpl: options.fetchImpl,
    });
    if (localModels.length === 0) localModels = [...mailcheckModels];
    if (selectedLocal !== '' && !localModels.includes(selectedLocal)) {
      localModels = [selectedLocal, ...localModels];
    }
    const selectedOpenRouter = openRouterModel(env);
    const provider = mailcheckProvider(env);
    return mailTestPromptSchema.parse({
      prompt: mailcheckPrompt(env),
      model: selectedLocal,
      models: localModels,
      openRouterModel: selectedOpenRouter,
      openRouterModels,
      openRouterReady,
      provider,
      active: mailcheckAiActive(env.MAILCHECK_AI_ACTIVE),
    });
  });

  app.post('/api/v1/admin/mail-test', async (request) => {
    const actor = await administrator(request, true);
    const parsed = mailTestRequestSchema.safeParse(request.body);
    if (!parsed.success) throw mailTestInputError(parsed.error);
    if (parsed.data.email.trim() === '') throw new PublicError(400, 'invalid_input', missingMail);
    const mail = parsePastedMail(parsed.data.email);
    const trace: MailExchange[] = [];
    const started = Date.now();
    const provider = mailcheckProvider(env);
    const instructions =
      parsed.data.prompt.trim() === '' ? mailcheckPrompt(env) : parsed.data.prompt.trim();
    if (options.database && instructions !== mailcheckPrompt(env)) {
      await saveConfigValue(options.database, 'MAILCHECK_AI_PROMPT', instructions).catch(
        () => undefined,
      );
      env.MAILCHECK_AI_PROMPT = instructions;
    }
    const model =
      provider === 'openrouter'
        ? parsed.data.model?.trim() || openRouterModel(env)
        : resolveMailcheckModel(
            parsed.data.model?.trim() || env.MAILCHECK_AI_MODEL || defaultOllamaModel,
          );
    const result = await askOllama({
      baseUrl: env.MAILCHECK_AI_URL?.trim() || defaultOllamaUrl,
      model,
      openRouterApiKey: provider === 'openrouter' ? openRouterKey(env) : undefined,
      mail,
      instructions,
      trace,
      fetchImpl: options.fetchImpl,
    });
    const seconds = Number(((Date.now() - started) / 1000).toFixed(1));
    const text = describeAsk(result, provider);
    if (options.database) {
      await writeActivity(options.database, {
        actor: actor.email,
        kind: 'mail',
        target: 'mail-test',
        detail: text.textDe,
        ip: clientAddress(request),
      }).catch(() => undefined);
    }
    return mailTestResultSchema.parse({ seconds, exchanges: trace, ...text });
  });

  app.post('/api/v1/admin/mail-test/prompt', async (request) => {
    const actor = await administrator(request, true);
    const parsed = mailTestPromptSaveSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new PublicError(400, 'invalid_input', {
        de: 'Der Abfragetext ist ungültig.',
        en: 'The query text is invalid.',
      });
    }
    if (!options.database) {
      throw new PublicError(503, 'database_down', publicErrors.databaseDown);
    }
    const stored = resolveMailcheckPrompt(parsed.data.prompt);
    try {
      await saveConfigValue(options.database, 'MAILCHECK_AI_PROMPT', stored);
    } catch (error) {
      throw new PublicError(500, 'config_save_failed', {
        de: `Der Abfragetext konnte nicht gespeichert werden: ${error instanceof Error ? error.message : 'unbekannt'}.`,
        en: `The query text could not be saved: ${error instanceof Error ? error.message : 'unknown'}.`,
      });
    }
    env.MAILCHECK_AI_PROMPT = stored;
    await writeActivity(options.database, {
      actor: actor.email,
      kind: 'mail',
      target: 'MAILCHECK_AI_PROMPT',
      detail: 'Abfragetext gespeichert',
      ip: clientAddress(request),
    }).catch(() => undefined);
    return mailTestPromptSaveResultSchema.parse({
      prompt: stored,
      textDe: 'Der Abfragetext wurde gespeichert.',
      textEn: 'The query text was saved.',
    });
  });

  app.post('/api/v1/admin/mail-test/model', async (request) => {
    const actor = await administrator(request, true);
    const parsed = mailTestModelRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new PublicError(400, 'invalid_input', {
        de: 'Das gewählte Modell ist ungültig.',
        en: 'The selected model is invalid.',
      });
    }
    const provider = parsed.data.provider;
    if (provider === 'openrouter' && parsed.data.model === '') {
      if (!options.database) {
        throw new PublicError(503, 'database_down', publicErrors.databaseDown);
      }
      await saveConfigValue(options.database, 'OPENROUTER_MODEL', '');
      env.OPENROUTER_MODEL = '';
      await writeActivity(options.database, {
        actor: actor.email,
        kind: 'mail',
        target: 'OPENROUTER_MODEL',
        detail: '',
        ip: clientAddress(request),
      }).catch(() => undefined);
      return mailTestModelResultSchema.parse({
        model: resolveMailcheckModel(env.MAILCHECK_AI_MODEL),
        textDe: 'OpenRouter ist aus. Die Mailprüfung nutzt wieder das lokale Modell.',
        textEn: 'OpenRouter is off. Mail review uses the local model again.',
      });
    }
    if (provider === 'ollama' && parsed.data.model.trim() === '') {
      throw new PublicError(400, 'invalid_input', {
        de: 'Das lokale Modell fehlt.',
        en: 'The local model is missing.',
      });
    }
    if (provider === 'openrouter' && openRouterKey(env) === '') {
      throw new PublicError(400, 'invalid_input', {
        de: 'OPENROUTER_API_KEY fehlt. Ohne Schlüssel bleibt die lokale KI aktiv.',
        en: 'OPENROUTER_API_KEY is missing. Without a key the local model stays active.',
      });
    }
    const probed = await probeOllamaModel({
      baseUrl: env.MAILCHECK_AI_URL?.trim() || defaultOllamaUrl,
      model: parsed.data.model,
      openRouterApiKey: provider === 'openrouter' ? openRouterKey(env) : undefined,
      fetchImpl: options.fetchImpl,
    });
    if (probed === 'unreachable') {
      throw new PublicError(503, 'model_unreachable', {
        de:
          provider === 'openrouter'
            ? 'OpenRouter antwortet nicht. Prüfe OPENROUTER_API_KEY und die Netzverbindung.'
            : 'Der KI-Server antwortet nicht. Prüfe MAILCHECK_AI_URL.',
        en:
          provider === 'openrouter'
            ? 'OpenRouter does not answer. Check OPENROUTER_API_KEY and network access.'
            : 'The AI server does not answer. Check MAILCHECK_AI_URL.',
      });
    }
    if (probed === 'missing') {
      throw new PublicError(404, 'model_missing', {
        de:
          provider === 'openrouter'
            ? `Das Modell ${parsed.data.model} ist bei OpenRouter nicht verfügbar.`
            : `Das Modell ${parsed.data.model} liegt auf dem KI-Server nicht vor. Lade es dort mit ollama pull ${parsed.data.model}.`,
        en:
          provider === 'openrouter'
            ? `The model ${parsed.data.model} is not available on OpenRouter.`
            : `The model ${parsed.data.model} is not present on the AI server. Pull it there with ollama pull ${parsed.data.model}.`,
      });
    }
    if (!options.database) {
      throw new PublicError(503, 'database_down', publicErrors.databaseDown);
    }
    const configKey = provider === 'openrouter' ? 'OPENROUTER_MODEL' : 'MAILCHECK_AI_MODEL';
    try {
      await saveConfigValue(options.database, configKey, parsed.data.model);
      if (provider === 'ollama' && openRouterModel(env) !== '') {
        await saveConfigValue(options.database, 'OPENROUTER_MODEL', '');
        env.OPENROUTER_MODEL = '';
      }
    } catch (error) {
      throw new PublicError(500, 'config_save_failed', {
        de: `Das Modell konnte nicht gespeichert werden: ${error instanceof Error ? error.message : 'unbekannt'}.`,
        en: `The model could not be saved: ${error instanceof Error ? error.message : 'unknown'}.`,
      });
    }
    env[configKey] = parsed.data.model;
    await writeActivity(options.database, {
      actor: actor.email,
      kind: 'mail',
      target: configKey,
      detail: parsed.data.model,
      ip: clientAddress(request),
    }).catch(() => undefined);
    return mailTestModelResultSchema.parse({
      model: parsed.data.model,
      textDe: `Das Modell ${parsed.data.model} ist erreichbar und wurde als Standard gespeichert.`,
      textEn: `The model ${parsed.data.model} is available and was saved as the default.`,
    });
  });

  app.post('/api/v1/admin/mail-test/active', async (request) => {
    const actor = await administrator(request, true);
    const parsed = mailTestActiveRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new PublicError(400, 'invalid_input', {
        de: 'Der Schalter für den automatischen Mailcheck ist ungültig.',
        en: 'The automatic mail check switch is invalid.',
      });
    }
    if (!options.database) {
      throw new PublicError(503, 'database_down', publicErrors.databaseDown);
    }
    const stored = parsed.data.active ? 'on' : 'off';
    try {
      await saveConfigValue(options.database, 'MAILCHECK_AI_ACTIVE', stored);
    } catch (error) {
      throw new PublicError(500, 'config_save_failed', {
        de: `MAILCHECK_AI_ACTIVE konnte nicht gespeichert werden: ${error instanceof Error ? error.message : 'unbekannt'}.`,
        en: `MAILCHECK_AI_ACTIVE could not be saved: ${error instanceof Error ? error.message : 'unknown'}.`,
      });
    }
    env.MAILCHECK_AI_ACTIVE = stored;
    await writeActivity(options.database, {
      actor: actor.email,
      kind: 'mail',
      target: 'MAILCHECK_AI_ACTIVE',
      detail: stored,
      ip: clientAddress(request),
    }).catch(() => undefined);
    return mailTestActiveResultSchema.parse({
      active: parsed.data.active,
      textDe: parsed.data.active
        ? 'Automatischer Mailcheck ist aktiv.'
        : 'Automatischer Mailcheck ist aus. Der Worker stoppt vor der nächsten Mail.',
      textEn: parsed.data.active
        ? 'Automatic mail check is on.'
        : 'Automatic mail check is off. The worker stops before the next mail.',
    });
  });

  app.get('/api/v1/admin/mailbox', async (request) => {
    await administrator(request, false);
    const box = mailbox();
    if (!box.configured) {
      throw new PublicError(503, 'mailbox_not_configured', publicErrors.mailboxNotConfigured);
    }
    try {
      const listed = await box.listInbox(inboxListCap);
      return mailboxListSchema.parse({
        truncated: listed.truncated,
        messages: listed.messages.map(messageRow),
      });
    } catch {
      throw new PublicError(503, 'mailbox_unavailable', publicErrors.mailboxUnavailable);
    }
  });

  app.get('/api/v1/admin/mailbox/message', async (request) => {
    await administrator(request, false);
    const id = readId(request.query);
    try {
      const mail = await findInInbox(mailbox(), id);
      return mailboxMessageSchema.parse(messageView(mail));
    } catch (error) {
      if (error instanceof PublicError) throw error;
      throw new PublicError(503, 'mailbox_unavailable', publicErrors.mailboxUnavailable);
    }
  });

  app.post('/api/v1/admin/mailbox/read', async (request) => {
    const actor = await administrator(request, true);
    const parsed = mailboxReadSchema.safeParse(request.body);
    if (!parsed.success) throw new PublicError(400, 'invalid_input', publicErrors.invalidInput);
    const box = mailbox();
    if (!box.configured) {
      throw new PublicError(503, 'mailbox_not_configured', publicErrors.mailboxNotConfigured);
    }
    try {
      await box.setRead(parsed.data.graphId, !parsed.data.unread);
    } catch {
      throw new PublicError(503, 'mailbox_unavailable', publicErrors.mailboxUnavailable);
    }
    if (options.database) {
      await writeActivity(options.database, {
        actor: actor.email,
        kind: 'mail',
        target: 'mailbox',
        detail: parsed.data.unread ? 'ungelesen' : 'gelesen',
        ip: clientAddress(request),
      }).catch(() => undefined);
    }
    return { graphId: parsed.data.graphId, unread: parsed.data.unread };
  });
}

/** Preview length for the mailbox list table; full text stays on the single-message route. */
const mailboxListBodyMax = 800;

function messageRow(mail: InboundMail, bodyMax = mailboxListBodyMax) {
  return {
    graphId: mail.graphId,
    fromName: mail.fromName,
    fromEmail: mail.fromEmail,
    to: mail.to ?? '',
    cc: mail.cc ?? '',
    sentAt: mail.sentAt ?? '',
    subject: mail.subject,
    internetMessageId: mail.internetMessageId,
    inReplyTo: mail.inReplyTo ?? '',
    references: mail.references ?? '',
    body: maskPersonalData(mail.body).slice(0, bodyMax),
    unread: mail.unread,
  };
}

function messageView(mail: InboundMail) {
  return { ...messageRow(mail, mailcheckInputMax), source: formatMailSource(mail) };
}

async function findInInbox(box: Mailbox, graphId: string): Promise<InboundMail> {
  if (!box.configured) {
    throw new PublicError(503, 'mailbox_not_configured', publicErrors.mailboxNotConfigured);
  }
  const full = await box.readMessage(graphId);
  if (full) return full;
  const mail = (await box.listInbox(inboxListCap)).messages.find(
    (item) => item.graphId === graphId,
  );
  if (!mail) throw new PublicError(404, 'not_found', publicErrors.notFound);
  return mail;
}

function readId(query: unknown): string {
  const id =
    query && typeof query === 'object' && 'id' in query && typeof query.id === 'string'
      ? query.id.trim()
      : '';
  if (id === '' || id.length > 2000)
    throw new PublicError(400, 'invalid_input', publicErrors.invalidInput);
  return id;
}

function mailTestInputError(error: ZodError): PublicError {
  const issue = error.issues[0];
  const path = issue?.path?.[0];
  if (path === 'email' && issue?.code === 'too_big') {
    return new PublicError(400, 'email_too_big', {
      de: `Die E-Mail ist zu lang (höchstens ${mailTestEmailMax} Zeichen). Kürze den Text oder entferne Anhänge aus dem Einfügen.`,
      en: `The email is too long (at most ${mailTestEmailMax} characters). Shorten the text or remove attachments from the paste.`,
    });
  }
  if (path === 'prompt' && issue?.code === 'too_big') {
    return new PublicError(400, 'prompt_too_big', {
      de: `Der Abfragetext ist zu lang (höchstens ${mailTestPromptMax} Zeichen).`,
      en: `The query text is too long (at most ${mailTestPromptMax} characters).`,
    });
  }
  if (path === 'model') {
    return new PublicError(400, 'invalid_input', {
      de: 'Das gewählte Modell ist ungültig.',
      en: 'The selected model is invalid.',
    });
  }
  return new PublicError(400, 'invalid_input', {
    de: 'Die Eingabe für den KI-Mailtest ist ungültig. Prüfe Abfragetext, E-Mail und Modell.',
    en: 'The model mail test input is invalid. Check the query text, email and model.',
  });
}

function describeAsk(
  result: MailAsk,
  provider: 'ollama' | 'openrouter',
): {
  textDe: string;
  textEn: string;
} {
  if (result === 'timeout') {
    return {
      textDe: 'Die Abfrage hat das Zeitlimit erreicht.',
      textEn: 'The query reached the time limit.',
    };
  }
  if (result === 'rate_limited') {
    return {
      textDe:
        'OpenRouter meldet zu viele Anfragen (HTTP 429), oft bei kostenlosen Modellen. Warte kurz oder wähle ein anderes Modell.',
      textEn:
        'OpenRouter reports too many requests (HTTP 429), often on free models. Wait a moment or choose another model.',
    };
  }
  if (result === 'unreachable') {
    return provider === 'openrouter'
      ? {
          textDe: 'OpenRouter ist nicht erreichbar oder hat die Anfrage abgelehnt.',
          textEn: 'OpenRouter cannot be reached or rejected the request.',
        }
      : {
          textDe: 'Ollama ist nicht erreichbar.',
          textEn: 'Ollama cannot be reached.',
        };
  }
  if (result === 'unclear') {
    return { textDe: 'Die Antwort war nicht lesbar.', textEn: 'The answer could not be read.' };
  }
  const category = result.category ? `, Kategorie ${result.category}` : '';
  const categoryEn = result.category ? `, category ${result.category}` : '';
  const priority =
    result.kind === 'support'
      ? result.priority
        ? `, ${result.priority.toUpperCase()}`
        : ', P4'
      : result.priority
        ? `, ${result.priority.toUpperCase()}`
        : '';
  return {
    textDe: `Ergebnis: ${result.kind}${category}${priority}.`,
    textEn: `Result: ${result.kind}${categoryEn}${priority}.`,
  };
}
