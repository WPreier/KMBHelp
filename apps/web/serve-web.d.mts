// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import type { Server } from 'node:http';

export function resolveWebFile(root: string, urlPath: string): string | null;
export function createWebServer(root: string): Server;
