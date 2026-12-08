// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://postgres:replace-me@127.0.0.1:5432/kmbhelp',
  },
});
