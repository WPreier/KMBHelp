// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  ppcsealConfigured,
  sealSignature,
  sha256Hex,
  signedSealHeaders,
} from './client.js';

describe('ppcseal client', () => {
  const secret = 'a'.repeat(64);

  it('requires a 32-byte hex secret and a client id', () => {
    expect(ppcsealConfigured({ baseUrl: 'https://seals.ppc.at', clientId: '', secretHex: secret })).toBe(
      false,
    );
    expect(
      ppcsealConfigured({
        baseUrl: 'https://seals.ppc.at',
        clientId: '2dfbae92-0f83-418a-a604-6c8681ecc161',
        secretHex: 'ab',
      }),
    ).toBe(false);
    expect(
      ppcsealConfigured({
        baseUrl: 'https://seals.ppc.at',
        clientId: '2dfbae92-0f83-418a-a604-6c8681ecc161',
        secretHex: secret,
      }),
    ).toBe(true);
  });

  it('signs the five-line canonical string', () => {
    const body = '{"hashes":["9dbe3cfc5af797f3516eb7c92f37fe507b83c13017aa9ddb57b9afe25a75a3a6"]}';
    const sig = sealSignature(secret, {
      method: 'POST',
      path: '/v1/hashes',
      time: '1700000000',
      nonce: 'abc123def456ghi7',
      body,
    });
    expect(sig).toMatch(/^[0-9a-f]{64}$/u);
    expect(sig).toBe(
      sealSignature(secret, {
        method: 'post',
        path: '/v1/hashes',
        time: '1700000000',
        nonce: 'abc123def456ghi7',
        body,
      }),
    );
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('emits PPC seal headers', () => {
    const headers = signedSealHeaders(
      {
        baseUrl: 'http://127.0.0.1:8092',
        clientId: '2dfbae92-0f83-418a-a604-6c8681ecc161',
        secretHex: secret,
      },
      { method: 'GET', path: '/v1/nachweis/aa', body: '', now: new Date(1_700_000_000_000) },
    );
    expect(headers['PPC-Client']).toBe('2dfbae92-0f83-418a-a604-6c8681ecc161');
    expect(headers['PPC-Zeit']).toBe('1700000000');
    expect(headers['PPC-Nonce']?.length).toBeGreaterThanOrEqual(16);
    expect(headers['PPC-Signatur']).toMatch(/^[0-9a-f]{64}$/u);
  });
});
