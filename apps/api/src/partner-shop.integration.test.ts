// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { randomBytes, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, partnerOutbox, seedCatalog, ticket, ticketEvent } from '@kmbhelp/db';
import { applyMigrations, createTestResidue, deleteTestResidue } from '@kmbhelp/db/testing';
import { loadWorkstationEnv } from '@kmbhelp/shared/env';
import { buildApp } from './app.js';
import {
  collectPartnerEvents,
  deliverPartnerOutbox,
  partnerShopPrefix,
  partnerSignature,
  signedPartnerHeaders,
  type PartnerShopConfig,
  type WebhookSender,
} from './partner-shop.js';

loadWorkstationEnv();
const databaseUrl = process.env.DATABASE_URL?.trim();

// Test-only values, generated per run. Never a real key.
const config: PartnerShopConfig = {
  secret: randomBytes(24).toString('base64url'),
  webhookSecret: randomBytes(24).toString('base64url'),
  webhookUrl: 'https://shop.example.invalid/hooks/tickets',
  ipAllowlist: '127.0.0.1',
};

describe.skipIf(!databaseUrl)('partner shop interface against postgres', () => {
  const database = createDatabase(databaseUrl ?? '');
  const residue = createTestResidue();
  let app: FastifyInstance;
  let clock = new Date('2026-12-09T13:00:00Z');

  async function call(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    tweak?: (headers: Record<string, string>) => void,
  ) {
    const payload = body === undefined ? '' : JSON.stringify(body);
    const url = `${partnerShopPrefix}${path}`;
    const headers: Record<string, string> = signedPartnerHeaders(config.secret, {
      method,
      path: url,
      body: payload,
      now: clock,
      nonce: randomBytes(18).toString('base64url'),
    });
    if (payload !== '') headers['content-type'] = 'application/json';
    tweak?.(headers);
    const response = await app.inject({
      method,
      url,
      headers,
      remoteAddress: '127.0.0.1',
      ...(payload !== '' ? { payload } : {}),
    });
    return { status: response.statusCode, body: response.json() as Record<string, unknown> };
  }

  async function createShopTicket(extra: Record<string, unknown> = {}) {
    const shopRef = `OP-2026-${randomUUID()}`;
    const result = await call('POST', '/tickets', {
      shop_ref: shopRef,
      kunde: { nummer: 'K-1001', name: 'Testkunde' },
      kategorie: 'admin_entscheidung',
      prioritaet: 'P2',
      betreff: `Lieferant lehnt ab ${randomUUID()}`,
      text: 'Bestellung wurde abgelehnt. Bitte entscheiden.',
      bezug: { art: 'bestellung', id: 'B-77' },
      ...extra,
    });
    const id = await database.db
      .select({ id: ticket.id })
      .from(ticket)
      .where(eq(ticket.code, String(result.body.ticket_id)));
    if (id[0]) residue.ticketIds.push(id[0].id);
    return { shopRef, ...result };
  }

  beforeAll(async () => {
    await applyMigrations(database);
    await seedCatalog(database);
    app = buildApp({ database, partnerShop: config, now: () => clock });
    await app.ready();
  });

  afterEach(async () => {
    clock = new Date('2026-12-09T13:00:00Z');
    await deleteTestResidue(database, residue);
  });

  afterAll(async () => {
    await app.close();
    await database.pool.end();
  });

  it('creates a ticket once per shop reference', async () => {
    const first = await createShopTicket();
    expect(first.status).toBe(201);
    expect(first.body.ticket_id).toMatch(/^\d{2}-\d{4}$/u);
    expect(first.body.status).toBe('offen');
    expect(first.body.prioritaet).toBe('P2');
    expect(first.body.neu).toBe(true);
    expect(String(first.body.link)).toContain('/mitarbeit/ticket/');
    const again = await call('POST', '/tickets', {
      shop_ref: first.shopRef,
      kunde: { nummer: 'K-1001' },
      kategorie: 'admin_entscheidung',
      prioritaet: 'P2',
      betreff: 'zweiter Versuch',
      text: 'gleiche Referenz',
    });
    expect(again.status).toBe(200);
    expect(again.body.ticket_id).toBe(first.body.ticket_id);
    expect(again.body.neu).toBe(false);
  });

  it('rejects a wrong signature, an old time, a replayed nonce and a foreign address', async () => {
    const wrong = await call('GET', '/health', undefined, (headers) => {
      headers['X-PPC-Signatur'] = 'a'.repeat(64);
    });
    expect(wrong.status).toBe(401);
    const old = await call('GET', '/health', undefined, (headers) => {
      const time = String(Math.floor(clock.getTime() / 1000) - 600);
      headers['X-PPC-Zeit'] = time;
      headers['X-PPC-Signatur'] = partnerSignature(config.secret, {
        method: 'GET',
        path: `${partnerShopPrefix}/health`,
        time,
        nonce: headers['X-PPC-Nonce'] ?? '',
        body: '',
      });
    });
    expect(old.status).toBe(401);
    const url = `${partnerShopPrefix}/health`;
    const headers = signedPartnerHeaders(config.secret, {
      method: 'GET',
      path: url,
      body: '',
      now: clock,
      nonce: randomBytes(18).toString('base64url'),
    });
    const once = await app.inject({ method: 'GET', url, headers, remoteAddress: '127.0.0.1' });
    expect(once.statusCode).toBe(200);
    const twice = await app.inject({ method: 'GET', url, headers, remoteAddress: '127.0.0.1' });
    expect(twice.statusCode).toBe(409);
    const foreign = await app.inject({
      method: 'GET',
      url,
      headers: { ...headers, 'X-PPC-Nonce': randomBytes(18).toString('base64url') },
      remoteAddress: '198.51.100.7',
    });
    expect(foreign.statusCode).toBe(403);
  });

  it('closes the ticket as done from the shop and does not echo it back', async () => {
    const created = await createShopTicket();
    const id = String(created.body.ticket_id);
    const comment = await call('POST', `/tickets/${id}/kommentare`, {
      text: 'Admin hat Lieferant B gewählt.',
      autor: 'Admin',
    });
    expect(comment.status).toBe(201);
    const done = await call('PATCH', `/tickets/${id}`, {
      status: 'erledigt',
      kommentar: 'Im Shop erledigt: anderer Lieferant bestellt.',
    });
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('erledigt');
    const again = await call('PATCH', `/tickets/${id}`, { status: 'erledigt' });
    expect(again.status).toBe(200);
    expect(again.body.status).toBe('erledigt');
    const rows = await database.db
      .select({ markdown: ticket.workingMarkdown, verdict: ticket.verdict, id: ticket.id })
      .from(ticket)
      .where(eq(ticket.code, id));
    expect(rows[0]?.markdown).toContain('Admin hat Lieferant B gewählt.');
    expect(rows[0]?.verdict).toBe('Im Shop erledigt: anderer Lieferant bestellt.');
    await collectPartnerEvents(database, clock);
    const queued = await database.db
      .select()
      .from(partnerOutbox)
      .where(eq(partnerOutbox.ticketId, rows[0]?.id ?? ''));
    expect(queued).toHaveLength(0);
    const reopened = await call('PATCH', `/tickets/${id}`, { status: 'offen' });
    expect(reopened.body.status).toBe('offen');
  });

  it('keeps a closed ticket closed', async () => {
    const created = await createShopTicket();
    const id = String(created.body.ticket_id);
    await database.db.update(ticket).set({ status: 'closed' }).where(eq(ticket.code, id));
    const reopen = await call('PATCH', `/tickets/${id}`, { status: 'offen' });
    expect(reopen.status).toBe(409);
    const comment = await call('POST', `/tickets/${id}/kommentare`, { text: 'zu spät' });
    expect(comment.status).toBe(409);
  });

  it('lists tickets of a customer and removes the customer reference', async () => {
    const customer = `K-${randomUUID().slice(0, 8)}`;
    await createShopTicket({ kunde: { nummer: customer, name: 'Zu löschen' } });
    const list = await call('GET', `/tickets?kunde=${customer}`);
    expect(list.status).toBe(200);
    expect(list.body.tickets).toHaveLength(1);
    const removed = await call('DELETE', `/kunden/${customer}`);
    expect(removed.body.tickets).toBe(1);
    const after = await call('GET', `/tickets?kunde=${customer}`);
    expect(after.body.tickets).toHaveLength(0);
  });

  it('rejects unknown fields and unknown tickets', async () => {
    const invalid = await call('POST', '/tickets', {
      shop_ref: 'OP-2026-x',
      kunde: { nummer: 'K-1', mail: 'kunde@example.invalid' },
      kategorie: 'admin_entscheidung',
      prioritaet: 'P1',
      betreff: 'x',
      text: 'y',
    });
    expect(invalid.status).toBe(400);
    const missing = await call('GET', '/tickets/99-9999');
    expect(missing.status).toBe(404);
  });

  it('sends status changes and questions from the helpdesk to the shop, signed and retried', async () => {
    const created = await createShopTicket();
    const id = String(created.body.ticket_id);
    const rows = await database.db
      .select({ id: ticket.id })
      .from(ticket)
      .where(eq(ticket.code, id));
    const ticketId = rows[0]?.id ?? '';
    clock = new Date('2026-12-09T13:05:00Z');
    await database.db.insert(ticketEvent).values({
      ticketId,
      kind: 'question',
      at: clock,
      payload: { text: 'Welcher Ersatzlieferant ist gewünscht?' },
    });
    await database.db
      .update(ticket)
      .set({ closeRequestedAt: clock, verdict: 'Lieferant B' })
      .where(eq(ticket.id, ticketId));
    await collectPartnerEvents(database, clock);
    await collectPartnerEvents(database, clock);
    const queued = await database.db
      .select({ event: partnerOutbox.event })
      .from(partnerOutbox)
      .where(eq(partnerOutbox.ticketId, ticketId));
    expect(queued.map((row) => row.event).sort()).toEqual([
      'ticket.antwort',
      'ticket.status_geaendert',
    ]);

    const seen: { headers: Record<string, string>; body: string }[] = [];
    let answer = 503;
    const sender: WebhookSender = async (request) => {
      seen.push({ headers: request.headers, body: request.body });
      return answer;
    };
    const failed = await deliverPartnerOutbox(database, config, clock, sender);
    expect(failed.failed).toBeGreaterThanOrEqual(2);
    const early = await deliverPartnerOutbox(database, config, clock, sender);
    expect(early.delivered + early.failed).toBe(0);
    answer = 204;
    const later = new Date(clock.getTime() + 2 * 60_000);
    const ok = await deliverPartnerOutbox(database, config, later, sender);
    expect(ok.delivered).toBeGreaterThanOrEqual(2);
    const mine = seen.filter((entry) => entry.body.includes(id));
    const events = mine.map((entry) => (JSON.parse(entry.body) as { event: string }).event);
    expect(events).toContain('ticket.antwort');
    expect(events).toContain('ticket.status_geaendert');
    const sample = mine[0];
    if (!sample) throw new Error('no webhook captured');
    expect(sample.headers['X-PPC-Signatur']).toBe(
      partnerSignature(config.webhookSecret, {
        method: 'POST',
        path: '/hooks/tickets',
        time: sample.headers['X-PPC-Zeit'] ?? '',
        nonce: sample.headers['X-PPC-Nonce'] ?? '',
        body: sample.body,
      }),
    );
  });
});
