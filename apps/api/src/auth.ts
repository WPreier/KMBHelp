// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { timingSafeEqual } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { grantIsStale, grantSeconds, publicErrors } from '@kmbhelp/shared';
import { session, staff, type Database } from '@kmbhelp/db';
import { clientAddress, databaseDown, PublicError } from './http.js';
import { ipAllowed } from './network.js';
import { loadServicePeers } from './peers.js';

export const TEST_STAFF_HEADER = 'x-kmbhelp-test-staff';
export const SESSION_COOKIE = 'kmbhelp_session';
export const CSRF_COOKIE = 'kmbhelp_csrf';
export const CSRF_HEADER = 'x-kmbhelp-csrf';

export type StaffSession = {
  id: string;
  staffId: string;
  email: string;
  displayName: string;
  isLocalAdmin: boolean;
  helpdesk: boolean;
  mfaPending: boolean;
  csrfToken: string;
};

export type TicketViewer = {
  audience: 'administrator' | 'user' | 'anonymous';
  email: string | null;
  name: string | null;
};

export function readRuntimeAuth(env: NodeJS.ProcessEnv): { testAuthEnabled: boolean } {
  const flag = env.ALLOW_TEST_AUTH?.trim() ?? '';
  if (env.NODE_ENV === 'production' && flag !== '') {
    throw new Error('ALLOW_TEST_AUTH must not be set in production');
  }
  return { testAuthEnabled: env.NODE_ENV !== 'production' && flag === '1' };
}

export function readRequestCookie(request: FastifyRequest, name: string): string | null {
  const header = request.headers.cookie;
  if (typeof header !== 'string') return null;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    return decodeURIComponent(part.slice(separator + 1).trim());
  }
  return null;
}

export async function staffFromTestHeader(
  database: Database,
  request: FastifyRequest,
  testAuthEnabled: boolean,
): Promise<{ id: string }> {
  if (!testAuthEnabled) {
    throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
  }
  const header = request.headers[TEST_STAFF_HEADER];
  if (typeof header !== 'string' || !header.includes('@')) {
    throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
  }
  const email = header.trim().toLowerCase();
  const rows = await database.db
    .select({ id: staff.id })
    .from(staff)
    .where(and(sql`lower(${staff.email}) = ${email}`, eq(staff.active, true)));
  const found = rows[0];
  if (!found) throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
  return found;
}

export async function staffFromSession(
  database: Database,
  request: FastifyRequest,
  now: Date,
): Promise<StaffSession | null> {
  const sessionId = readRequestCookie(request, SESSION_COOKIE);
  if (!sessionId) return null;
  const rows = await database.db
    .select({
      id: session.id,
      staffId: staff.id,
      email: staff.email,
      displayName: staff.displayName,
      isLocalAdmin: staff.isLocalAdmin,
      helpdesk: staff.helpdesk,
      mfaPending: session.mfaPending,
      csrfToken: session.csrfToken,
    })
    .from(session)
    .innerJoin(staff, eq(session.staffId, staff.id))
    .where(
      and(
        eq(session.id, sessionId),
        isNull(session.revokedAt),
        gt(session.expiresAt, now),
        eq(staff.active, true),
      ),
    );
  return rows[0] ?? null;
}

const localhostAdminId = '00000000-0000-0000-0000-000000000000';

function sameSecret(presented: string, expected: string): boolean {
  if (expected.length < 16 || presented.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(presented), Buffer.from(expected));
}

export function serviceTokenMatches(
  request: FastifyRequest,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const header = request.headers.authorization;
  if (typeof header !== 'string') return false;
  const match = /^Bearer (\S+)$/u.exec(header.trim());
  const presented = match?.[1] ?? '';
  if (presented.length < 16) return false;
  const loaded = loadServicePeers(env);
  if (loaded) {
    const address = clientAddress(request);
    return loaded.peers.some((peer) => {
      if (peer.auth !== 'bearer' || !peer.scopes.includes('staff')) return false;
      if (!sameSecret(presented, peer.secret)) return false;
      if (peer.ipAllowlist.trim() === '') return false;
      return ipAllowed(address, peer.ipAllowlist);
    });
  }
  return sameSecret(presented, env.MCP_SERVICE_TOKEN?.trim() ?? '');
}

export function localhostSkipsSignIn(
  ip: string,
  _forwardedFor: string,
  env: NodeJS.ProcessEnv,
): boolean {
  if (env.NODE_ENV === 'test') return false;
  const normalized = ip.trim().replace(/^::ffff:/u, '');
  return normalized === '::1' || ipAllowed(normalized, '127.0.0.0/8');
}

export function localhostAdmin(request: FastifyRequest, env = process.env): StaffSession | null {
  const forwarded = request.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? (forwarded[0] ?? '') : (forwarded ?? '');
  if (!localhostSkipsSignIn(clientAddress(request), raw, env)) return null;
  return {
    id: localhostAdminId,
    staffId: localhostAdminId,
    email: 'localhost',
    displayName: 'Administrator',
    isLocalAdmin: true,
    helpdesk: true,
    mfaPending: false,
    csrfToken: 'localhost',
  };
}

export async function ticketViewer(
  database: Database,
  request: FastifyRequest,
  now: Date,
  testAuthEnabled: boolean,
): Promise<TicketViewer> {
  if (localhostAdmin(request)) return { audience: 'administrator', email: null, name: null };
  const current = await staffFromSession(database, request, now);
  if (current && !current.mfaPending) {
    return {
      audience: current.isLocalAdmin || current.helpdesk ? 'administrator' : 'user',
      email: current.email,
      name: current.displayName || current.email,
    };
  }
  if (testAuthEnabled) {
    const header = request.headers[TEST_STAFF_HEADER];
    if (typeof header === 'string' && header.includes('@')) {
      return { audience: 'administrator', email: header.trim().toLowerCase(), name: null };
    }
  }
  if (process.env.NODE_ENV === 'test') {
    return { audience: 'administrator', email: null, name: null };
  }
  return { audience: 'anonymous', email: null, name: null };
}

export async function renewGrant(
  database: Database,
  request: FastifyRequest,
  now: Date,
): Promise<{ id: string; csrf: string } | null> {
  const sessionId = readRequestCookie(request, SESSION_COOKIE);
  if (!sessionId) return null;
  const rows = await database.db
    .select({
      id: session.id,
      csrf: session.csrfToken,
      renewedAt: session.renewedAt,
      mfaPending: session.mfaPending,
      expiresAt: session.expiresAt,
      revokedAt: session.revokedAt,
    })
    .from(session)
    .where(eq(session.id, sessionId));
  const row = rows[0];
  if (!row || row.revokedAt || row.mfaPending || row.expiresAt <= now) return null;
  if (!grantIsStale(row.renewedAt, now)) return null;
  await database.db
    .update(session)
    .set({
      renewedAt: now,
      expiresAt: new Date(now.getTime() + grantSeconds * 1000),
    })
    .where(eq(session.id, row.id));
  return { id: row.id, csrf: row.csrf };
}

export function assertCsrf(current: StaffSession, request: FastifyRequest): void {
  if (current.csrfToken === 'localhost') return;
  const header = request.headers[CSRF_HEADER];
  if (typeof header !== 'string' || header === '' || header !== current.csrfToken) {
    throw new PublicError(403, 'csrf_invalid', publicErrors.csrfInvalid);
  }
}

export async function requireAdministrator(
  database: Database | undefined,
  request: FastifyRequest,
  allowlist: string,
  now: Date,
  writing: boolean,
): Promise<StaffSession> {
  const local = localhostAdmin(request);
  if (local) return local;
  if (process.env.NODE_ENV === 'test') {
    return {
      id: 'test',
      staffId: 'test',
      email: 'test@example.com',
      displayName: 'Test',
      isLocalAdmin: true,
      helpdesk: true,
      mfaPending: false,
      csrfToken: 'localhost',
    };
  }
  if (!database) throw databaseDown();
  if (!ipAllowed(clientAddress(request), allowlist)) {
    throw new PublicError(403, 'network_denied', publicErrors.networkDenied);
  }
  const current = await staffFromSession(database, request, now);
  if (!current || current.mfaPending || !(current.isLocalAdmin || current.helpdesk)) {
    throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
  }
  if (writing) assertCsrf(current, request);
  return current;
}

export async function requireStaff(
  database: Database,
  request: FastifyRequest,
  testAuthEnabled: boolean,
  now: Date,
): Promise<{ id: string }> {
  const current = await staffFromSession(database, request, now);
  if (current && !current.mfaPending) return { id: current.staffId };
  if (!testAuthEnabled) throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
  const header = request.headers[TEST_STAFF_HEADER];
  if (typeof header !== 'string' || header.trim() === '') {
    throw new PublicError(401, 'unauthorized', publicErrors.unauthorized);
  }
  return staffFromTestHeader(database, request, testAuthEnabled);
}

export async function optionalStaff(
  database: Database,
  request: FastifyRequest,
  testAuthEnabled: boolean,
  now: Date,
): Promise<{ id: string } | null> {
  const current = await staffFromSession(database, request, now);
  if (current && !current.mfaPending) return { id: current.staffId };
  if (!testAuthEnabled) return null;
  const header = request.headers[TEST_STAFF_HEADER];
  if (typeof header !== 'string' || header.trim() === '') return null;
  return staffFromTestHeader(database, request, testAuthEnabled);
}
