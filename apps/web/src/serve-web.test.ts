// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { createWebServer, resolveWebFile } from '../serve-web.mjs';

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        }),
    ),
  );
});

describe('web file server', () => {
  it('serves index.html for client routes and keeps real files', async () => {
    const root = mkdtempSync(join(tmpdir(), 'kmbhelp-web-'));
    writeFileSync(join(root, 'index.html'), '<!doctype html><title>KMBHelp</title>');
    writeFileSync(join(root, 'theme-boot.js'), 'console.log("boot")');
    expect(resolveWebFile(root, '/anmelden')).toBe(join(root, 'index.html'));
    expect(resolveWebFile(root, '/ticket/26-0091')).toBe(join(root, 'index.html'));
    expect(resolveWebFile(root, '/theme-boot.js')).toBe(join(root, 'theme-boot.js'));
    expect(resolveWebFile(root, '/missing.js')).toBeNull();
    expect(resolveWebFile(root, '/../secret')).toBeNull();

    const server = createWebServer(root);
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('listen');
    const page = await fetch(`http://127.0.0.1:${address.port}/anmelden`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('KMBHelp');
    const missing = await fetch(`http://127.0.0.1:${address.port}/missing.js`);
    expect(missing.status).toBe(404);
  });
});
