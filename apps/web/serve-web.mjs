// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

export function resolveWebFile(root, urlPath) {
  const decoded = decodeURIComponent((urlPath.split('?')[0] || '/').split('#')[0] || '/');
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/u, '');
  const candidate = resolve(root, normalize(relative));
  const base = resolve(root);
  if (candidate !== base && !candidate.startsWith(base + sep)) return null;
  if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  if (extname(candidate) !== '') return null;
  const index = join(base, 'index.html');
  return existsSync(index) ? index : null;
}

export function createWebServer(root) {
  const base = resolve(root);
  return createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { allow: 'GET, HEAD' });
      response.end();
      return;
    }
    const file = resolveWebFile(base, request.url || '/');
    if (!file) {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }
    const type = types[extname(file)] || 'application/octet-stream';
    response.writeHead(200, { 'content-type': type });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    createReadStream(file).pipe(response);
  });
}

const entry = process.argv[1] ? resolve(process.argv[1]) : '';
if (entry === fileURLToPath(import.meta.url)) {
  const root = resolve(
    process.env.WEB_ROOT || join(fileURLToPath(new URL('.', import.meta.url)), 'dist'),
  );
  const host = process.env.WEB_HOST || '127.0.0.1';
  const port = Number(process.env.WEB_PORT || '8004');
  if (!existsSync(join(root, 'index.html'))) {
    console.error(`Web root is missing index.html: ${root}`);
    process.exit(1);
  }
  createWebServer(root).listen(port, host, () => {
    console.log(`kmbhelp-web http://${host}:${port}`);
  });
}
