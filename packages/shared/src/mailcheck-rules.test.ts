// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  defaultMailcheckRulesText,
  firstMatchingMailcheckRule,
  mailcheckRuleHaystack,
  parseMailcheckRules,
} from './mailcheck-rules.js';

describe('mailcheck rules', () => {
  it('parses the delivered default list', () => {
    const parsed = parseMailcheckRules('');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.rules.length).toBe(defaultMailcheckRulesText.split('\n').length);
    expect(parsed.rules.some((rule) => rule.folder === 'Dmarc')).toBe(true);
  });

  it('matches From and Subject lines case-insensitively', () => {
    const parsed = parseMailcheckRules(defaultMailcheckRulesText);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const haystack = mailcheckRuleHaystack({
      fromEmail: 'alerts@eu.action1.com',
      fromName: 'Action1',
      subject: 'Patch',
      body: 'hi',
    });
    expect(firstMatchingMailcheckRule(haystack, parsed.rules)?.folder).toBe('Action1');
    const dump = mailcheckRuleHaystack({
      fromEmail: 'root@host',
      fromName: '',
      subject: 'vzdump backup done',
      body: '',
    });
    expect(firstMatchingMailcheckRule(dump, parsed.rules)?.folder).toBe('Proxmox');
  });

  it('rejects a broken line', () => {
    const parsed = parseMailcheckRules('"From:.*x";');
    expect(parsed.ok).toBe(false);
  });
});
