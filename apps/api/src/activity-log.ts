// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { and, desc, gte, ilike, lte, or, type SQL } from 'drizzle-orm';
import { activityLog, type Database } from '@kmbhelp/db';
import { enqueueFileLog, logFilePath } from './file-log.js';

export type ActivityEntry = {
  actor: string;
  kind: 'page' | 'mail';
  target: string;
  detail: string;
  ip: string;
};

export type ActivityRow = ActivityEntry & { at: Date };

export function activityLogPath(env: NodeJS.ProcessEnv = process.env): string {
  return logFilePath('activity', env);
}

export function activityLine(entry: ActivityRow): string {
  const kind = entry.kind === 'page' ? 'Seite' : entry.kind === 'mail' ? 'Mail' : entry.kind;
  const fields = [entry.at.toISOString(), entry.actor, kind, entry.target, entry.detail].map(
    (field) => field.replace(/[\t\r\n]/gu, ' ').slice(0, 300),
  );
  return fields.join('\t');
}

export function appendActivityFile(entry: ActivityRow, env: NodeJS.ProcessEnv = process.env): void {
  const file = entry.kind === 'mail' ? 'mail' : 'activity';
  enqueueFileLog(file, activityLine(entry), env);
}

export async function writeActivity(
  database: Database,
  entry: ActivityEntry,
  env: NodeJS.ProcessEnv = process.env,
  file = true,
): Promise<void> {
  const row: ActivityRow = { ...entry, at: new Date() };
  await database.db.insert(activityLog).values({
    actor: entry.actor.slice(0, 200),
    kind: entry.kind,
    target: entry.target.slice(0, 200),
    detail: entry.detail.slice(0, 300),
    ip: entry.ip.slice(0, 80),
  });
  if (!file) return;
  appendActivityFile(row, env);
}

export async function readActivity(
  database: Database,
  filter: { from?: Date | undefined; to?: Date | undefined; q?: string | undefined; limit: number },
): Promise<ActivityRow[]> {
  const terms: SQL[] = [];
  if (filter.from) terms.push(gte(activityLog.at, filter.from));
  if (filter.to) terms.push(lte(activityLog.at, filter.to));
  const query = filter.q?.trim();
  if (query) {
    const pattern = `%${query.replace(/[\\%_]/gu, (character) => `\\${character}`)}%`;
    const match = or(
      ilike(activityLog.actor, pattern),
      ilike(activityLog.kind, pattern),
      ilike(activityLog.target, pattern),
      ilike(activityLog.detail, pattern),
    );
    if (match) terms.push(match);
  }
  const rows = await database.db
    .select({
      at: activityLog.at,
      actor: activityLog.actor,
      kind: activityLog.kind,
      target: activityLog.target,
      detail: activityLog.detail,
      ip: activityLog.ip,
    })
    .from(activityLog)
    .where(terms.length > 0 ? and(...terms) : undefined)
    .orderBy(desc(activityLog.at))
    .limit(filter.limit);
  return rows.map((row) => ({ ...row, kind: row.kind === 'mail' ? 'mail' : 'page' }));
}
