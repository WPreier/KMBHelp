// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0
// Co-author of the shop interface: Claude (Anthropic) via Claude Code, see docs/hersteller.md.

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  partnerNonce,
  partnerOutbox,
  partnerTicketRef,
  ticket,
  ticketEvent,
  ticketHistory,
  type Database,
} from '@kmbhelp/db';
import { and, asc, eq, gt, inArray, isNull, lt, lte, ne, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { logError } from './file-log.js';
import { createRateLimiter, PublicError } from './http.js';
import { ipAllowed, viewerAddress } from './network.js';
import { shopPeerConfig } from './peers.js';
import { proxyClientAddress } from './proxy-protocol.js';

/** The only partner so far. The column stays generic for a later second partner. */
export const shopPartner = 'shop';
export const partnerShopPrefix = '/api/v1/partner/shop';

export const partnerHeaders = {
  time: 'x-ppc-zeit',
  nonce: 'x-ppc-nonce',
  signature: 'x-ppc-signatur',
} as const;

const signatureWindowSeconds = 300;
const nonceKeepMs = 24 * 60 * 60 * 1000;
const minimumSecretLength = 32;

export type PartnerShopConfig = {
  secret: string;
  webhookSecret: string;
  webhookUrl: string;
  ipAllowlist: string;
};

export function partnerShopConfigFromEnv(env: NodeJS.ProcessEnv): PartnerShopConfig {
  const fromFile = shopPeerConfig(env);
  if (fromFile) return fromFile;
  return {
    secret: env.PARTNER_SHOP_SECRET?.trim() ?? '',
    webhookSecret: env.PARTNER_SHOP_WEBHOOK_SECRET?.trim() ?? '',
    webhookUrl: env.PARTNER_SHOP_WEBHOOK_URL?.trim() ?? '',
    ipAllowlist: env.PARTNER_SHOP_IP_ALLOWLIST?.trim() ?? '',
  };
}

export function sha256Hex(body: string): string {
  return createHash('sha256').update(body, 'utf8').digest('hex');
}

/** HMAC-SHA-256 over METHOD, path with query, time, nonce and the body hash, one per line. */
export function partnerSignature(
  secret: string,
  parts: { method: string; path: string; time: string; nonce: string; body: string },
): string {
  const canonical = [
    parts.method.toUpperCase(),
    parts.path,
    parts.time,
    parts.nonce,
    sha256Hex(parts.body),
  ].join('\n');
  return createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');
}

export function signedPartnerHeaders(
  secret: string,
  parts: { method: string; path: string; body: string; now: Date; nonce: string },
): Record<string, string> {
  const time = String(Math.floor(parts.now.getTime() / 1000));
  return {
    'X-PPC-Zeit': time,
    'X-PPC-Nonce': parts.nonce,
    'X-PPC-Signatur': partnerSignature(secret, {
      method: parts.method,
      path: parts.path,
      time,
      nonce: parts.nonce,
      body: parts.body,
    }),
  };
}

const text = (de: string, en: string) => ({ de, en });

const partnerErrors = {
  notConfigured: text(
    'Die Shop-Schnittstelle ist nicht eingerichtet.',
    'The shop interface is not configured.',
  ),
  forbidden: text(
    'Diese Adresse darf die Shop-Schnittstelle nicht nutzen.',
    'Address not allowed.',
  ),
  signature: text('Die Signatur ist ungültig oder abgelaufen.', 'Invalid or expired signature.'),
  replay: text('Diese Anfrage wurde schon einmal gesendet.', 'This request was already sent.'),
  invalid: text('Die Angaben sind unvollständig oder ungültig.', 'The input is invalid.'),
  notFound: text('Dieses Ticket gibt es für den Shop nicht.', 'No such ticket for the shop.'),
  closed: text(
    'Das Ticket ist geschlossen. Geschlossen bleibt geschlossen, bitte ein neues Ticket anlegen.',
    'The ticket is closed. Closed stays closed, please create a new ticket.',
  ),
  rateLimited: text('Zu viele Anfragen.', 'Too many requests.'),
  database: text('Die Datenbank ist nicht erreichbar.', 'The database is not reachable.'),
};

const shopRefPattern = /^[A-Za-z0-9._:-]{1,64}$/u;
const customerNumberPattern = /^[A-Za-z0-9._-]{1,40}$/u;
const ticketCodePattern = /^\d{2}-\d{4}$/u;

export const partnerCategories = {
  admin_entscheidung: 'shop_admin_decision',
  bestellung: 'shop_order',
  kunde: 'shop_customer',
} as const;

const createTicketBody = z
  .object({
    shop_ref: z.string().regex(shopRefPattern),
    kunde: z
      .object({
        nummer: z.string().regex(customerNumberPattern),
        name: z.string().trim().max(200).optional(),
      })
      .strict(),
    kategorie: z.enum(['admin_entscheidung', 'bestellung', 'kunde']),
    prioritaet: z.enum(['P1', 'P2', 'P3', 'P4']),
    betreff: z.string().trim().min(1).max(200),
    text: z.string().trim().min(1).max(20_000),
    bezug: z
      .object({
        art: z.string().trim().min(1).max(40),
        id: z.string().trim().min(1).max(80),
        url: z.string().url().max(500).optional(),
      })
      .strict()
      .optional(),
    fristhinweis: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/u)
      .optional(),
  })
  .strict();

const commentBody = z
  .object({
    text: z.string().trim().min(1).max(10_000),
    autor: z.string().trim().max(120).optional(),
  })
  .strict();

const patchBody = z
  .object({
    status: z.enum(['erledigt', 'hinfaellig', 'offen']),
    kommentar: z.string().trim().max(2_000).optional(),
  })
  .strict();

export type ShopTicketState =
  'offen' | 'in_arbeit' | 'inaktiv' | 'abgelaufen' | 'erledigt' | 'geschlossen';

export function shopTicketState(row: {
  status: string;
  closeRequestedAt: Date | null;
}): ShopTicketState {
  if (row.status === 'closed') return 'geschlossen';
  if (row.closeRequestedAt) return 'erledigt';
  if (row.status === 'expired') return 'abgelaufen';
  if (row.status === 'inactive') return 'inaktiv';
  if (row.status === 'open') return 'offen';
  return 'in_arbeit';
}

function priorityFor(level: 'P1' | 'P2' | 'P3' | 'P4'): {
  priority: 'p1' | 'p2' | 'p3';
  impact: 'workplace' | 'cosmetic';
} {
  if (level === 'P1') return { priority: 'p1', impact: 'workplace' };
  if (level === 'P2') return { priority: 'p2', impact: 'workplace' };
  return { priority: 'p3', impact: 'cosmetic' };
}

function shopPriority(priority: string): 'P1' | 'P2' | 'P3' {
  if (priority === 'p1') return 'P1';
  if (priority === 'p2') return 'P2';
  return 'P3';
}

function headerValue(request: FastifyRequest, name: string): string {
  const raw = request.headers[name];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value.trim() : '';
}

function sameHex(left: string, right: string): boolean {
  if (!/^[0-9a-f]{64}$/u.test(left) || left.length !== right.length) return false;
  return timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
}

function ticketLink(number: number, env: NodeJS.ProcessEnv): string {
  const origin = (env.PUBLIC_ORIGIN?.trim() || 'https://helpdesk.kmbcloud.at').replace(/\/+$/u, '');
  return `${origin}/mitarbeit/ticket/${number}`;
}

function viennaStamp(at: Date): string {
  return new Intl.DateTimeFormat('de-AT', {
    timeZone: 'Europe/Vienna',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(at);
}

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === 'object' && (current as { code?: unknown }).code === '23505')
      return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

type RawRequest = FastifyRequest & { partnerRawBody?: string };

export type PartnerShopOptions = {
  database: Database | undefined;
  now?: (() => Date) | undefined;
  config?: PartnerShopConfig | undefined;
  apiHost?: string | undefined;
  env?: NodeJS.ProcessEnv | undefined;
};

export function registerPartnerShop(app: FastifyInstance, options: PartnerShopOptions): void {
  const env = options.env ?? process.env;
  const shopConfig = (): PartnerShopConfig => options.config ?? partnerShopConfigFromEnv(env);
  const now = options.now ?? (() => new Date());
  const limiter = createRateLimiter(120, 60_000);

  function db(): Database {
    if (!options.database) throw new PublicError(503, 'database_down', partnerErrors.database);
    return options.database;
  }

  void app.register(
    async (scope) => {
      scope.addContentTypeParser(
        'application/json',
        { parseAs: 'string', bodyLimit: 64 * 1024 },
        (request, body, done) => {
          const raw = typeof body === 'string' ? body : body.toString('utf8');
          (request as RawRequest).partnerRawBody = raw;
          if (raw.trim() === '') {
            done(null, undefined);
            return;
          }
          try {
            done(null, JSON.parse(raw) as unknown);
          } catch {
            done(new PublicError(400, 'invalid_input', partnerErrors.invalid), undefined);
          }
        },
      );

      scope.addHook('onRequest', async (request) => {
        const config = shopConfig();
        if (config.secret.length < minimumSecretLength) {
          throw new PublicError(503, 'partner_not_configured', partnerErrors.notConfigured);
        }
        const peer = request.socket?.remoteAddress ?? request.ip;
        const proxied = proxyClientAddress(request.socket);
        const forwarded = request.headers['x-real-ip'] ?? request.headers['x-forwarded-for'];
        const header = Array.isArray(forwarded) ? forwarded[0] : forwarded;
        const address =
          proxied ??
          viewerAddress(
            peer,
            typeof header === 'string' ? header : undefined,
            options.apiHost ?? env.API_HOST?.trim() ?? '',
          );
        if (config.ipAllowlist === '' || !ipAllowed(address, config.ipAllowlist)) {
          throw new PublicError(403, 'forbidden', partnerErrors.forbidden);
        }
        if (!limiter.allow(address)) {
          throw new PublicError(429, 'rate_limited', partnerErrors.rateLimited);
        }
      });

      scope.addHook('preHandler', async (request) => {
        const time = headerValue(request, partnerHeaders.time);
        const nonce = headerValue(request, partnerHeaders.nonce);
        const signature = headerValue(request, partnerHeaders.signature).toLowerCase();
        const seconds = Number(time);
        const current = now();
        if (
          !/^\d{9,11}$/u.test(time) ||
          !/^[A-Za-z0-9_-]{16,128}$/u.test(nonce) ||
          Math.abs(current.getTime() / 1000 - seconds) > signatureWindowSeconds
        ) {
          throw new PublicError(401, 'invalid_signature', partnerErrors.signature);
        }
        const expected = partnerSignature(shopConfig().secret, {
          method: request.method,
          path: request.url,
          time,
          nonce,
          body: (request as RawRequest).partnerRawBody ?? '',
        });
        if (!sameHex(signature, expected)) {
          throw new PublicError(401, 'invalid_signature', partnerErrors.signature);
        }
        const database = db();
        await database.db
          .delete(partnerNonce)
          .where(lt(partnerNonce.seenAt, new Date(current.getTime() - nonceKeepMs)));
        const stored = await database.db
          .insert(partnerNonce)
          .values({ partner: shopPartner, nonce, seenAt: current })
          .onConflictDoNothing()
          .returning({ nonce: partnerNonce.nonce });
        if (stored.length === 0) throw new PublicError(409, 'replayed', partnerErrors.replay);
      });

      scope.get('/health', async () => ({
        status: 'ok',
        partner: shopPartner,
        zeit: now().toISOString(),
      }));

      scope.post('/tickets', async (request, reply) => {
        const parsed = createTicketBody.safeParse(request.body);
        if (!parsed.success) throw new PublicError(400, 'invalid_input', partnerErrors.invalid);
        const input = parsed.data;
        const database = db();
        const existing = await loadByShopRef(database, input.shop_ref);
        if (existing) return reply.code(200).send(ticketView(existing, env, false));
        const level = priorityFor(input.prioritaet);
        const lines = [input.text];
        if (input.bezug) {
          lines.push(
            '',
            `Bezug: ${input.bezug.art} ${input.bezug.id}${input.bezug.url ? ` (${input.bezug.url})` : ''}`,
          );
        }
        lines.push('', `Shop-Referenz: ${input.shop_ref}`);
        try {
          await database.db.transaction(async (tx) => {
            const rows = await tx
              .insert(ticket)
              .values({
                type: 'request',
                categoryCode: partnerCategories[input.kategorie],
                status: 'open',
                impact: level.impact,
                priority: level.priority,
                priorityReason: `shop_${input.prioritaet.toLowerCase()}`,
                source: 'api',
                subject: input.betreff,
                body: lines.join('\n'),
                requesterName: customerLabel(input.kunde.nummer, input.kunde.name),
                requesterEmail: null,
                dueOn: input.fristhinweis ?? null,
              })
              .returning({ id: ticket.id });
            const row = rows[0];
            if (!row) throw new Error('ticket insert returned no row');
            await tx.insert(partnerTicketRef).values({
              partner: shopPartner,
              shopRef: input.shop_ref,
              ticketId: row.id,
              customerNumber: input.kunde.nummer,
              lastState: 'offen',
              lastEventAt: now(),
            });
            await tx.insert(ticketEvent).values({
              ticketId: row.id,
              kind: 'created',
              payload: {
                source: 'shop',
                shopRef: input.shop_ref,
                priority: level.priority,
                reason: `shop_${input.prioritaet.toLowerCase()}`,
              },
            });
          });
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
        }
        const created = await loadByShopRef(database, input.shop_ref);
        if (!created) throw new Error('shop ticket missing after insert');
        return reply.code(201).send(ticketView(created, env, true));
      });

      scope.get<{ Querystring: { kunde?: string } }>('/tickets', async (request) => {
        const customer = String(request.query.kunde ?? '');
        if (!customerNumberPattern.test(customer)) {
          throw new PublicError(400, 'invalid_input', partnerErrors.invalid);
        }
        const rows = await shopTickets(db(), eq(partnerTicketRef.customerNumber, customer));
        return { tickets: rows.map((row) => ticketView(row, env, false)) };
      });

      scope.get<{ Params: { id: string } }>('/tickets/:id', async (request) => {
        const row = await loadByCode(db(), request.params.id);
        return ticketView(row, env, false);
      });

      scope.post<{ Params: { id: string } }>('/tickets/:id/kommentare', async (request, reply) => {
        const parsed = commentBody.safeParse(request.body);
        if (!parsed.success) throw new PublicError(400, 'invalid_input', partnerErrors.invalid);
        const database = db();
        const row = await loadByCode(database, request.params.id);
        if (row.status === 'closed')
          throw new PublicError(409, 'ticket_closed', partnerErrors.closed);
        const at = now();
        const author = parsed.data.autor ? `Shop, ${parsed.data.autor}` : 'Shop';
        const markdown = appendNote(row.workingMarkdown, author, at, parsed.data.text);
        await database.db.transaction(async (tx) => {
          await tx
            .update(ticket)
            .set({ workingMarkdown: markdown, lastEditor: author, updatedAt: at })
            .where(eq(ticket.id, row.id));
          await tx
            .insert(ticketHistory)
            .values({ ticketId: row.id, at, actor: author, body: markdown });
          await tx.insert(ticketEvent).values({
            ticketId: row.id,
            kind: 'partner_comment',
            payload: { source: 'shop' },
          });
        });
        return reply.code(201).send({ ok: true });
      });

      scope.patch<{ Params: { id: string } }>('/tickets/:id', async (request) => {
        const parsed = patchBody.safeParse(request.body);
        if (!parsed.success) throw new PublicError(400, 'invalid_input', partnerErrors.invalid);
        const database = db();
        const row = await loadByCode(database, request.params.id);
        const at = now();
        const wanted = parsed.data.status;
        if (wanted === 'offen') {
          if (row.status === 'closed') {
            throw new PublicError(409, 'ticket_closed', partnerErrors.closed);
          }
          const reopen =
            row.closeRequestedAt !== null || row.status === 'inactive' || row.status === 'expired';
          if (reopen) {
            const markdown = parsed.data.kommentar
              ? appendNote(row.workingMarkdown, 'Shop', at, parsed.data.kommentar)
              : row.workingMarkdown;
            await database.db.transaction(async (tx) => {
              await tx
                .update(ticket)
                .set({
                  closeRequestedAt: null,
                  status:
                    row.status === 'inactive' || row.status === 'expired' ? 'open' : row.status,
                  workingMarkdown: markdown,
                  updatedAt: at,
                })
                .where(eq(ticket.id, row.id));
              await tx.insert(ticketEvent).values({
                ticketId: row.id,
                kind: 'reopened',
                payload: { source: 'shop' },
              });
              await tx
                .update(partnerTicketRef)
                .set({ lastState: 'offen' })
                .where(eq(partnerTicketRef.id, row.refId));
            });
          }
          return ticketView(await loadByCode(database, row.code), env, false);
        }
        if (row.status === 'closed' || row.closeRequestedAt !== null) {
          return ticketView(row, env, false);
        }
        const note =
          parsed.data.kommentar ||
          (wanted === 'erledigt' ? 'Im Shop erledigt.' : 'Im Shop hinfällig geworden.');
        const markdown = appendNote(row.workingMarkdown, 'Shop', at, note);
        await database.db.transaction(async (tx) => {
          await tx
            .update(ticket)
            .set({
              closeRequestedAt: at,
              verdict: row.verdict?.trim() ? row.verdict : note,
              workingMarkdown: markdown,
              lastEditor: 'Shop',
              updatedAt: at,
            })
            .where(eq(ticket.id, row.id));
          await tx
            .insert(ticketHistory)
            .values({ ticketId: row.id, at, actor: 'Shop', body: markdown });
          await tx.insert(ticketEvent).values({
            ticketId: row.id,
            kind: 'close_requested',
            payload: { source: 'shop', status: wanted },
          });
          await tx
            .update(partnerTicketRef)
            .set({ lastState: 'erledigt' })
            .where(eq(partnerTicketRef.id, row.refId));
        });
        return ticketView(await loadByCode(database, row.code), env, false);
      });

      scope.delete<{ Params: { nummer: string } }>('/kunden/:nummer', async (request) => {
        const customer = request.params.nummer;
        if (!customerNumberPattern.test(customer)) {
          throw new PublicError(400, 'invalid_input', partnerErrors.invalid);
        }
        const database = db();
        const refs = await database.db
          .select({ id: partnerTicketRef.id, ticketId: partnerTicketRef.ticketId })
          .from(partnerTicketRef)
          .where(
            and(
              eq(partnerTicketRef.partner, shopPartner),
              eq(partnerTicketRef.customerNumber, customer),
            ),
          );
        if (refs.length > 0) {
          await database.db.transaction(async (tx) => {
            await tx
              .update(ticket)
              .set({ requesterName: 'Shop-Kunde (gelöscht)', requesterEmail: null })
              .where(
                inArray(
                  ticket.id,
                  refs.map((ref) => ref.ticketId),
                ),
              );
            await tx
              .update(partnerTicketRef)
              .set({ customerNumber: 'geloescht' })
              .where(
                inArray(
                  partnerTicketRef.id,
                  refs.map((ref) => ref.id),
                ),
              );
          });
        }
        return { tickets: refs.length };
      });
    },
    { prefix: partnerShopPrefix },
  );
}

function customerLabel(number: string, name: string | undefined): string {
  return name ? `Shop-Kunde ${number}, ${name}` : `Shop-Kunde ${number}`;
}

function appendNote(previous: string | null, author: string, at: Date, note: string): string {
  const head = `**${author}, ${viennaStamp(at)}:**`;
  const block = `${head}\n\n${note}`;
  return previous?.trim() ? `${previous.trimEnd()}\n\n${block}` : block;
}

type ShopTicketRow = {
  refId: string;
  shopRef: string;
  id: string;
  number: number;
  code: string;
  status: string;
  priority: string;
  subject: string;
  verdict: string | null;
  workingMarkdown: string | null;
  closeRequestedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
  categoryCode: string;
};

async function shopTickets(
  database: Database,
  condition: ReturnType<typeof eq>,
): Promise<ShopTicketRow[]> {
  return database.db
    .select({
      refId: partnerTicketRef.id,
      shopRef: partnerTicketRef.shopRef,
      id: ticket.id,
      number: ticket.number,
      code: ticket.code,
      status: ticket.status,
      priority: ticket.priority,
      subject: ticket.subject,
      verdict: ticket.verdict,
      workingMarkdown: ticket.workingMarkdown,
      closeRequestedAt: ticket.closeRequestedAt,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
      closedAt: ticket.closedAt,
      categoryCode: ticket.categoryCode,
    })
    .from(partnerTicketRef)
    .innerJoin(ticket, eq(partnerTicketRef.ticketId, ticket.id))
    .where(and(eq(partnerTicketRef.partner, shopPartner), condition))
    .orderBy(asc(ticket.createdAt));
}

async function loadByShopRef(database: Database, shopRef: string): Promise<ShopTicketRow | null> {
  const rows = await shopTickets(database, eq(partnerTicketRef.shopRef, shopRef));
  return rows[0] ?? null;
}

async function loadByCode(database: Database, code: string): Promise<ShopTicketRow> {
  if (!ticketCodePattern.test(code)) {
    throw new PublicError(404, 'not_found', partnerErrors.notFound);
  }
  const rows = await shopTickets(database, eq(ticket.code, code));
  const row = rows[0];
  if (!row) throw new PublicError(404, 'not_found', partnerErrors.notFound);
  return row;
}

function ticketView(row: ShopTicketRow, env: NodeJS.ProcessEnv, created: boolean) {
  return {
    ticket_id: row.code,
    nummer: row.number,
    shop_ref: row.shopRef,
    status: shopTicketState(row),
    prioritaet: shopPriority(row.priority),
    kategorie: row.categoryCode,
    betreff: row.subject,
    link: ticketLink(row.number, env),
    erstellt: row.createdAt.toISOString(),
    geaendert: row.updatedAt.toISOString(),
    geschlossen: row.closedAt ? row.closedAt.toISOString() : null,
    neu: created,
  };
}

// ---------------------------------------------------------------------------
// Webhooks to the shop. The worker collects changes into partner_outbox and
// delivers them signed. A failed delivery is retried with growing pauses.
// ---------------------------------------------------------------------------

export type WebhookSender = (request: {
  url: string;
  headers: Record<string, string>;
  body: string;
}) => Promise<number>;

const defaultSender: WebhookSender = async ({ url, headers, body }) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
    signal: AbortSignal.timeout(10_000),
  });
  return response.status;
};

export type PartnerRunResult = {
  state: 'not_configured' | 'ran';
  queued: number;
  delivered: number;
  failed: number;
};

const answerKinds = ['question'] as const;

export async function collectPartnerEvents(database: Database, current: Date): Promise<number> {
  const refs = await database.db
    .select({
      refId: partnerTicketRef.id,
      shopRef: partnerTicketRef.shopRef,
      lastState: partnerTicketRef.lastState,
      lastEventAt: partnerTicketRef.lastEventAt,
      ticketId: ticket.id,
      code: ticket.code,
      status: ticket.status,
      closeRequestedAt: ticket.closeRequestedAt,
      verdict: ticket.verdict,
    })
    .from(partnerTicketRef)
    .innerJoin(ticket, eq(partnerTicketRef.ticketId, ticket.id))
    .where(
      and(eq(partnerTicketRef.partner, shopPartner), ne(partnerTicketRef.lastState, 'geschlossen')),
    );
  let queued = 0;
  for (const ref of refs) {
    const answers = await database.db
      .select({ at: ticketEvent.at, payload: ticketEvent.payload })
      .from(ticketEvent)
      .where(
        and(
          eq(ticketEvent.ticketId, ref.ticketId),
          inArray(ticketEvent.kind, [...answerKinds]),
          gt(ticketEvent.at, ref.lastEventAt),
        ),
      )
      .orderBy(asc(ticketEvent.at));
    const state = shopTicketState(ref);
    const rows: (typeof partnerOutbox.$inferInsert)[] = [];
    for (const answer of answers) {
      const textValue = typeof answer.payload.text === 'string' ? answer.payload.text : '';
      rows.push({
        partner: shopPartner,
        ticketId: ref.ticketId,
        event: 'ticket.antwort',
        payload: {
          ticket_id: ref.code,
          shop_ref: ref.shopRef,
          text: textValue,
          zeit: answer.at.toISOString(),
        },
        nextAttemptAt: current,
      });
    }
    if (state !== ref.lastState) {
      const event =
        state === 'geschlossen'
          ? 'ticket.geschlossen'
          : state === 'abgelaufen'
            ? 'ticket.frist'
            : 'ticket.status_geaendert';
      rows.push({
        partner: shopPartner,
        ticketId: ref.ticketId,
        event,
        payload: {
          ticket_id: ref.code,
          shop_ref: ref.shopRef,
          status: state,
          vorher: ref.lastState,
          fazit: state === 'geschlossen' || state === 'erledigt' ? (ref.verdict ?? '') : '',
          zeit: current.toISOString(),
        },
        nextAttemptAt: current,
      });
    }
    if (rows.length === 0) continue;
    const lastAnswer = answers.at(-1)?.at ?? ref.lastEventAt;
    await database.db.transaction(async (tx) => {
      await tx.insert(partnerOutbox).values(rows);
      await tx
        .update(partnerTicketRef)
        .set({ lastState: state, lastEventAt: lastAnswer })
        .where(eq(partnerTicketRef.id, ref.refId));
    });
    queued += rows.length;
  }
  return queued;
}

export function retryDelayMs(attempts: number): number {
  const minutes = Math.min(2 ** Math.max(attempts - 1, 0), 360);
  return minutes * 60_000;
}

export async function deliverPartnerOutbox(
  database: Database,
  config: PartnerShopConfig,
  current: Date,
  send: WebhookSender = defaultSender,
  nonce: () => string = () => randomBytes(18).toString('base64url'),
): Promise<{ delivered: number; failed: number }> {
  const due = await database.db
    .select()
    .from(partnerOutbox)
    .where(
      and(
        eq(partnerOutbox.partner, shopPartner),
        isNull(partnerOutbox.deliveredAt),
        lte(partnerOutbox.nextAttemptAt, current),
      ),
    )
    .orderBy(asc(partnerOutbox.createdAt))
    .limit(50);
  const url = new URL(config.webhookUrl);
  let delivered = 0;
  let failed = 0;
  for (const row of due) {
    const body = JSON.stringify({
      id: row.id,
      event: row.event,
      zeit: row.createdAt.toISOString(),
      daten: row.payload,
    });
    const headers = signedPartnerHeaders(config.webhookSecret, {
      method: 'POST',
      path: `${url.pathname}${url.search}`,
      body,
      now: current,
      nonce: nonce(),
    });
    let problem: string | null = null;
    try {
      const status = await send({ url: url.toString(), headers, body });
      if (status < 200 || status >= 300) problem = `HTTP ${status}`;
    } catch (error) {
      problem = error instanceof Error ? error.name : 'send failed';
    }
    if (problem === null) {
      await database.db
        .update(partnerOutbox)
        .set({
          deliveredAt: current,
          attempts: sql`${partnerOutbox.attempts} + 1`,
          lastError: null,
        })
        .where(eq(partnerOutbox.id, row.id));
      delivered += 1;
      continue;
    }
    const attempts = row.attempts + 1;
    await database.db
      .update(partnerOutbox)
      .set({
        attempts,
        lastError: problem.slice(0, 200),
        nextAttemptAt: new Date(current.getTime() + retryDelayMs(attempts)),
      })
      .where(eq(partnerOutbox.id, row.id));
    logError(`partner shop webhook ${row.event} attempt ${attempts}: ${problem}`);
    failed += 1;
  }
  return { delivered, failed };
}

export async function runPartnerShop(options: {
  database: Database | undefined;
  env: NodeJS.ProcessEnv;
  now?: Date;
  send?: WebhookSender;
}): Promise<PartnerRunResult> {
  const config = partnerShopConfigFromEnv(options.env);
  const database = options.database;
  if (
    !database ||
    config.webhookUrl === '' ||
    config.webhookSecret.length < minimumSecretLength ||
    !/^https?:\/\//u.test(config.webhookUrl)
  ) {
    return { state: 'not_configured', queued: 0, delivered: 0, failed: 0 };
  }
  const current = options.now ?? new Date();
  const queued = await collectPartnerEvents(database, current);
  const result = await deliverPartnerOutbox(database, config, current, options.send);
  return { state: 'ran', queued, ...result };
}
