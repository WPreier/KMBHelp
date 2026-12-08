// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { mobileShell } from './index.js';

describe('mobile shell', () => {
  it('names the app and the production origin', () => {
    expect(mobileShell.name).toBe('KMBHelp');
    expect(mobileShell.origin).toBe('https://helpdesk.kmbcloud.at');
  });
});
