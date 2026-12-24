// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import type { Socket } from 'node:net';
import { ipAllowed } from './network.js';

const v2Signature = Buffer.from([
  0x0d, 0x0a, 0x0d, 0x0a, 0x00, 0x0d, 0x0a, 0x51, 0x55, 0x49, 0x54, 0x0a,
]);
const maxPrefaceBytes = 512;

export type ProxyPreface =
  | { kind: 'need-more' }
  | { kind: 'none' }
  | { kind: 'local' }
  | { kind: 'proxy'; clientAddress: string; consumed: number }
  | { kind: 'invalid' };

type ProxySocket = Socket & { kmbhelpClientAddress?: string };

export function trustedProxyPeer(peer: string, apiHost: string): boolean {
  const normalized = peer.trim().replace(/^::ffff:/u, '');
  if (normalized === '::1' || ipAllowed(normalized, '127.0.0.0/8')) return true;
  return apiHost !== '' && normalized === apiHost.trim();
}

export function proxyClientAddress(socket: Socket | undefined): string | undefined {
  const value = (socket as ProxySocket | undefined)?.kmbhelpClientAddress?.trim();
  return value ? value.slice(0, 80) : undefined;
}

export function parseProxyPreface(buffer: Buffer): ProxyPreface {
  if (buffer.length === 0) return { kind: 'need-more' };
  if (startsWith(buffer, v2Signature) || couldBeV2(buffer)) {
    return parseV2(buffer);
  }
  if (startsWithAscii(buffer, 'PROXY ') || couldBeV1(buffer)) {
    return parseV1(buffer);
  }
  return { kind: 'none' };
}

export function attachProxyProtocol(socket: Socket, apiHost: string): void {
  const peer = socket.remoteAddress ?? '';
  if (!trustedProxyPeer(peer, apiHost)) return;
  socket.pause();
  let buffer = Buffer.alloc(0);
  const finish = (preface: ProxyPreface): void => {
    socket.removeListener('readable', onReadable);
    socket.removeListener('error', onError);
    socket.removeListener('end', onEnd);
    if (preface.kind === 'invalid') {
      socket.destroy();
      return;
    }
    if (preface.kind === 'proxy') {
      (socket as ProxySocket).kmbhelpClientAddress = preface.clientAddress;
      if (preface.consumed < buffer.length) socket.unshift(buffer.subarray(preface.consumed));
    } else if (buffer.length > 0) {
      socket.unshift(buffer);
    }
    socket.resume();
  };
  const onReadable = (): void => {
    const chunk = socket.read() as Buffer | null;
    if (chunk && chunk.length > 0) buffer = Buffer.concat([buffer, chunk]);
    if (buffer.length > maxPrefaceBytes) {
      finish({ kind: 'invalid' });
      return;
    }
    const preface = parseProxyPreface(buffer);
    if (preface.kind === 'need-more') return;
    finish(preface);
  };
  const onError = (): void => {
    socket.removeListener('readable', onReadable);
  };
  const onEnd = (): void => {
    finish(parseProxyPreface(buffer));
  };
  socket.on('readable', onReadable);
  socket.on('error', onError);
  socket.on('end', onEnd);
}

function parseV1(buffer: Buffer): ProxyPreface {
  const text = buffer.toString('latin1');
  const end = text.indexOf('\r\n');
  if (end === -1) {
    return buffer.length >= 107 ? { kind: 'invalid' } : { kind: 'need-more' };
  }
  const line = text.slice(0, end);
  const parts = line.split(' ');
  if (parts[0] !== 'PROXY') return { kind: 'invalid' };
  if (parts[1] === 'UNKNOWN') return { kind: 'local' };
  if ((parts[1] !== 'TCP4' && parts[1] !== 'TCP6') || parts.length !== 6) {
    return { kind: 'invalid' };
  }
  const clientAddress = parts[2] ?? '';
  if (!looksLikeAddress(clientAddress, parts[1])) return { kind: 'invalid' };
  return { kind: 'proxy', clientAddress, consumed: end + 2 };
}

function parseV2(buffer: Buffer): ProxyPreface {
  if (buffer.length < 16) return { kind: 'need-more' };
  if (!buffer.subarray(0, 12).equals(v2Signature)) return { kind: 'invalid' };
  const versionCommand = buffer[12] ?? 0;
  const family = buffer[13] ?? 0;
  const length = buffer.readUInt16BE(14);
  if (versionCommand >> 4 !== 2) return { kind: 'invalid' };
  if (buffer.length < 16 + length) return { kind: 'need-more' };
  const command = versionCommand & 0x0f;
  if (command === 0) return { kind: 'local' };
  if (command !== 1) return { kind: 'invalid' };
  if (family === 0x11) {
    if (length < 12) return { kind: 'invalid' };
    const clientAddress = `${buffer[16]}.${buffer[17]}.${buffer[18]}.${buffer[19]}`;
    return { kind: 'proxy', clientAddress, consumed: 16 + length };
  }
  if (family === 0x21) {
    if (length < 36) return { kind: 'invalid' };
    const parts: string[] = [];
    for (let index = 0; index < 16; index += 2) {
      parts.push(buffer.readUInt16BE(16 + index).toString(16));
    }
    return { kind: 'proxy', clientAddress: parts.join(':'), consumed: 16 + length };
  }
  return { kind: 'local' };
}

function couldBeV2(buffer: Buffer): boolean {
  const limit = Math.min(buffer.length, v2Signature.length);
  return buffer.subarray(0, limit).equals(v2Signature.subarray(0, limit)) && buffer.length < 16;
}

function couldBeV1(buffer: Buffer): boolean {
  const prefix = 'PROXY ';
  const limit = Math.min(buffer.length, prefix.length);
  return buffer.subarray(0, limit).toString('latin1') === prefix.slice(0, limit);
}

function startsWith(buffer: Buffer, signature: Buffer): boolean {
  return (
    buffer.length >= signature.length && buffer.subarray(0, signature.length).equals(signature)
  );
}

function startsWithAscii(buffer: Buffer, prefix: string): boolean {
  return (
    buffer.length >= prefix.length &&
    buffer.subarray(0, prefix.length).toString('latin1') === prefix
  );
}

function looksLikeAddress(value: string, family: string): boolean {
  if (family === 'TCP4') return /^(?:\d{1,3}\.){3}\d{1,3}$/u.test(value);
  return value.includes(':') && /^[0-9a-f:]+$/iu.test(value);
}
