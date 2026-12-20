// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { convertPeers } from './peers-convert.js';
import { loadServicePeers, resetPeersCache } from './peers.js';
import { partnerShopConfigFromEnv } from './partner-shop.js';

const directories: string[] = [];
const apps: FastifyInstance[] = [];

afterEach(async () => {
  resetPeersCache();
  delete process.env.PEERS_FILE;
  await Promise.all(apps.splice(0).map((app) => app.close()));
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const directory = mkdtempSync(join(tmpdir(), 'kmbhelp-peers-'));
  directories.push(directory);
  return directory;
}

describe('service peers', () => {
  it('keeps the legacy bearer token when no peers file is set', async () => {
    const previous = process.env.MCP_SERVICE_TOKEN;
    process.env.MCP_SERVICE_TOKEN = 'test-token-not-a-secret-01';
    try {
      const app = buildApp();
      apps.push(app);
      await app.ready();
      const hidden = await request(app.server).get('/api/v1/staff/assignable');
      expect(hidden.status).toBe(401);
      const opened = await request(app.server)
        .get('/api/v1/staff/assignable')
        .set('authorization', 'Bearer test-token-not-a-secret-01');
      expect(opened.status).not.toBe(401);
    } finally {
      if (previous === undefined) delete process.env.MCP_SERVICE_TOKEN;
      else process.env.MCP_SERVICE_TOKEN = previous;
    }
  });

  it('accepts a staff bearer only from the allowlist', async () => {
    const directory = tempDir();
    const file = join(directory, 'peers.json');
    writeFileSync(
      file,
      JSON.stringify({
        peers: [
          {
            id: 'mcp',
            auth: 'bearer',
            secret: 'test-token-not-a-secret-01',
            ipAllowlist: '127.0.0.1',
            scopes: ['staff'],
          },
        ],
      }),
    );
    process.env.PEERS_FILE = file;
    resetPeersCache();
    const app = buildApp();
    apps.push(app);
    await app.ready();
    const opened = await request(app.server)
      .get('/api/v1/staff/assignable')
      .set('authorization', 'Bearer test-token-not-a-secret-01');
    expect(opened.status).not.toBe(401);

    writeFileSync(
      file,
      JSON.stringify({
        peers: [
          {
            id: 'mcp',
            auth: 'bearer',
            secret: 'test-token-not-a-secret-01',
            ipAllowlist: '192.0.2.10',
            scopes: ['staff'],
          },
        ],
      }),
    );
    resetPeersCache();
    const blocked = await request(app.server)
      .get('/api/v1/staff/assignable')
      .set('authorization', 'Bearer test-token-not-a-secret-01');
    expect(blocked.status).toBe(401);
  });

  it('loads the shop peer from the file and ignores the legacy shop secret', () => {
    const directory = tempDir();
    const file = join(directory, 'peers.json');
    writeFileSync(
      file,
      JSON.stringify({
        peers: [
          {
            id: 'shop',
            auth: 'hmac',
            secret: 's'.repeat(32),
            webhookSecret: 'w'.repeat(32),
            webhookUrl: 'https://shop.example.invalid/hooks/tickets',
            ipAllowlist: '192.0.2.20',
            scopes: ['shop'],
          },
        ],
      }),
    );
    const config = partnerShopConfigFromEnv({
      NODE_ENV: 'test',
      PEERS_FILE: file,
      PARTNER_SHOP_SECRET: 'legacy-secret-must-not-win-0001',
      PARTNER_SHOP_IP_ALLOWLIST: '127.0.0.1',
    });
    expect(config.secret).toBe('s'.repeat(32));
    expect(config.ipAllowlist).toBe('192.0.2.20');
    expect(config.webhookSecret).toBe('w'.repeat(32));
  });

  it('denies service calls when the peers file cannot be read', () => {
    const directory = tempDir();
    const file = join(directory, 'peers.json');
    writeFileSync(file, '{not-json');
    process.env.PEERS_FILE = file;
    resetPeersCache();
    expect(loadServicePeers()?.peers).toEqual([]);
  });

  it('writes a peers file from the legacy values and leaves an existing file alone', () => {
    const directory = tempDir();
    const file = join(directory, 'peers.json');
    const env = {
      NODE_ENV: 'test',
      PEERS_FILE: file,
      MCP_SERVICE_TOKEN: 'test-token-not-a-secret-01',
      ADMIN_IP_ALLOWLIST: '192.168.191.0/24',
      PARTNER_SHOP_SECRET: 's'.repeat(32),
      PARTNER_SHOP_WEBHOOK_SECRET: 'w'.repeat(32),
      PARTNER_SHOP_WEBHOOK_URL: 'https://shop.example.invalid/hooks/tickets',
      PARTNER_SHOP_IP_ALLOWLIST: '192.0.2.20',
    };
    const first = convertPeers(env);
    expect(first.kind).toBe('wrote');
    expect(first.ids).toEqual(['mcp', 'shop']);
    const written = readFileSync(file, 'utf8');
    expect(written).toContain('"id": "mcp"');
    expect(written).toContain('127.0.0.0/8');
    const second = convertPeers(env);
    expect(second.kind).toBe('kept');
    expect(readFileSync(file, 'utf8')).toBe(written);
  });
});
