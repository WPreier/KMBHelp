// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { createHash, createHmac, randomBytes } from 'node:crypto';
import { z } from 'zod';

/** Client for ppc-sealservice API v1 (seals.ppc.at). Only SHA-256 hashes leave the host. */

export const defaultPpcsealUrl = 'https://seals.ppc.at';
export const localPpcsealUrl = 'http://127.0.0.1:8092';

export type PpcsealConfig = {
  baseUrl: string;
  clientId: string;
  secretHex: string;
};

export function ppcsealConfigFromEnv(env: NodeJS.ProcessEnv = process.env): PpcsealConfig {
  return {
    baseUrl: (env.PPCSEAL_URL?.trim() || defaultPpcsealUrl).replace(/\/$/u, ''),
    clientId: env.PPCSEAL_CLIENT?.trim() ?? '',
    secretHex: env.PPCSEAL_SECRET?.trim() ?? '',
  };
}

export function ppcsealConfigured(config: PpcsealConfig): boolean {
  return config.clientId.length >= 8 && /^[0-9a-fA-F]{64}$/u.test(config.secretHex);
}

export function sha256Hex(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

export function sha256FileHex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function nonce(): string {
  return randomBytes(16)
    .toString('base64url')
    .replace(/[^A-Za-z0-9_-]/gu, '')
    .slice(0, 32);
}

/** Canonical HMAC text for seals.ppc.at (same SD-01 shape as docs/api.md). */
export function sealSignature(
  secretHex: string,
  parts: { method: string; path: string; time: string; nonce: string; body: string },
): string {
  const bodyHash = sha256Hex(parts.body);
  const canonical = [
    parts.method.toUpperCase(),
    parts.path,
    parts.time,
    parts.nonce,
    bodyHash,
  ].join('\n');
  const key = Buffer.from(secretHex, 'hex');
  return createHmac('sha256', key).update(canonical, 'utf8').digest('hex');
}

export function signedSealHeaders(
  config: PpcsealConfig,
  parts: { method: string; path: string; body: string; now?: Date },
): Record<string, string> {
  const time = String(Math.floor((parts.now ?? new Date()).getTime() / 1000));
  const n = nonce();
  return {
    'PPC-Client': config.clientId,
    'PPC-Zeit': time,
    'PPC-Nonce': n,
    'PPC-Signatur': sealSignature(config.secretHex, {
      method: parts.method,
      path: parts.path,
      time,
      nonce: n,
      body: parts.body,
    }),
  };
}

const submitResponseSchema = z.object({
  angenommen: z.array(
    z.object({
      hash: z.string(),
      log: z.string(),
      index: z.number().int().nonnegative(),
    }),
  ),
  naechster_checkpoint: z.string().optional(),
});

const nachweisSchema = z.object({
  format: z.string(),
  log: z.string(),
  hash: z.string(),
  mandant: z.string(),
  index: z.number().int().nonnegative(),
  groesse: z.number().int().positive(),
  blatt: z.string(),
  einschluss: z.array(z.string()),
  checkpoint: z.string(),
  siegel: z.unknown().nullable().optional(),
  zeitstempel: z.unknown().nullable().optional(),
  anker: z.unknown().nullable().optional(),
});

export type SealSubmitResult = z.infer<typeof submitResponseSchema>;
export type SealNachweis = z.infer<typeof nachweisSchema>;

export class PpcsealError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: string,
  ) {
    super(message);
    this.name = 'PpcsealError';
  }
}

async function sealFetch(
  config: PpcsealConfig,
  method: 'GET' | 'POST',
  path: string,
  body: string,
): Promise<{ status: number; text: string }> {
  if (!ppcsealConfigured(config)) {
    throw new PpcsealError('PPCSEAL_CLIENT / PPCSEAL_SECRET not configured', 503, '');
  }
  const headers = signedSealHeaders(config, { method, path, body });
  const response = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers: {
      ...headers,
      ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
    },
    body: method === 'POST' ? body : undefined,
  });
  const text = await response.text();
  return { status: response.status, text };
}

/** Submit one to 1000 SHA-256 hex hashes. Optional bezug max 64 chars. */
export async function submitHashes(
  config: PpcsealConfig,
  hashes: string[],
  bezug?: string,
): Promise<SealSubmitResult> {
  const normalized = hashes.map((h) => h.toLowerCase());
  const payload: { hashes: string[]; bezug?: string } = { hashes: normalized };
  if (bezug && bezug.trim() !== '') {
    payload.bezug = bezug.trim().slice(0, 64);
  }
  const body = JSON.stringify(payload);
  const { status, text } = await sealFetch(config, 'POST', '/v1/hashes', body);
  if (status !== 202) {
    throw new PpcsealError(`submitHashes failed: HTTP ${status}`, status, text);
  }
  return submitResponseSchema.parse(JSON.parse(text) as unknown);
}

/** Fetch inclusion proof once a checkpoint contains the hash. */
export async function fetchNachweis(config: PpcsealConfig, hash: string): Promise<SealNachweis> {
  const path = `/v1/nachweis/${hash.toLowerCase()}`;
  const { status, text } = await sealFetch(config, 'GET', path, '');
  if (status !== 200) {
    throw new PpcsealError(`fetchNachweis failed: HTTP ${status}`, status, text);
  }
  return nachweisSchema.parse(JSON.parse(text) as unknown);
}

export async function checkGesund(
  config: Pick<PpcsealConfig, 'baseUrl'>,
): Promise<{ status: string; version?: string }> {
  const response = await fetch(`${config.baseUrl}/v1/gesund`);
  const text = await response.text();
  if (!response.ok) {
    throw new PpcsealError(`gesund failed: HTTP ${response.status}`, response.status, text);
  }
  return JSON.parse(text) as { status: string; version?: string };
}
