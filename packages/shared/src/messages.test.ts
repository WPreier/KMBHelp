// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { languages } from './languages.js';
import { copyFor, messages, publicErrors } from './messages.js';

describe('messages', () => {
  it('keeps the same keys in every supported language', () => {
    const expected = Object.keys(messages.de).sort();
    for (const language of languages) {
      expect(Object.keys(messages[language]).sort()).toEqual(expected);
    }
  });

  it('fills every visible string and falls back to English', () => {
    for (const language of languages) {
      const copy = copyFor(language);
      for (const value of Object.values(copy)) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
      expect(copy.signIn.trim().length).toBeGreaterThan(0);
    }
    expect(copyFor('en').signIn).toBe('Sign in');
    for (const value of Object.values(publicErrors)) {
      expect(value.de).not.toEqual(value.en);
      for (const language of languages) {
        expect(value[language].trim().length).toBeGreaterThan(0);
      }
    }
  });
});
