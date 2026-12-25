// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createWebServer, parseProxyPreface, resolveWebFile } from '../serve-web.mjs';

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

  it('reads PROXY v1 and v2 before the HTTP request', async () => {
    const v1 = Buffer.from('PROXY TCP4 192.168.36.20 127.0.0.1 51234 8005\r\nGET / HTTP/1.1\r\n');
    expect(parseProxyPreface(v1)).toEqual({
      kind: 'proxy',
      consumed: 'PROXY TCP4 192.168.36.20 127.0.0.1 51234 8005\r\n'.length,
    });
    const signature = Buffer.from([
      0x0d, 0x0a, 0x0d, 0x0a, 0x00, 0x0d, 0x0a, 0x51, 0x55, 0x49, 0x54, 0x0a,
    ]);
    const v2 = Buffer.concat([
      signature,
      Buffer.from([0x21, 0x11, 0x00, 0x0c]),
      Buffer.from([192, 168, 36, 20, 127, 0, 0, 1, 0xc0, 0x00, 0x1f, 0x45]),
      Buffer.from('GET / HTTP/1.1\r\n'),
    ]);
    expect(parseProxyPreface(v2)).toEqual({ kind: 'proxy', consumed: 28 });
    expect(parseProxyPreface(Buffer.from('GET / HTTP/1.1\r\n'))).toEqual({ kind: 'none' });

    const root = mkdtempSync(join(tmpdir(), 'kmbhelp-web-'));
    writeFileSync(join(root, 'index.html'), '<!doctype html><title>KMBHelp</title>');
    const server = createWebServer(root);
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('listen');

    const v1Page = await sendRaw(
      address.port,
      Buffer.concat([
        Buffer.from('PROXY TCP4 192.168.36.20 127.0.0.1 51234 8005\r\n'),
        Buffer.from(
          'GET /anmelden HTTP/1.1\r\nHost: helpdesk.kmbcloud.at\r\nConnection: close\r\n\r\n',
        ),
      ]),
    );
    expect(v1Page).toContain('HTTP/1.1 200');
    expect(v1Page).toContain('KMBHelp');

    const v2Page = await sendRaw(
      address.port,
      Buffer.concat([
        v2.subarray(0, 28),
        Buffer.from(
          'GET /anmelden HTTP/1.1\r\nHost: helpdesk.kmbcloud.at\r\nConnection: close\r\n\r\n',
        ),
      ]),
    );
    expect(v2Page).toContain('HTTP/1.1 200');
    expect(v2Page).toContain('KMBHelp');
  });

  it('keeps PROXY and HTTP when the first packet is larger than the preface cap', async () => {
    const root = mkdtempSync(join(tmpdir(), 'kmbhelp-web-'));
    writeFileSync(join(root, 'index.html'), '<!doctype html><title>KMBHelp</title>');
    const server = createWebServer(root);
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('listen');

    const signature = Buffer.from([
      0x0d, 0x0a, 0x0d, 0x0a, 0x00, 0x0d, 0x0a, 0x51, 0x55, 0x49, 0x54, 0x0a,
    ]);
    const v2 = Buffer.concat([
      signature,
      Buffer.from([0x21, 0x11, 0x00, 0x0c]),
      Buffer.from([192, 168, 36, 20, 127, 0, 0, 1, 0xc0, 0x00, 0x1f, 0x45]),
    ]);
    const chromeRequest = Buffer.from(
      [
        'GET /anmelden HTTP/1.1',
        'Host: helpdesk.kmbcloud.at',
        'sec-ch-ua: "Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
        'sec-ch-ua-mobile: ?0',
        'sec-ch-ua-platform: "Linux"',
        'Upgrade-Insecure-Requests: 1',
        'User-Agent: Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Encoding: gzip, deflate, br, zstd',
        'Accept-Language: de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7',
        'Sec-Fetch-Site: none',
        'Sec-Fetch-Mode: navigate',
        'Sec-Fetch-User: ?1',
        'Sec-Fetch-Dest: document',
        'Connection: close',
        '',
        '',
      ].join('\r\n'),
    );
    expect(v2.length + chromeRequest.length).toBeGreaterThan(512);

    const proxied = await sendRaw(address.port, Buffer.concat([v2, chromeRequest]));
    expect(proxied).toContain('HTTP/1.1 200');
    expect(proxied).toContain('KMBHelp');

    const plain = await sendRaw(address.port, chromeRequest);
    expect(plain).toContain('HTTP/1.1 200');
    expect(plain).toContain('KMBHelp');
  });

  it('accepts a long browser header and rejects an oversized header', async () => {
    const root = mkdtempSync(join(tmpdir(), 'kmbhelp-web-'));
    writeFileSync(join(root, 'index.html'), '<!doctype html><title>KMBHelp</title>');
    const server = createWebServer(root);
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('listen');

    const signature = Buffer.from([
      0x0d, 0x0a, 0x0d, 0x0a, 0x00, 0x0d, 0x0a, 0x51, 0x55, 0x49, 0x54, 0x0a,
    ]);
    const v2 = Buffer.concat([
      signature,
      Buffer.from([0x21, 0x11, 0x00, 0x0c]),
      Buffer.from([192, 168, 36, 20, 127, 0, 0, 1, 0xc0, 0x00, 0x1f, 0x45]),
    ]);
    const longHeader = Buffer.from(
      `GET /anmelden HTTP/1.1\r\nHost: helpdesk.kmbcloud.at\r\nX-Long: ${'a'.repeat(4000)}\r\nConnection: close\r\n\r\n`,
    );
    const accepted = await sendRaw(address.port, Buffer.concat([v2, longHeader]));
    expect(accepted).toContain('HTTP/1.1 200');

    const oversized = Buffer.from(
      `GET /anmelden HTTP/1.1\r\nHost: helpdesk.kmbcloud.at\r\nX-Long: ${'b'.repeat(20000)}\r\nConnection: close\r\n\r\n`,
    );
    const rejected = await sendRaw(address.port, Buffer.concat([v2, oversized]));
    expect(rejected).toMatch(/HTTP\/1\.1 431|HTTP\/1\.1 400/);
    expect(rejected).not.toContain('KMBHelp');
  });

  it('rejects an incomplete PROXY preface that grows past the cap', async () => {
    const root = mkdtempSync(join(tmpdir(), 'kmbhelp-web-'));
    writeFileSync(join(root, 'index.html'), '<!doctype html><title>KMBHelp</title>');
    const server = createWebServer(root);
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('listen');

    const incomplete = Buffer.concat([
      Buffer.from([0x0d, 0x0a, 0x0d, 0x0a, 0x00, 0x0d, 0x0a, 0x51, 0x55, 0x49, 0x54, 0x0a]),
      Buffer.from([0x21, 0x11, 0xff, 0xff]),
      Buffer.alloc(600, 1),
    ]);
    const rejected = await sendRaw(address.port, incomplete);
    expect(rejected).not.toContain('KMBHelp');
  });
});

function sendRaw(port: number, payload: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: '127.0.0.1', port }, () => {
      socket.write(payload);
    });
    const chunks: Buffer[] = [];
    socket.on('data', (chunk) => {
      chunks.push(chunk);
    });
    socket.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    socket.on('error', reject);
  });
}
