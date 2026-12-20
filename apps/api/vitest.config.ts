// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalTeardown: './vitest.teardown.ts',
    // Integration files share one PostgreSQL database and cleanup toggles append-only triggers.
    fileParallelism: false,
  },
});
