// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

/** One pre-check move rule: regex against mail headers/body, then inbox child folder. */
export type MailcheckRule = {
  pattern: RegExp;
  folder: string;
  source: string;
};

/** Default MAILCHECK_REGELN lines: `"regex";"folder"`, one per line. */
export const defaultMailcheckRulesText = [
  '"From:.*@eu.action1.com";"Action1"',
  '"From:.*dmarc";"Dmarc"',
  '"From:.*fdnas";"fdnas"',
  '"From:.*info";"Info"',
  '"From:.*proxmox";"Proxmox"',
  '"Subject:.*vzdump";"Proxmox"',
  '"From: pmcs@kmbcloud.at";"Proxmox"',
  '"From:.*ui.com";"Ubiquiti"',
].join('\n');

export type MailcheckRulesParse =
  | { ok: true; rules: MailcheckRule[]; warnings: string[] }
  | { ok: false; errorDe: string; errorEn: string; warnings: string[] };

/**
 * Parses MAILCHECK_REGELN. Each non-empty line is `"regex";"folder"` or `regex;folder`.
 * Empty input uses the delivered default list.
 */
export function parseMailcheckRules(value: string | undefined): MailcheckRulesParse {
  const raw = (value ?? '').trim() === '' ? defaultMailcheckRulesText : (value ?? '');
  const rules: MailcheckRule[] = [];
  const warnings: string[] = [];
  const lines = raw.split(/\r?\n/u);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]?.trim() ?? '';
    if (line === '' || line.startsWith('#')) continue;
    const parsed = parseRuleLine(line);
    if (!parsed.ok) {
      return {
        ok: false,
        errorDe: `Zeile ${index + 1}: ${parsed.errorDe}`,
        errorEn: `Line ${index + 1}: ${parsed.errorEn}`,
        warnings,
      };
    }
    try {
      rules.push({
        pattern: new RegExp(parsed.pattern, 'iu'),
        folder: parsed.folder,
        source: line,
      });
    } catch {
      return {
        ok: false,
        errorDe: `Zeile ${index + 1}: der Regular Expression ist ungültig.`,
        errorEn: `Line ${index + 1}: the regular expression is invalid.`,
        warnings,
      };
    }
  }
  if (rules.length === 0) {
    return {
      ok: false,
      errorDe: 'Mindestens eine Regel „Regular Expression;Zielordner“ ist nötig.',
      errorEn: 'At least one rule “regular expression;folder” is required.',
      warnings,
    };
  }
  return { ok: true, rules, warnings };
}

export function resolveMailcheckRulesText(value: string | undefined): string {
  return (value ?? '').trim() === '' ? defaultMailcheckRulesText : (value ?? '').trim();
}

function parseRuleLine(
  line: string,
): { ok: true; pattern: string; folder: string } | { ok: false; errorDe: string; errorEn: string } {
  const quoted = /^"((?:\\.|[^"\\])*)"\s*;\s*"((?:\\.|[^"\\])*)"\s*$/u.exec(line);
  if (quoted) {
    const pattern = unquote(quoted[1] ?? '');
    const folder = unquote(quoted[2] ?? '').trim();
    if (pattern === '' || folder === '') {
      return {
        ok: false,
        errorDe: 'Regular Expression und Zielordner dürfen nicht leer sein.',
        errorEn: 'Regular expression and folder must not be empty.',
      };
    }
    return { ok: true, pattern, folder };
  }
  const semi = line.indexOf(';');
  if (semi <= 0 || semi >= line.length - 1) {
    return {
      ok: false,
      errorDe: 'Erwartet wird „Regular Expression;Zielordner“.',
      errorEn: 'Expected “regular expression;folder”.',
    };
  }
  const pattern = line.slice(0, semi).trim().replace(/^"|"$/gu, '');
  const folder = line
    .slice(semi + 1)
    .trim()
    .replace(/^"|"$/gu, '');
  if (pattern === '' || folder === '') {
    return {
      ok: false,
      errorDe: 'Regular Expression und Zielordner dürfen nicht leer sein.',
      errorEn: 'Regular expression and folder must not be empty.',
    };
  }
  return { ok: true, pattern, folder };
}

function unquote(value: string): string {
  return value.replace(/\\([\\"])/gu, '$1');
}

/** Header/body text used to match MAILCHECK_REGELN before the model runs. */
export function mailcheckRuleHaystack(mail: {
  fromEmail: string;
  fromName: string;
  subject: string;
  body: string;
  to?: string;
  cc?: string;
}): string {
  const from =
    mail.fromName.trim() !== ''
      ? `From: ${mail.fromName} <${mail.fromEmail}>`
      : `From: ${mail.fromEmail}`;
  return [
    from,
    `From: ${mail.fromEmail}`,
    mail.to ? `To: ${mail.to}` : '',
    mail.cc ? `Cc: ${mail.cc}` : '',
    `Subject: ${mail.subject}`,
    '',
    mail.body,
  ]
    .filter((line, index, all) => line !== '' || index === all.length - 2)
    .join('\n');
}

export function firstMatchingMailcheckRule(
  haystack: string,
  rules: readonly MailcheckRule[],
): MailcheckRule | null {
  for (const rule of rules) {
    if (rule.pattern.test(haystack)) return rule;
  }
  return null;
}
