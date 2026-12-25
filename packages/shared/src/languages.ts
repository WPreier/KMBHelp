// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

export const languages = [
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
] as const;

export type Lang = (typeof languages)[number];

export const languageNames: Record<Lang, string> = {
  de: 'Deutsch',
  en: 'English',
  fr: 'Français',
  it: 'Italiano',
  es: 'Español',
  pl: 'Polski',
  ro: 'Română',
  nl: 'Nederlands',
  hu: 'Magyar',
  pt: 'Português',
  cs: 'Čeština',
  sv: 'Svenska',
  hr: 'Hrvatski',
  sk: 'Slovenčina',
  fi: 'Suomi',
  da: 'Dansk',
  lt: 'Lietuvių',
  sl: 'Slovenščina',
  lv: 'Latviešu',
  et: 'Eesti',
};

export const languageLocales: Record<Lang, string> = {
  de: 'de-AT',
  en: 'en-GB',
  fr: 'fr-FR',
  it: 'it-IT',
  es: 'es-ES',
  pl: 'pl-PL',
  ro: 'ro-RO',
  nl: 'nl-NL',
  hu: 'hu-HU',
  pt: 'pt-PT',
  cs: 'cs-CZ',
  sv: 'sv-SE',
  hr: 'hr-HR',
  sk: 'sk-SK',
  fi: 'fi-FI',
  da: 'da-DK',
  lt: 'lt-LT',
  sl: 'sl-SI',
  lv: 'lv-LV',
  et: 'et-EE',
};

export function isLang(value: string | undefined): value is Lang {
  return languages.some((language) => language === value);
}

export function catalogLabel(lang: Lang, german: string, english: string): string {
  return lang === 'de' ? german : english;
}

export function localizedText(
  lang: Lang,
  table: { readonly en: string; readonly de?: string } & {
    readonly [key: string]: string | undefined;
  },
): string {
  const exact = table[lang]?.trim();
  if (exact) return exact;
  const english = table.en?.trim();
  if (english) return english;
  return table.de?.trim() || '';
}
