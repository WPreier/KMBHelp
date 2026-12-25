// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { languages, languageNames, messages } from '@kmbhelp/shared';
import { App } from './App';

function json(body: unknown) {
  return { ok: true, status: 200, json: async () => body };
}

describe('language selection', () => {
  beforeEach(() => {
    document.cookie = 'kmbhelp_lang=; Path=/; Max-Age=0';
    document.cookie = 'kmbhelp_theme=; Path=/; Max-Age=0';
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({
        matches: false,
        media: '',
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }),
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/v1/auth/session')) {
          return json({
            signedIn: false,
            isLocalAdmin: false,
            displayName: null,
            internalAdmin: false,
            email: null,
            audience: null,
          });
        }
        return json({ articles: [], hits: [], categories: [], tickets: [] });
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('offers every supported language in the header list', () => {
    render(<App />);
    const select = screen.getByRole('combobox', { name: 'Language' });
    for (const language of languages) {
      expect(screen.getByRole('option', { name: languageNames[language] })).toBeTruthy();
    }
    expect(select.querySelectorAll('option')).toHaveLength(languages.length);
  });

  it('shows the sign-in heading in every supported language', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: messages.en.signIn })).toBeTruthy();
    for (const language of languages) {
      const select = document.querySelector('.language-select select');
      if (!(select instanceof HTMLSelectElement)) throw new Error('language select missing');
      fireEvent.change(select, { target: { value: language } });
      expect(await screen.findByRole('heading', { name: messages[language].signIn })).toBeTruthy();
      expect(document.documentElement.lang).toBe(language);
      expect(document.cookie).toContain(`kmbhelp_lang=${language}`);
    }
  });

  it('falls back to English when the browser language is not supported', async () => {
    Object.defineProperty(navigator, 'language', { configurable: true, value: 'el-GR' });
    Object.defineProperty(navigator, 'languages', {
      configurable: true,
      value: ['el-GR', 'bg-BG'],
    });
    render(<App />);
    expect(await screen.findByRole('heading', { name: messages.en.signIn })).toBeTruthy();
    expect((screen.getByRole('combobox', { name: 'Language' }) as HTMLSelectElement).value).toBe(
      'en',
    );
  });
});
