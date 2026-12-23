// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { parseProxyPreface, trustedProxyPeer } from './proxy-protocol.js';

describe('proxy protocol preface', () => {
  it('reads a PROXY v1 address and leaves ordinary HTTP alone', () => {
    const v1 = Buffer.from(
      'PROXY TCP4 192.168.36.20 192.168.36.55 51234 3000\r\nGET / HTTP/1.1\r\n',
    );
    expect(parseProxyPreface(v1)).toEqual({
      kind: 'proxy',
      clientAddress: '192.168.36.20',
      consumed: 51,
    });
    expect(parseProxyPreface(Buffer.from('GET /api/health HTTP/1.1\r\n'))).toEqual({
      kind: 'none',
    });
    expect(parseProxyPreface(Buffer.from('PRO'))).toEqual({ kind: 'need-more' });
  });

  it('reads a PROXY v2 IPv4 address', () => {
    const header = Buffer.from([
      0x0d, 0x0a, 0x0d, 0x0a, 0x00, 0x0d, 0x0a, 0x51, 0x55, 0x49, 0x54, 0x0a, 0x21, 0x11, 0x00,
      0x0c, 192, 168, 36, 20, 192, 168, 36, 55, 0xc8, 0x22, 0x0b, 0xb8,
    ]);
    expect(parseProxyPreface(header)).toEqual({
      kind: 'proxy',
      clientAddress: '192.168.36.20',
      consumed: 28,
    });
  });

  it('trusts only the local proxy peer', () => {
    expect(trustedProxyPeer('192.168.36.55', '192.168.36.55')).toBe(true);
    expect(trustedProxyPeer('127.0.0.1', '192.168.36.55')).toBe(true);
    expect(trustedProxyPeer('::ffff:192.168.36.55', '192.168.36.55')).toBe(true);
    expect(trustedProxyPeer('192.168.36.20', '192.168.36.55')).toBe(false);
  });
});
