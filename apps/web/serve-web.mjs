// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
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

const v2Signature = Buffer.from([
  0x0d, 0x0a, 0x0d, 0x0a, 0x00, 0x0d, 0x0a, 0x51, 0x55, 0x49, 0x54, 0x0a,
]);
const maxPrefaceBytes = 512;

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

export function parseProxyPreface(buffer) {
  if (buffer.length === 0) return { kind: 'need-more' };
  if (startsWith(buffer, v2Signature) || couldBeV2(buffer)) {
    return parseV2(buffer);
  }
  if (startsWithAscii(buffer, 'PROXY ') || couldBeV1(buffer)) {
    return parseV1(buffer);
  }
  return { kind: 'none' };
}

export function createWebServer(root) {
  const base = resolve(root);
  const httpServer = createHttpServer((request, response) => {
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
  const server = createNetServer((socket) => {
    acceptProxyPreface(socket, () => {
      httpServer.emit('connection', socket);
    });
  });
  const closeNet = server.close.bind(server);
  server.close = (callback) => {
    httpServer.close();
    return closeNet(callback);
  };
  return server;
}

function acceptProxyPreface(socket, ready) {
  socket.pause();
  let buffer = Buffer.alloc(0);
  const finish = (preface) => {
    socket.removeListener('readable', onReadable);
    socket.removeListener('error', onError);
    socket.removeListener('end', onEnd);
    if (preface.kind === 'invalid' || preface.kind === 'need-more') {
      socket.destroy();
      return;
    }
    if (preface.kind === 'proxy' || preface.kind === 'local') {
      if (preface.consumed < buffer.length) socket.unshift(buffer.subarray(preface.consumed));
    } else if (buffer.length > 0) {
      socket.unshift(buffer);
    }
    ready();
    socket.resume();
  };
  const onReadable = () => {
    const chunk = socket.read();
    if (chunk && chunk.length > 0) buffer = Buffer.concat([buffer, chunk]);
    if (buffer.length > maxPrefaceBytes) {
      finish({ kind: 'invalid' });
      return;
    }
    const preface = parseProxyPreface(buffer);
    if (preface.kind === 'need-more') return;
    finish(preface);
  };
  const onError = () => {
    socket.removeListener('readable', onReadable);
  };
  const onEnd = () => {
    finish(parseProxyPreface(buffer));
  };
  socket.on('readable', onReadable);
  socket.on('error', onError);
  socket.on('end', onEnd);
}

function parseV1(buffer) {
  const text = buffer.toString('latin1');
  const end = text.indexOf('\r\n');
  if (end === -1) {
    return buffer.length >= 107 ? { kind: 'invalid' } : { kind: 'need-more' };
  }
  const line = text.slice(0, end);
  const parts = line.split(' ');
  if (parts[0] !== 'PROXY') return { kind: 'invalid' };
  if (parts[1] === 'UNKNOWN') return { kind: 'local', consumed: end + 2 };
  if ((parts[1] !== 'TCP4' && parts[1] !== 'TCP6') || parts.length !== 6) {
    return { kind: 'invalid' };
  }
  return { kind: 'proxy', consumed: end + 2 };
}

function parseV2(buffer) {
  if (buffer.length < 16) return { kind: 'need-more' };
  if (!buffer.subarray(0, 12).equals(v2Signature)) return { kind: 'invalid' };
  const versionCommand = buffer[12] ?? 0;
  const length = buffer.readUInt16BE(14);
  if (versionCommand >> 4 !== 2) return { kind: 'invalid' };
  if (buffer.length < 16 + length) return { kind: 'need-more' };
  const command = versionCommand & 0x0f;
  if (command === 0) return { kind: 'local', consumed: 16 + length };
  if (command !== 1) return { kind: 'invalid' };
  return { kind: 'proxy', consumed: 16 + length };
}

function couldBeV2(buffer) {
  const limit = Math.min(buffer.length, v2Signature.length);
  return buffer.subarray(0, limit).equals(v2Signature.subarray(0, limit)) && buffer.length < 16;
}

function couldBeV1(buffer) {
  const prefix = 'PROXY ';
  const limit = Math.min(buffer.length, prefix.length);
  return buffer.subarray(0, limit).toString('latin1') === prefix.slice(0, limit);
}

function startsWith(buffer, signature) {
  return (
    buffer.length >= signature.length && buffer.subarray(0, signature.length).equals(signature)
  );
}

function startsWithAscii(buffer, prefix) {
  return (
    buffer.length >= prefix.length &&
    buffer.subarray(0, prefix.length).toString('latin1') === prefix
  );
}

const entry = process.argv[1] ? resolve(process.argv[1]) : '';
if (entry === fileURLToPath(import.meta.url)) {
  const root = resolve(
    process.env.WEB_ROOT || join(fileURLToPath(new URL('.', import.meta.url)), 'dist'),
  );
  const host = process.env.WEB_HOST || '127.0.0.1';
  const port = Number(process.env.WEB_PORT || '8005');
  if (!existsSync(join(root, 'index.html'))) {
    console.error(`Web root is missing index.html: ${root}`);
    process.exit(1);
  }
  createWebServer(root).listen(port, host, () => {
    console.log(`kmbhelp-web http://${host}:${port}`);
  });
}
