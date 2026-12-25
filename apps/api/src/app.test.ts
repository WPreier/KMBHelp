// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import type { FastifyInstance } from 'fastify';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type BuildAppOptions } from './app.js';
import { readPort } from './port.js';

const apps: FastifyInstance[] = [];

async function start(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = buildApp(options);
  apps.push(app);
  await app.ready();
  return app;
}

describe('GET /api/health', () => {
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  it('reports the database as down when no check is configured', async () => {
    const app = await start();
    const response = await request(app.server).get('/api/health');
    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: 'degraded',
      service: 'kmbhelp-api',
      database: 'down',
      worker: 'down',
      smtp: 'down',
    });
  });

  it('reports the configured SMTP answer', async () => {
    const app = await start({ checkDatabase: async () => true, smtp: 'up' });
    const response = await request(app.server).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.smtp).toBe('up');
  });

  it('reports ok when the database check succeeds', async () => {
    const app = await start({ checkDatabase: async () => true });
    const response = await request(app.server).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.database).toBe('up');
    expect(response.body.worker).toBe('down');
    expect(response.body.status).toBe('ok');
  });

  it('serves the OpenAPI document', async () => {
    const app = await start();
    const response = await request(app.server).get('/api/docs');
    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe('3.0.3');
    expect(response.body.paths['/api/health']).toBeTruthy();
  });

  it('returns German and English text and hides the exception', async () => {
    const app = buildApp();
    apps.push(app);
    app.get('/__test/boom', async () => {
      throw new Error('secret stack detail');
    });
    await app.ready();
    const response = await request(app.server).get('/__test/boom');
    expect(response.status).toBe(500);
    expect(response.body.error).toBe('internal_error');
    expect(response.body.message.de).toBe('Die Anfrage konnte nicht verarbeitet werden.');
    expect(response.body.message.en).toBe('The request could not be processed.');
    expect(JSON.stringify(response.body)).not.toContain('secret stack detail');
  });

  it('translates an unknown address', async () => {
    const app = await start();
    const response = await request(app.server).get('/api/missing');
    expect(response.status).toBe(404);
    expect(response.body.message.de).toContain('nicht');
    expect(response.body.message.en).toContain('does not exist');
  });

  it('keeps a long request header and rejects an oversized header', async () => {
    const app = await start({ checkDatabase: async () => true });
    const accepted = await request(app.server).get('/api/health').set('x-long', 'a'.repeat(4000));
    expect(accepted.status).toBe(200);

    const rejected = await request(app.server).get('/api/health').set('x-long', 'b'.repeat(20000));
    expect(rejected.status).toBeGreaterThanOrEqual(400);
    expect(rejected.status).not.toBe(200);
  });

  it('hides the employee list unless the API secret is presented', async () => {
    const previous = process.env.MCP_SERVICE_TOKEN;
    process.env.MCP_SERVICE_TOKEN = 'test-token-not-a-secret-01';
    try {
      const app = await start();
      const hidden = await request(app.server).get('/api/v1/staff/assignable');
      expect(hidden.status).toBe(401);
      const calendar = await request(app.server).get(
        '/api/v1/staff/00000000-0000-0000-0000-000000000000/availability',
      );
      expect(calendar.status).toBe(401);
      const opened = await request(app.server)
        .get('/api/v1/staff/assignable')
        .set('authorization', 'Bearer test-token-not-a-secret-01');
      expect(opened.status).not.toBe(401);
    } finally {
      if (previous === undefined) delete process.env.MCP_SERVICE_TOKEN;
      else process.env.MCP_SERVICE_TOKEN = previous;
    }
  });
});

describe('readPort', () => {
  it('uses the fallback and rejects junk', () => {
    expect(readPort(undefined, 3000)).toBe(3000);
    expect(readPort('  ', 3000)).toBe(3000);
    expect(readPort('3001', 3000)).toBe(3001);
    expect(() => readPort('0', 3000)).toThrow('API_PORT');
    expect(() => readPort('abc', 3000)).toThrow('API_PORT');
  });
});
