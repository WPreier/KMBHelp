// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { peersFileSchema, type PeersFile, type ServicePeer } from '@kmbhelp/shared';
import { peersFilePath } from './peers.js';

export type ConvertResult =
  { kind: 'kept'; path: string; ids: string[] } | { kind: 'wrote'; path: string; ids: string[] };

function officeAllowlist(env: NodeJS.ProcessEnv): string {
  const configured = env.MCP_IP_ALLOWLIST?.trim() || env.ADMIN_IP_ALLOWLIST?.trim() || '';
  const base = configured !== '' ? configured : '192.168.36.0/24,192.168.191.0/24';
  if (env.NODE_ENV === 'production') return base;
  const rules = base
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  if (!rules.includes('127.0.0.0/8')) rules.push('127.0.0.0/8');
  if (!rules.includes('::1')) rules.push('::1');
  return rules.join(',');
}

export function peersFromLegacyEnv(env: NodeJS.ProcessEnv): PeersFile {
  const peers: ServicePeer[] = [];
  const mcp = env.MCP_SERVICE_TOKEN?.trim() ?? '';
  if (mcp.length >= 16) {
    peers.push({
      id: 'mcp',
      auth: 'bearer',
      secret: mcp,
      webhookSecret: '',
      webhookUrl: '',
      ipAllowlist: officeAllowlist(env),
      scopes: ['staff'],
    });
  }
  const shopSecret = env.PARTNER_SHOP_SECRET?.trim() ?? '';
  if (shopSecret.length >= 32) {
    peers.push({
      id: 'shop',
      auth: 'hmac',
      secret: shopSecret,
      webhookSecret: env.PARTNER_SHOP_WEBHOOK_SECRET?.trim() ?? '',
      webhookUrl: env.PARTNER_SHOP_WEBHOOK_URL?.trim() ?? '',
      ipAllowlist: env.PARTNER_SHOP_IP_ALLOWLIST?.trim() ?? '',
      scopes: ['shop'],
    });
  }
  return peersFileSchema.parse({ peers });
}

export function convertPeers(env: NodeJS.ProcessEnv = process.env): ConvertResult {
  const target = peersFilePath(env);
  if (existsSync(target)) {
    const current = peersFileSchema.parse(JSON.parse(readFileSync(target, 'utf8')) as unknown);
    return { kind: 'kept', path: target, ids: current.peers.map((peer) => peer.id) };
  }
  const file = peersFromLegacyEnv(env);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(file, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  try {
    chmodSync(target, 0o600);
  } catch {
    // Windows ignores POSIX modes.
  }
  return { kind: 'wrote', path: target, ids: file.peers.map((peer) => peer.id) };
}
