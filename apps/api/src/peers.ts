// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { peersFileSchema, type ServicePeer } from '@kmbhelp/shared';
import { logError } from './file-log.js';

export function peersFilePath(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.PEERS_FILE?.trim() ?? '';
  if (configured !== '') return configured;
  if (env.NODE_ENV === 'production' || existsSync('/etc/kmbhelp')) {
    return '/etc/kmbhelp/peers.json';
  }
  const local = env.LOCALAPPDATA?.trim() || join(homedir(), 'AppData', 'Local');
  return join(local, 'kmbhelp', 'peers.json');
}

export type LoadedPeers = {
  path: string;
  peers: ServicePeer[];
};

let cache: { path: string; mtimeMs: number; loaded: LoadedPeers | null } | null = null;

export function loadServicePeers(env: NodeJS.ProcessEnv = process.env): LoadedPeers | null {
  if (env.NODE_ENV === 'test' && (env.PEERS_FILE?.trim() ?? '') === '') return null;
  const path = peersFilePath(env);
  let mtimeMs: number;
  try {
    mtimeMs = statSync(path).mtimeMs;
  } catch {
    cache = { path, mtimeMs: 0, loaded: null };
    return null;
  }
  if (cache && cache.path === path && cache.mtimeMs === mtimeMs) return cache.loaded;
  try {
    const parsed = peersFileSchema.parse(JSON.parse(readFileSync(path, 'utf8')) as unknown);
    const loaded = { path, peers: parsed.peers };
    cache = { path, mtimeMs, loaded };
    return loaded;
  } catch {
    logError(`peers file unreadable: ${path}`);
    cache = { path, mtimeMs, loaded: { path, peers: [] } };
    return cache.loaded;
  }
}

export function resetPeersCache(): void {
  cache = null;
}

export function shopPeerConfig(env: NodeJS.ProcessEnv = process.env): {
  secret: string;
  webhookSecret: string;
  webhookUrl: string;
  ipAllowlist: string;
} | null {
  const loaded = loadServicePeers(env);
  if (!loaded) return null;
  const peer = loaded.peers.find((entry) => entry.id === 'shop' && entry.scopes.includes('shop'));
  if (!peer || peer.auth !== 'hmac') {
    return { secret: '', webhookSecret: '', webhookUrl: '', ipAllowlist: '' };
  }
  return {
    secret: peer.secret,
    webhookSecret: peer.webhookSecret,
    webhookUrl: peer.webhookUrl,
    ipAllowlist: peer.ipAllowlist,
  };
}
