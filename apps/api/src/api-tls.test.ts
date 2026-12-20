// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { request as httpsRequest } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { readApiTls } from './api-tls.js';
import { buildApp } from './app.js';

const directories: string[] = [];
const apps: FastifyInstance[] = [];
const previous = {
  cert: process.env.API_TLS_CERT,
  key: process.env.API_TLS_KEY,
  ca: process.env.API_TLS_CLIENT_CA,
  requireClient: process.env.API_TLS_REQUIRE_CLIENT,
  required: process.env.API_TLS_REQUIRED,
};

afterEach(async () => {
  restore('API_TLS_CERT', previous.cert);
  restore('API_TLS_KEY', previous.key);
  restore('API_TLS_CLIENT_CA', previous.ca);
  restore('API_TLS_REQUIRE_CLIENT', previous.requireClient);
  restore('API_TLS_REQUIRED', previous.required);
  await Promise.all(apps.splice(0).map((app) => app.close()));
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

function restore(key: string, value: string | undefined): void {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

function opensslBin(): string | null {
  const candidates = ['openssl', 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe'];
  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ['version'], { stdio: 'ignore' });
      return candidate;
    } catch {
      if (candidate !== 'openssl' && existsSync(candidate)) return candidate;
    }
  }
  return null;
}

describe('API TLS', () => {
  it('stays off when no certificate path is set', () => {
    delete process.env.API_TLS_CERT;
    delete process.env.API_TLS_KEY;
    delete process.env.API_TLS_CLIENT_CA;
    delete process.env.API_TLS_REQUIRE_CLIENT;
    delete process.env.API_TLS_REQUIRED;
    expect(readApiTls()).toBeNull();
  });

  it('refuses a required TLS start without certificate files', () => {
    delete process.env.API_TLS_CERT;
    delete process.env.API_TLS_KEY;
    process.env.API_TLS_REQUIRED = '1';
    expect(() => readApiTls()).toThrow(/API_TLS_CERT/);
  });

  it('serves health over TLS when throwaway files exist', async () => {
    const openssl = opensslBin();
    expect(openssl).toBeTruthy();
    if (!openssl) return;
    const directory = mkdtempSync(join(tmpdir(), 'kmbhelp-tls-'));
    directories.push(directory);
    const key = join(directory, 'key.pem');
    const cert = join(directory, 'cert.pem');
    const opensslEnv = { ...process.env };
    const gitConf = 'C:\\Program Files\\Git\\usr\\ssl\\openssl.cnf';
    if (existsSync(gitConf)) opensslEnv.OPENSSL_CONF = gitConf;
    execFileSync(
      openssl,
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-keyout',
        key,
        '-out',
        cert,
        '-days',
        '1',
        '-nodes',
        '-subj',
        '/CN=kmbhelp-test',
      ],
      { stdio: 'ignore', env: opensslEnv },
    );
    process.env.API_TLS_CERT = cert;
    process.env.API_TLS_KEY = key;
    delete process.env.API_TLS_CLIENT_CA;
    delete process.env.API_TLS_REQUIRE_CLIENT;
    const app = buildApp({ checkDatabase: async () => true, smtp: 'up' });
    apps.push(app);
    await app.listen({ port: 0, host: '127.0.0.1' });
    const address = app.server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    const body = await new Promise<string>((resolve, reject) => {
      const req = httpsRequest(
        {
          host: '127.0.0.1',
          port,
          path: '/api/health',
          rejectUnauthorized: false,
        },
        (response) => {
          const chunks: Buffer[] = [];
          response.on('data', (chunk: Buffer) => chunks.push(chunk));
          response.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        },
      );
      req.on('error', reject);
      req.end();
    });
    expect(body).toContain('"service":"kmbhelp-api"');
  });
});
