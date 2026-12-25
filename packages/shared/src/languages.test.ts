// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { catalogLabel, isLang, languageNames, languages, localizedText } from './languages.js';
import { resolveLang } from './preferences.js';

describe('languages', () => {
  it('lists the living EU languages with more than one million native speakers', () => {
    expect(languages).toEqual([
      'de',
      'en',
      'fr',
      'it',
      'es',
      'pl',
      'ro',
      'nl',
      'hu',
      'pt',
      'cs',
      'sv',
      'hr',
      'sk',
      'fi',
      'da',
      'lt',
      'sl',
      'lv',
      'et',
    ]);
    expect(languages).not.toContain('el');
    expect(languages).not.toContain('bg');
    expect(languages).not.toContain('ga');
    expect(languages).not.toContain('mt');
    for (const language of languages) {
      expect(languageNames[language].trim().length).toBeGreaterThan(0);
      expect(isLang(language)).toBe(true);
    }
  });

  it('falls back to English for unknown, Greek, and Bulgarian clients', () => {
    expect(resolveLang(undefined, 'el-GR')).toBe('en');
    expect(resolveLang(undefined, 'bg-BG')).toBe('en');
    expect(resolveLang(undefined, 'ja-JP')).toBe('en');
    expect(resolveLang('nope', 'zz')).toBe('en');
    expect(resolveLang(undefined, undefined)).toBe('en');
  });

  it('uses German catalog text only for German and English otherwise', () => {
    expect(catalogLabel('de', 'Lohn', 'Payroll')).toBe('Lohn');
    expect(catalogLabel('fr', 'Lohn', 'Payroll')).toBe('Payroll');
    expect(catalogLabel('pl', 'Lohn', 'Payroll')).toBe('Payroll');
  });

  it('reads the requested language and falls back to English', () => {
    const table = { de: 'Hallo', en: 'Hello', fr: 'Bonjour' };
    expect(localizedText('fr', table)).toBe('Bonjour');
    expect(localizedText('it', table)).toBe('Hello');
    expect(localizedText('de', { de: 'Hallo', en: 'Hello' })).toBe('Hallo');
    expect(localizedText('cs', { de: '', en: 'Hello' })).toBe('Hello');
  });
});
