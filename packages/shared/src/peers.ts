// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { z } from 'zod';

export const peerIdSchema = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9-]{0,39}$/u);

export const peerScopeSchema = z.enum(['staff', 'shop']);
export const peerAuthSchema = z.enum(['bearer', 'hmac']);

export const servicePeerSchema = z
  .object({
    id: peerIdSchema,
    auth: peerAuthSchema,
    secret: z.string().min(16).max(200),
    webhookSecret: z.string().max(200).optional().default(''),
    webhookUrl: z.string().max(500).optional().default(''),
    ipAllowlist: z.string().max(500),
    scopes: z.array(peerScopeSchema).min(1).max(4),
  })
  .strict()
  .superRefine((peer, ctx) => {
    if (peer.auth === 'hmac' && peer.secret.length < 32) {
      ctx.addIssue({
        code: 'custom',
        message: 'hmac secret must contain at least 32 characters',
        path: ['secret'],
      });
    }
    if (peer.auth === 'bearer' && !peer.scopes.includes('staff')) {
      ctx.addIssue({
        code: 'custom',
        message: 'bearer peer needs the staff scope',
        path: ['scopes'],
      });
    }
    if (peer.auth === 'hmac' && !peer.scopes.includes('shop')) {
      ctx.addIssue({
        code: 'custom',
        message: 'hmac peer needs the shop scope',
        path: ['scopes'],
      });
    }
  });

export const peersFileSchema = z
  .object({
    peers: z.array(servicePeerSchema).max(20),
  })
  .strict()
  .superRefine((file, ctx) => {
    const ids = new Set<string>();
    for (const [index, peer] of file.peers.entries()) {
      if (ids.has(peer.id)) {
        ctx.addIssue({
          code: 'custom',
          message: 'peer id must be unique',
          path: ['peers', index, 'id'],
        });
      }
      ids.add(peer.id);
    }
  });

export type ServicePeer = z.infer<typeof servicePeerSchema>;
export type PeersFile = z.infer<typeof peersFileSchema>;
