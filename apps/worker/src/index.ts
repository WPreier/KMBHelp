// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { createDatabase } from '@kmbhelp/db';
import { adoptLegacyConfig, loadEnvFileIfPresent, loadWorkstationEnv } from '@kmbhelp/shared/env';
import { runMailCycle } from '@kmbhelp/api/mail-cycle';
import { maybeRotateLogs } from '@kmbhelp/api/log-rotate';
import { runTicketArchive } from '@kmbhelp/api/ticket-archive';
import { runPartnerShop } from '@kmbhelp/api/partner-shop';
import { workerStartupEvent } from './worker.js';

loadEnvFileIfPresent(new URL('../../../.env', import.meta.url));
loadWorkstationEnv();
adoptLegacyConfig();

const database = process.env.DATABASE_URL?.trim()
  ? createDatabase(process.env.DATABASE_URL)
  : undefined;

process.stdout.write(
  `${JSON.stringify({ level: 'info', component: 'kmbhelp-worker', event: workerStartupEvent(process.env) })}\n`,
);

let running = false;
let lastSlot: string | null = null;

async function tick(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const result = await runMailCycle({ database, env: process.env, lastSlot });
    if (result.slot) lastSlot = result.slot;
    await runTicketArchive({ database, env: process.env });
    await maybeRotateLogs({ database, env: process.env });
    await runPartnerShop({ database, env: process.env });
  } catch {
    process.stderr.write(
      `${JSON.stringify({ level: 'error', component: 'kmbhelp-worker', event: 'cycle_failed' })}\n`,
    );
  } finally {
    running = false;
  }
}

void tick();
setInterval(() => {
  void tick();
}, 60_000);
