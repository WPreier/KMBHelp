// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { peersFileSchema } from './peers.js';

describe('peers file', () => {
  it('accepts one bearer peer and one hmac peer', () => {
    const parsed = peersFileSchema.parse({
      peers: [
        {
          id: 'mcp',
          auth: 'bearer',
          secret: 'test-token-not-a-secret-01',
          ipAllowlist: '192.168.191.0/24',
          scopes: ['staff'],
        },
        {
          id: 'shop',
          auth: 'hmac',
          secret: 's'.repeat(32),
          webhookSecret: 'w'.repeat(32),
          webhookUrl: 'https://shop.example.invalid/hooks/tickets',
          ipAllowlist: '192.168.36.10',
          scopes: ['shop'],
        },
      ],
    });
    expect(parsed.peers).toHaveLength(2);
    expect(parsed.peers[1]?.webhookSecret).toHaveLength(32);
  });

  it('rejects a short shop secret and a duplicate id', () => {
    expect(() =>
      peersFileSchema.parse({
        peers: [
          {
            id: 'shop',
            auth: 'hmac',
            secret: 'too-short-secret',
            ipAllowlist: '127.0.0.1',
            scopes: ['shop'],
          },
        ],
      }),
    ).toThrow();
    expect(() =>
      peersFileSchema.parse({
        peers: [
          {
            id: 'mcp',
            auth: 'bearer',
            secret: 'test-token-not-a-secret-01',
            ipAllowlist: '127.0.0.1',
            scopes: ['staff'],
          },
          {
            id: 'mcp',
            auth: 'bearer',
            secret: 'test-token-not-a-secret-02',
            ipAllowlist: '127.0.0.1',
            scopes: ['staff'],
          },
        ],
      }),
    ).toThrow();
  });
});
