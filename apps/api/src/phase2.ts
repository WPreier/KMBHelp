// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { maskPersonalData, type ModelProvider } from '@kmbhelp/ai';
import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  category,
  faqArticle,
  knowledgeArticle,
  staff,
  staffSearch,
  ticket,
  ticketEvent,
  type Database,
} from '@kmbhelp/db';
import {
  assignableStaffSchema,
  availabilitySchema,
  calendarDate,
  categoryOptionSchema,
  createTicketSchema,
  createdTicketSchema,
  helpdeskRosterSchema,
  departmentLabel,
  faqArticleSchema,
  faqSummarySchema,
  impacts,
  knowledgeArticleSchema,
  priorities,
  publicErrors,
  publicTicketActionSchema,
  publicTicketSchema,
  publicTicketStateSchema,
  resolvePriority,
  searchHitSchema,
  searchQuerySchema,
  staffTicketListSchema,
  staffTicketSchema,
  ticketStatuses,
  helpdeskAssigneeEmail,
  type PublicTicket,
  type SearchHit,
  type StaffTicket,
} from '@kmbhelp/shared';
import { assigneeFromEmail } from './assignee.js';
import { registerTicketPages, sendAssigneeNotice } from './ticket-pages.js';
import {
  localhostAdmin,
  optionalStaff,
  readRequestCookie,
  requireStaff,
  serviceTokenMatches,
  SESSION_COOKIE,
  ticketViewer,
} from './auth.js';
import { calendarFromEnv, mailerFromEnv, type CalendarReader, type Mailer } from './graph.js';
import { deliverReopen } from './mail-cycle.js';
import { categoryTitleExplainer, type SearchExplainer } from './explain.js';
import {
  clientAddress,
  createRateLimiter,
  databaseDown,
  PublicError,
  queryHash,
  rateLimited,
  writeAccessLog,
} from './http.js';

const openStatuses = ['open', 'inactive', 'expired', 'waiting_approval', 'manual'] as const;
const recentStatuses = ['in_progress', 'closed'] as const;

export type Phase2Options = {
  database: Database | undefined;
  testAuthEnabled: boolean;
  now?: (() => Date) | undefined;
  explainer?: SearchExplainer | undefined;
  ticketCreateLimit?: number | undefined;
  searchLimit?: number | undefined;
  mailer?: Mailer | undefined;
  calendar?: CalendarReader | undefined;
  model?: ModelProvider | undefined;
};

export function registerPhase2(app: FastifyInstance, options: Phase2Options): void {
  const now = options.now ?? (() => new Date());
  const explainer = options.explainer ?? categoryTitleExplainer;
  const ticketLimiter = createRateLimiter(options.ticketCreateLimit ?? 10, 60_000);
  const searchLimiter = createRateLimiter(options.searchLimit ?? 30, 60_000);
  const changeLimiter = createRateLimiter(30, 60_000);
  const mailer = options.mailer ?? mailerFromEnv(process.env);
  const calendar = options.calendar ?? calendarFromEnv(process.env);

  function db(): Database {
    if (!options.database) throw databaseDown();
    return options.database;
  }

  async function requireStaffReader(request: FastifyRequest): Promise<void> {
    if (serviceTokenMatches(request) || localhostAdmin(request)) return;
    if (!readRequestCookie(request, SESSION_COOKIE) && !options.testAuthEnabled) {
      throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
    }
    await requireStaff(db(), request, options.testAuthEnabled, now());
  }

  registerTicketPages(app, { db, reader: requireStaffReader, now });

  app.post('/api/v1/tickets', async (request) => {
    const parsed = createTicketSchema.safeParse(request.body);
    if (!parsed.success) throw new PublicError(400, 'invalid_input', publicErrors.invalidInput);
    if (!ticketLimiter.allow(clientAddress(request))) throw rateLimited();
    const input = parsed.data;
    const database = db();
    const viewer = await ticketViewer(database, request, now(), options.testAuthEnabled);
    const today = calendarDate(now());
    const decision = resolvePriority({
      impact: input.impact,
      dueOn: input.dueOn ?? null,
      today,
      clientPriority: input.clientPriority ?? null,
    });
    const created = await database.db.transaction(async (tx) => {
      const known = await tx
        .select({ code: category.code })
        .from(category)
        .where(eq(category.code, input.categoryCode));
      if (!known[0]) throw new PublicError(400, 'unknown_category', publicErrors.unknownCategory);
      const mayNameStaff =
        serviceTokenMatches(request) ||
        localhostAdmin(request) ||
        (await optionalStaff(database, request, options.testAuthEnabled, now())) !== null;
      const mayAssign = viewer.audience === 'administrator';
      const requested = mayAssign
        ? (input.assigneeEmail ?? helpdeskAssigneeEmail)
        : helpdeskAssigneeEmail;
      let chosen = await assigneeFromEmail(tx, requested);
      if (!input.assigneeEmail && mayNameStaff && input.assignedStaffId) {
        const people = await tx
          .select({ id: staff.id, active: staff.active, email: staff.email })
          .from(staff)
          .where(eq(staff.id, input.assignedStaffId));
        if (!people[0]?.active) {
          throw new PublicError(400, 'inactive_staff', publicErrors.inactiveStaff);
        }
        chosen = { email: people[0].email.trim() || helpdeskAssigneeEmail, staffId: people[0].id };
      }
      const rows = await tx
        .insert(ticket)
        .values({
          type: 'incident',
          categoryCode: input.categoryCode,
          status: 'open',
          impact: input.impact,
          priority: decision.priority,
          priorityReason: decision.reason,
          source: input.source,
          subject: input.subject,
          body: input.body,
          requesterName: input.requesterName ?? (viewer.audience === 'user' ? viewer.name : null),
          requesterEmail: viewer.audience === 'user' ? viewer.email : null,
          dueOn: input.dueOn ?? null,
          assignedStaffId: chosen.staffId,
          assigneeEmail: chosen.email,
        })
        .returning({ id: ticket.id, number: ticket.number, code: ticket.code });
      const row = rows[0];
      if (!row) throw new Error('ticket insert returned no row');
      await tx.insert(ticketEvent).values({
        ticketId: row.id,
        kind: 'created',
        payload: { source: input.source, priority: decision.priority, reason: decision.reason },
      });
      return { ...row, assigneeEmail: chosen.email };
    });
    if (created.assigneeEmail.toLowerCase() !== helpdeskAssigneeEmail) {
      const labels = await database.db
        .select({ labelDe: category.labelDe })
        .from(category)
        .where(eq(category.code, input.categoryCode))
        .limit(1);
      await sendAssigneeNotice(
        database,
        {
          code: created.code,
          subject: input.subject,
          body: input.body,
          workingMarkdown: null,
          priority: decision.priority,
          dueOn: input.dueOn ?? null,
          createdAt: now(),
          categoryLabel: labels[0]?.labelDe ?? input.categoryCode,
          requesterName: input.requesterName ?? '',
        },
        created.assigneeEmail,
        now(),
      );
    }
    await writeAccessLog(database, request, created.id);
    return createdTicketSchema.parse({
      number: created.number,
      code: created.code,
      priority: decision.priority,
      priorityReason: decision.reason,
    });
  });

  app.get('/api/v1/tickets/public', async (request) => {
    const database = db();
    const current = now();
    await expireDueTickets(database, calendarDate(current));
    const viewer = await ticketViewer(database, request, current, options.testAuthEnabled);
    if (viewer.audience === 'anonymous') {
      throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
    }
    const rows = await database.db
      .select({
        number: ticket.number,
        code: ticket.code,
        closeRequestedAt: ticket.closeRequestedAt,
        groupCode: category.groupCode,
        categoryCode: category.code,
        categoryLabelDe: category.labelDe,
        categoryLabelEn: category.labelEn,
        subject: ticket.subject,
        status: ticket.status,
        priority: ticket.priority,
        dueOn: ticket.dueOn,
        createdAt: ticket.createdAt,
        assigneeEmail: ticket.assigneeEmail,
      })
      .from(ticket)
      .innerJoin(category, eq(ticket.categoryCode, category.code))
      .where(
        viewer.audience === 'user' && viewer.email
          ? and(
              ne(ticket.status, 'closed'),
              sql`lower(coalesce(${ticket.requesterEmail}, '')) = ${viewer.email.toLowerCase()}`,
            )
          : ne(ticket.status, 'closed'),
      )
      .orderBy(asc(category.groupCode), asc(ticket.priority), asc(ticket.createdAt));
    await writeAccessLog(database, request);
    return {
      tickets: rows.map((row) => publicFields(row, current)),
    };
  });

  app.post<{ Params: { number: string } }>('/api/v1/tickets/public/:number', async (request) => {
    const number = Number(request.params.number);
    if (!Number.isInteger(number) || number < 1) {
      throw new PublicError(404, 'not_found', publicErrors.notFound);
    }
    const parsed = publicTicketActionSchema.safeParse(request.body);
    if (!parsed.success) throw new PublicError(400, 'invalid_input', publicErrors.invalidInput);
    if (!changeLimiter.allow(clientAddress(request))) throw rateLimited();
    const database = db();
    const current = now();
    await expireDueTickets(database, calendarDate(current));
    const rows = await database.db
      .select({
        id: ticket.id,
        number: ticket.number,
        status: ticket.status,
        priority: ticket.priority,
        closeRequestedAt: ticket.closeRequestedAt,
        requesterEmail: ticket.requesterEmail,
      })
      .from(ticket)
      .where(eq(ticket.number, number));
    const row = rows[0];
    if (!row) throw new PublicError(404, 'not_found', publicErrors.notFound);
    const viewer = await ticketViewer(database, request, current, options.testAuthEnabled);
    if (viewer.audience === 'anonymous') {
      throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
    }
    if (
      viewer.audience === 'user' &&
      (row.requesterEmail ?? '').toLowerCase() !== (viewer.email ?? '')
    ) {
      throw new PublicError(404, 'not_found', publicErrors.notFound);
    }
    if (parsed.data.action === 'close' && viewer.audience !== 'administrator') {
      throw new PublicError(403, 'unauthorized', publicErrors.unauthorized);
    }
    const next = await applyPublicAction(database, row, parsed.data, current, {
      mailer,
      origin: publicOrigin(request.headers.origin),
      number,
    });
    await writeAccessLog(database, request, row.id);
    return publicTicketStateSchema.parse({ number, ...next });
  });

  app.post<{ Params: { number: string } }>(
    '/api/v1/tickets/public/:number/ask',
    async (request) => {
      const number = Number(request.params.number);
      if (!Number.isInteger(number) || number < 1) {
        throw new PublicError(404, 'not_found', publicErrors.notFound);
      }
      if (!changeLimiter.allow(clientAddress(request))) throw rateLimited();
      const database = db();
      const rows = await database.db
        .select({
          id: ticket.id,
          subject: ticket.subject,
          status: ticket.status,
          email: ticket.assigneeEmail,
          requesterEmail: ticket.requesterEmail,
        })
        .from(ticket)
        .where(eq(ticket.number, number));
      const row = rows[0];
      if (!row) throw new PublicError(404, 'not_found', publicErrors.notFound);
      if (row.status !== 'open') {
        throw new PublicError(400, 'ticket_not_open', publicErrors.ticketNotOpen);
      }
      if (!row.email) throw new PublicError(400, 'no_assignee', publicErrors.noAssignee);
      const viewer = await ticketViewer(database, request, now(), options.testAuthEnabled);
      if (viewer.audience === 'anonymous') {
        throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
      }
      if (
        viewer.audience === 'user' &&
        (row.requesterEmail ?? '').toLowerCase() !== (viewer.email ?? '')
      ) {
        throw new PublicError(404, 'not_found', publicErrors.notFound);
      }
      if (!mailer.configured) {
        throw new PublicError(503, 'mail_not_configured', publicErrors.mailNotConfigured);
      }
      const origin = publicOrigin(request.headers.origin);
      const actor = viewer.name ? `\nAusgelöst durch ${viewer.name}\n` : '';
      await mailer.send({
        to: row.email,
        subject: `Ticket ${number}`,
        text: `Benutzer fragt wann das gelöst ist.${actor}\nText: ${row.subject}\nLink: ${origin}/mitarbeit/ticket/${number}\n`,
      });
      await writeAccessLog(database, request, row.id);
      return { ok: true };
    },
  );

  app.get('/api/v1/tickets/assignees', async () => {
    const rows = await db()
      .db.select({ displayName: staff.displayName, email: staff.email })
      .from(staff)
      .where(and(eq(staff.active, true), eq(staff.isLocalAdmin, false), eq(staff.helpdesk, true)))
      .orderBy(asc(staff.displayName));
    return helpdeskRosterSchema.parse({
      staff: rows
        .filter((row) => row.email.includes('@'))
        .map((row) => ({
          displayName: row.displayName.trim() || row.email,
          email: row.email,
        })),
    });
  });

  app.get('/api/v1/staff/assignable', async (request) => {
    await requireStaffReader(request);
    const database = db();
    const rows = await database.db
      .select({ id: staff.id, displayName: staff.displayName, active: staff.active })
      .from(staff)
      .where(eq(staff.active, true))
      .orderBy(asc(staff.displayName));
    return assignableStaffSchema.parse({ staff: rows });
  });

  app.get<{ Params: { id: string } }>('/api/v1/staff/:id/availability', async (request) => {
    await requireStaffReader(request);
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(request.params.id)
    ) {
      throw new PublicError(404, 'not_found', publicErrors.notFound);
    }
    const database = db();
    const rows = await database.db
      .select({ email: staff.email, active: staff.active })
      .from(staff)
      .where(eq(staff.id, request.params.id));
    const person = rows[0];
    if (!person?.active) throw new PublicError(404, 'not_found', publicErrors.notFound);
    if (!calendar.configured) {
      return availabilitySchema.parse({
        configured: false,
        windows: [],
        textDe:
          'Der Microsoft-365-Kalender ist noch nicht verbunden. Sobald die Kanzlei die Freigabe erteilt, steht hier, wann diese Person frei ist.',
        textEn:
          'The Microsoft 365 calendar is not connected yet. Once the firm grants access, this shows when this person is free.',
      });
    }
    try {
      const windows = await calendar.availability(person.email, now());
      return availabilitySchema.parse({
        configured: true,
        windows,
        textDe:
          windows.length === 0
            ? 'In den nächsten sieben Tagen ist kein belegter Termin sichtbar.'
            : 'Belegte Zeiten der nächsten sieben Tage.',
        textEn:
          windows.length === 0
            ? 'No busy time is visible for the next seven days.'
            : 'Busy times for the next seven days.',
      });
    } catch {
      return availabilitySchema.parse({
        configured: true,
        windows: [],
        textDe: 'Der Kalender konnte nicht gelesen werden.',
        textEn: 'The calendar could not be read.',
      });
    }
  });

  app.get('/api/v1/staff/tickets', async (request) => {
    if (
      !serviceTokenMatches(request) &&
      !options.testAuthEnabled &&
      !readRequestCookie(request, SESSION_COOKIE)
    ) {
      throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
    }
    const database = db();
    if (!serviceTokenMatches(request)) {
      await requireStaff(database, request, options.testAuthEnabled, now());
    }
    const current = now();
    const openRows = await database.db
      .select(staffColumns())
      .from(ticket)
      .innerJoin(category, eq(ticket.categoryCode, category.code))
      .where(inArray(ticket.status, [...openStatuses]))
      .orderBy(asc(ticket.priority), asc(ticket.createdAt));
    const recentRows = await database.db
      .select(staffColumns())
      .from(ticket)
      .innerJoin(category, eq(ticket.categoryCode, category.code))
      .where(inArray(ticket.status, [...recentStatuses]))
      .orderBy(desc(ticket.updatedAt))
      .limit(10);
    return staffTicketListSchema.parse({
      open: openRows.map((row) => toStaffTicket(row, current, false)),
      recent: recentRows.map((row) => toStaffTicket(row, current, true)),
    });
  });

  app.get('/api/v1/categories', async () => {
    const database = db();
    const rows = await database.db
      .select({
        code: category.code,
        groupCode: category.groupCode,
        labelDe: category.labelDe,
        labelEn: category.labelEn,
      })
      .from(category)
      .orderBy(asc(category.groupCode), asc(category.labelDe));
    return {
      categories: rows.map((row) => {
        const group = departmentLabel(row.groupCode);
        return categoryOptionSchema.parse({
          code: row.code,
          groupCode: row.groupCode,
          groupLabelDe: group.de,
          groupLabelEn: group.en,
          labelDe: row.labelDe,
          labelEn: row.labelEn,
        });
      }),
    };
  });

  app.get('/api/v1/faq', async (request) => {
    const database = db();
    const rows = await database.db
      .select({
        slug: faqArticle.slug,
        titleDe: faqArticle.titleDe,
        titleEn: faqArticle.titleEn,
      })
      .from(faqArticle)
      .where(eq(faqArticle.published, true))
      .orderBy(asc(faqArticle.titleDe));
    await writeAccessLog(database, request);
    return { articles: rows.map((row) => faqSummarySchema.parse(row)) };
  });

  app.get<{ Params: { slug: string } }>('/api/v1/faq/:slug', async (request) => {
    if (!/^[a-z0-9_]{1,64}$/.test(request.params.slug)) {
      throw new PublicError(404, 'not_found', publicErrors.notFound);
    }
    const database = db();
    const rows = await database.db
      .select({
        slug: faqArticle.slug,
        titleDe: faqArticle.titleDe,
        titleEn: faqArticle.titleEn,
        bodyDe: faqArticle.bodyDe,
        bodyEn: faqArticle.bodyEn,
      })
      .from(faqArticle)
      .where(and(eq(faqArticle.slug, request.params.slug), eq(faqArticle.published, true)));
    await writeAccessLog(database, request);
    const row = rows[0];
    if (!row) throw new PublicError(404, 'not_found', publicErrors.notFound);
    return faqArticleSchema.parse(row);
  });

  app.get<{ Params: { id: string } }>('/api/v1/knowledge/:id', async (request) => {
    if (!z.string().uuid().safeParse(request.params.id).success) {
      throw new PublicError(404, 'not_found', publicErrors.notFound);
    }
    const database = db();
    const rows = await database.db
      .select({
        id: knowledgeArticle.id,
        title: knowledgeArticle.title,
        body: knowledgeArticle.body,
      })
      .from(knowledgeArticle)
      .where(
        and(
          eq(knowledgeArticle.id, request.params.id),
          eq(knowledgeArticle.status, 'published'),
          eq(knowledgeArticle.redacted, true),
        ),
      );
    await writeAccessLog(database, request);
    const row = rows[0];
    if (!row) throw new PublicError(404, 'not_found', publicErrors.notFound);
    return knowledgeArticleSchema.parse(row);
  });

  app.get('/api/v1/search', async (request) => {
    const parsed = searchQuerySchema.safeParse(request.query);
    if (!parsed.success) throw new PublicError(400, 'invalid_input', publicErrors.invalidInput);
    if (!searchLimiter.allow(clientAddress(request))) throw rateLimited();
    const database = db();
    const actor = await optionalStaff(database, request, options.testAuthEnabled, now());
    const query = parsed.data.q.trim();
    const hits =
      query.length < 2
        ? []
        : parsed.data.scope
          ? await searchScoped(database, query, parsed.data.scope, actor !== null, explainer)
          : await searchContent(database, query, actor !== null, explainer);
    if (actor && options.model?.configured && hits.length > 0) {
      try {
        const sentence = await options.model.explain(
          maskPersonalData(query),
          hits.map((hit) => ({ kind: hit.kind, title: hit.titleDe })),
        );
        if (sentence) {
          const de = maskPersonalData(sentence.de).slice(0, 240);
          const en = maskPersonalData(sentence.en).slice(0, 240);
          for (const hit of hits) {
            hit.sentenceDe = de;
            hit.sentenceEn = en;
          }
        }
      } catch {
        // A model that cannot answer leaves the phase 2 sentence in place.
      }
    }
    if (actor && hits.length > 0) {
      const first = hits[0];
      await database.db.insert(staffSearch).values({
        staffId: actor.id,
        queryHash: queryHash(query),
        sentenceDe: first?.sentenceDe ?? '',
        sentenceEn: first?.sentenceEn ?? '',
        hitIds: hits.map((hit) => ({ kind: hit.kind, id: hit.id })),
      });
    }
    await writeAccessLog(database, request);
    return { hits };
  });
}

function publicFields(
  row: {
    number: number;
    code: string;
    closeRequestedAt: Date | null;
    groupCode: string;
    categoryCode: string;
    categoryLabelDe: string;
    categoryLabelEn: string;
    subject: string;
    status: string;
    priority: string;
    dueOn: string | null;
    createdAt: Date;
    assigneeEmail: string;
  },
  current: Date,
): PublicTicket {
  const group = departmentLabel(row.groupCode);
  return publicTicketSchema.parse({
    number: row.number,
    code: row.code,
    closeRequested: row.closeRequestedAt !== null,
    groupCode: row.groupCode,
    groupLabelDe: group.de,
    groupLabelEn: group.en,
    categoryCode: row.categoryCode,
    categoryLabelDe: row.categoryLabelDe,
    categoryLabelEn: row.categoryLabelEn,
    subject: row.subject,
    status: enumValue(ticketStatuses, row.status),
    priority: enumValue(priorities, row.priority),
    ageSeconds: elapsedSeconds(row.createdAt, current),
    dueOn: row.dueOn,
    assigneeEmail: row.assigneeEmail,
    staffMark: row.assigneeEmail.slice(0, 3),
  });
}

function publicOrigin(origin: string | string[] | undefined): string {
  const value = Array.isArray(origin) ? origin[0] : origin;
  if (typeof value === 'string' && /^https?:\/\/[A-Za-z0-9.:-]+$/u.test(value)) {
    return value.replace(/\/$/u, '');
  }
  return 'http://127.0.0.1:5173';
}

async function expireDueTickets(database: Database, today: string): Promise<void> {
  const due = await database.db
    .update(ticket)
    .set({ status: 'expired', updatedAt: new Date() })
    .where(
      and(
        eq(ticket.status, 'open'),
        sql`${ticket.dueOn} is not null and ${ticket.dueOn} < ${today}`,
      ),
    )
    .returning({ id: ticket.id });
  if (due.length === 0) return;
  await database.db.insert(ticketEvent).values(
    due.map((row) => ({
      ticketId: row.id,
      kind: 'expired',
      payload: { reason: 'due_date' },
    })),
  );
}

async function applyPublicAction(
  database: Database,
  row: { id: string; status: string; priority: string; closeRequestedAt: Date | null },
  action: { action: 'toggle' | 'close' | 'priority'; priority?: 'p1' | 'p2' | 'p3' },
  current: Date,
  notice: { mailer: Mailer; origin: string; number: number },
): Promise<{ status: string; priority: string }> {
  if (row.status === 'closed' || row.closeRequestedAt) {
    throw new PublicError(409, 'cannot_reopen', publicErrors.cannotReopen);
  }
  if (action.action === 'close') {
    await database.db.transaction(async (tx) => {
      await tx
        .update(ticket)
        .set({ closeRequestedAt: current, updatedAt: current })
        .where(eq(ticket.id, row.id));
      await tx.insert(ticketEvent).values({
        ticketId: row.id,
        kind: 'close_requested',
        payload: { source: 'web' },
      });
    });
    return { status: row.status, priority: row.priority };
  }
  if (action.action === 'priority') {
    const priority = action.priority ?? row.priority;
    await database.db.transaction(async (tx) => {
      await tx
        .update(ticket)
        .set({ priority, priorityReason: 'manual', updatedAt: current })
        .where(eq(ticket.id, row.id));
      await tx.insert(ticketEvent).values({
        ticketId: row.id,
        kind: 'priority_changed',
        payload: { priority },
      });
    });
    return { status: row.status, priority };
  }
  if (row.status === 'open') {
    await database.db.transaction(async (tx) => {
      await tx
        .update(ticket)
        .set({ status: 'inactive', updatedAt: current })
        .where(eq(ticket.id, row.id));
      await tx.insert(ticketEvent).values({
        ticketId: row.id,
        kind: 'deactivated',
        payload: {},
      });
    });
    return { status: 'inactive', priority: row.priority };
  }
  if (row.status === 'inactive') {
    const inserted = await database.db.transaction(async (tx) => {
      await tx
        .update(ticket)
        .set({ status: 'open', updatedAt: current })
        .where(eq(ticket.id, row.id));
      return tx
        .insert(ticketEvent)
        .values([
          { ticketId: row.id, kind: 'reopened', payload: {} },
          { ticketId: row.id, kind: 'notification', payload: { audience: 'all' } },
        ])
        .returning({ id: ticketEvent.id, kind: ticketEvent.kind });
    });
    const source = inserted.find((event) => event.kind === 'notification');
    if (source) {
      try {
        await deliverReopen(database, notice.mailer, {
          ticketId: row.id,
          sourceEventId: source.id,
          number: notice.number,
          origin: notice.origin,
        });
      } catch {
        // The notification row stays. The worker sends it once mail is configured.
      }
    }
    return { status: 'open', priority: row.priority };
  }
  throw new PublicError(409, 'not_toggleable', publicErrors.notToggleable);
}

function staffColumns() {
  return {
    id: ticket.id,
    number: ticket.number,
    categoryCode: category.code,
    categoryLabelDe: category.labelDe,
    categoryLabelEn: category.labelEn,
    status: ticket.status,
    impact: ticket.impact,
    priority: ticket.priority,
    priorityReason: ticket.priorityReason,
    subject: ticket.subject,
    body: ticket.body,
    requesterEmail: ticket.requesterEmail,
    requesterName: ticket.requesterName,
    dueOn: ticket.dueOn,
    source: ticket.source,
    createdAt: ticket.createdAt,
    closedAt: ticket.closedAt,
  };
}

type StaffRow = {
  id: string;
  number: number;
  categoryCode: string;
  categoryLabelDe: string;
  categoryLabelEn: string;
  status: string;
  impact: string;
  priority: string;
  priorityReason: string;
  subject: string;
  body: string;
  requesterEmail: string | null;
  requesterName: string | null;
  dueOn: string | null;
  source: string;
  createdAt: Date;
  closedAt: Date | null;
};

function toStaffTicket(row: StaffRow, current: Date, withDuration: boolean): StaffTicket {
  const end = row.closedAt ?? current;
  return staffTicketSchema.parse({
    id: row.id,
    number: row.number,
    categoryCode: row.categoryCode,
    categoryLabelDe: row.categoryLabelDe,
    categoryLabelEn: row.categoryLabelEn,
    status: enumValue(ticketStatuses, row.status),
    impact: enumValue(impacts, row.impact),
    priority: enumValue(priorities, row.priority),
    priorityReason: row.priorityReason,
    subject: row.subject,
    body: row.body,
    requesterEmail: row.requesterEmail,
    requesterName: row.requesterName,
    dueOn: row.dueOn,
    source: row.source,
    ageSeconds: elapsedSeconds(row.createdAt, current),
    durationSeconds: withDuration ? elapsedSeconds(row.createdAt, end) : null,
  });
}

async function searchScoped(
  database: Database,
  query: string,
  scope: 'verdict' | 'summary' | 'ticket',
  staffReader: boolean,
  explainer: SearchExplainer,
): Promise<SearchHit[]> {
  const pattern = likePattern(query);
  const column =
    scope === 'verdict'
      ? 'ticket.verdict'
      : scope === 'summary'
        ? 'ticket.summary'
        : staffReader
          ? `ticket.subject || ' ' || ticket.body || ' ' || coalesce(ticket.working_markdown, '')`
          : 'ticket.subject';
  const closedOnly = scope !== 'ticket' || !staffReader;
  const rows = await database.pool.query<{ code: string; subject: string }>(
    `select ticket.code, ticket.subject
     from ticket
     where ticket.code <> ''
       and ($3::boolean = false or ticket.archived_at is not null)
       and (
         to_tsvector('german', ${column}) @@ plainto_tsquery('german', $1)
         or ${column} ilike $2 escape '\\'
       )
     order by ticket.created_at desc
     limit 20`,
    [query, pattern, closedOnly],
  );
  return rows.rows.map((row) =>
    toHit(explainer, {
      kind: 'ticket',
      id: row.code,
      titleDe: row.subject,
      titleEn: row.subject,
      href:
        staffReader && scope === 'ticket' ? `/ticket/${row.code}` : `/abgeschlossen/${row.code}`,
    }),
  );
}

async function searchContent(
  database: Database,
  query: string,
  includeTickets: boolean,
  explainer: SearchExplainer,
): Promise<SearchHit[]> {
  const pattern = likePattern(query);
  const faq = await database.pool.query<{ slug: string; title_de: string; title_en: string }>(
    `select slug, title_de, title_en
     from faq_article
     where published = true
       and (
         to_tsvector('german', title_de || ' ' || title_en || ' ' || body_de || ' ' || body_en)
           @@ plainto_tsquery('german', $1)
         or title_de ilike $2 escape '\\'
         or title_en ilike $2 escape '\\'
       )
     order by title_de
     limit 20`,
    [query, pattern],
  );
  const articles = await database.pool.query<{ id: string; title: string }>(
    `select id, title
     from knowledge_article
     where status = 'published' and redacted = true
       and (
         to_tsvector('german', title || ' ' || body) @@ plainto_tsquery('german', $1)
         or title ilike $2 escape '\\'
       )
     order by title
     limit 20`,
    [query, pattern],
  );
  const hits: SearchHit[] = [
    ...faq.rows.map((row) =>
      toHit(explainer, {
        kind: 'faq',
        id: row.slug,
        titleDe: row.title_de,
        titleEn: row.title_en,
        href: `/faq/${row.slug}`,
      }),
    ),
    ...articles.rows.map((row) =>
      toHit(explainer, {
        kind: 'article',
        id: row.id,
        titleDe: row.title,
        titleEn: row.title,
        href: `/wissen/${row.id}`,
      }),
    ),
  ];
  if (includeTickets) {
    const tickets = await database.pool.query<{ id: string; number: number; subject: string }>(
      `select ticket.id, ticket.number, ticket.subject
       from ticket
       join category on category.code = ticket.category_code
       where to_tsvector(
           'german',
           ticket.subject || ' ' || ticket.body || ' ' || category.label_de || ' ' || category.label_en
         ) @@ plainto_tsquery('german', $1)
         or ticket.subject ilike $2 escape '\\'
         or category.label_de ilike $2 escape '\\'
         or category.label_en ilike $2 escape '\\'
       order by ticket.created_at desc
       limit 20`,
      [query, pattern],
    );
    hits.push(
      ...tickets.rows.map((row) =>
        toHit(explainer, {
          kind: 'ticket',
          id: row.id,
          titleDe: row.subject,
          titleEn: row.subject,
          href: `/mitarbeit/ticket/${row.number}`,
        }),
      ),
    );
  }
  return hits.slice(0, 20);
}

function toHit(
  explainer: SearchExplainer,
  hit: {
    kind: SearchHit['kind'];
    id: string;
    titleDe: string;
    titleEn: string;
    href: string | null;
  },
): SearchHit {
  const sentence = explainer.explain({ kind: hit.kind, title: hit.titleDe });
  return searchHitSchema.parse({ ...hit, sentenceDe: sentence.de, sentenceEn: sentence.en });
}

function likePattern(query: string): string {
  return `%${query.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

function elapsedSeconds(start: Date, end: Date): number {
  return Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000));
}

function enumValue<T extends string>(values: readonly T[], value: string): T {
  const found = values.find((entry) => entry === value);
  if (!found) throw new PublicError(500, 'internal_error', publicErrors.internal);
  return found;
}
