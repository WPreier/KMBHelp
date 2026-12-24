// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import type { Server } from 'node:net';

export function resolveWebFile(root: string, urlPath: string): string | null;
export function parseProxyPreface(
  buffer: Buffer,
):
  | { kind: 'need-more' }
  | { kind: 'none' }
  | { kind: 'local'; consumed: number }
  | { kind: 'proxy'; consumed: number }
  | { kind: 'invalid' };
export function createWebServer(root: string): Server;
