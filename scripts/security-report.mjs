#!/usr/bin/env node
// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

/**
 * Builds a security report: crypto inventory, pnpm audit, pnpm outdated.
 * Usage: node scripts/security-report.mjs
 * Output: console summary + Markdown under a writable reports directory.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const stamp = new Date().toISOString().replace(/[:.]/gu, '-').replace('T', '_').slice(0, 19);

const cryptoInventory = [
  {
    area: 'Lokales Admin-Passwort',
    path: 'apps/api/src/passwords.ts',
    algorithm: 'Argon2id',
    status: 'aktuell',
    note: 'Behalten; Parameter nur nach Lasttest ändern.',
  },
  {
    area: 'TOTP',
    path: 'apps/api/src/totp.ts',
    algorithm: 'HMAC-SHA-1 (RFC 6238 Default)',
    status: 'Übergang',
    note: 'Authenticator-Kompatibilität. Migration zu SHA-256 geplant (docs/sicherheitsreport.md).',
  },
  {
    area: 'TOTP-Geheimnis at rest',
    path: 'apps/api/src/totp.ts',
    algorithm: 'AES-256-GCM + SHA-256(SESSION_SECRET)',
    status: 'gut',
    note: 'Später HKDF-SHA-256 für die Schlüsselableitung.',
  },
  {
    area: 'Passkeys WebAuthn',
    path: 'apps/api/src/phase3.ts',
    algorithm: 'Ed25519, ES256 (ECDSA), RS256 (RSA) via Authenticator',
    status: 'gemischt',
    note: 'Registrierung bevorzugt -8, -7, -257. RSA/ECDSA nur Übergang bis PQ/Ed25519.',
  },
  {
    area: 'Fingerabdrücke / Tokens',
    path: 'apps/api, packages/ai',
    algorithm: 'SHA-256',
    status: 'ok',
    note: 'Kein Passwort-Ersatz.',
  },
  {
    area: 'Shop-Partner API',
    path: 'apps/api partner shop',
    algorithm: 'HMAC-SHA-256',
    status: 'aktuell',
    note: 'Getrennte Secrets für Anfrage und Webhook; kein RSA.',
  },
  {
    area: 'LDAPS / HTTPS',
    path: 'Host OpenSSL + nginx/Apache',
    algorithm: 'TLS; Zertifikat oft noch RSA',
    status: 'Betrieb',
    note: 'TLS 1.2/1.3 und ECDSA/Ed25519-Zertifikate bevorzugen.',
  },
];

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 20 * 1024 * 1024,
  });
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

function reportsDir() {
  const candidates = [];
  if (process.platform === 'win32') {
    candidates.push(
      join(
        process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'),
        'kmbhelp',
        'security-reports',
      ),
    );
  }
  candidates.push('/var/lib/kmbhelp/security-reports');
  candidates.push(join(root, 'security-reports'));
  for (const dir of candidates) {
    try {
      mkdirSync(dir, { recursive: true });
      return dir;
    } catch {
      // try next
    }
  }
  return join(root, 'security-reports');
}

function summarizeAudit(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    const meta = parsed.metadata?.vulnerabilities ?? {};
    return {
      critical: meta.critical ?? 0,
      high: meta.high ?? 0,
      moderate: meta.moderate ?? 0,
      low: meta.low ?? 0,
      info: meta.info ?? 0,
      raw: parsed,
    };
  } catch {
    return { critical: '?', high: '?', moderate: '?', low: '?', info: '?', raw: null };
  }
}

function productionPaths(audit) {
  if (!audit?.advisories && !audit?.actions) return [];
  const lines = [];
  const actions = audit.actions ?? [];
  for (const action of actions) {
    for (const resolve of action.resolves ?? []) {
      const path = String(resolve.path ?? '');
      const prod =
        path.includes('apps__api>') ||
        path.includes('apps__web>') ||
        path.includes('apps__worker>') ||
        path.includes('packages__');
      const mobile = path.includes('apps__mobile>');
      const dev =
        path.includes('vitest') || path.includes('eslint') || path.includes('drizzle-kit');
      lines.push({
        module: action.module,
        path,
        scope: mobile ? 'mobile' : prod && !dev ? 'production-ish' : 'dev-or-tooling',
      });
    }
  }
  return lines.slice(0, 80);
}

const auditJson = run('pnpm', ['audit', '--json']);
const auditText = run('pnpm', ['audit']);
const outdated = run('pnpm', ['outdated', '-r']);
const summary = summarizeAudit(auditJson.stdout || auditJson.stderr);
const scopes = productionPaths(summary.raw);

const dir = reportsDir();
const outFile = join(dir, `security-report_${stamp}.md`);

const md = [];
md.push(`# KMBHelp Sicherheitsreport`);
md.push('');
md.push(`Erzeugt: ${new Date().toISOString()}`);
md.push(`Arbeitsverzeichnis: \`${root}\``);
md.push('');
md.push(`## Kurzfassung Audit`);
md.push('');
md.push(`| critical | high | moderate | low | info |`);
md.push(`|---|---|---|---|---|`);
md.push(
  `| ${summary.critical} | ${summary.high} | ${summary.moderate} | ${summary.low} | ${summary.info} |`,
);
md.push('');
md.push(
  'Produktion zuerst bewerten: `apps/api`, `apps/web`, `apps/worker`, `packages/*`. Expo/Mobile und Dev-Tools gesondert.',
);
md.push('');
md.push('## Eigenes Krypto-Inventar');
md.push('');
md.push('| Bereich | Datei / Ort | Verfahren | Status | Hinweis |');
md.push('|---|---|---|---|---|');
for (const row of cryptoInventory) {
  md.push(`| ${row.area} | \`${row.path}\` | ${row.algorithm} | ${row.status} | ${row.note} |`);
}
md.push('');
md.push('Details und Migrationspfad: `docs/sicherheitsreport.md`.');
md.push('');
md.push('## Abhängigkeits-Treffer (Auszug aus audit --json actions)');
md.push('');
if (scopes.length === 0) {
  md.push('_Keine Actions geparst oder Audit leer._');
} else {
  md.push('| Modul | Scope | Pfad |');
  md.push('|---|---|---|');
  for (const row of scopes) {
    md.push(`| ${row.module} | ${row.scope} | \`${row.path}\` |`);
  }
}
md.push('');
md.push('## pnpm audit (Text)');
md.push('');
md.push('```');
md.push((auditText.stdout || auditText.stderr || '').trim().slice(0, 40_000) || '(leer)');
md.push('```');
md.push('');
md.push('## pnpm outdated -r');
md.push('');
md.push('```');
md.push(
  (outdated.stdout || outdated.stderr || '').trim().slice(0, 20_000) || '(leer oder aktuell)',
);
md.push('```');
md.push('');
md.push('## Nächste Schritte');
md.push('');
md.push('1. Kritische/hohe Treffer in Produktionspfaden priorisieren (z. B. drizzle-orm).');
md.push('2. Mobile/Expo und Dev-Tooling getrennt planen.');
md.push('3. Krypto-Migration nach `docs/sicherheitsreport.md` fortführen.');
md.push('');

writeFileSync(outFile, md.join('\n'), 'utf8');
if (!existsSync(join(dir, 'security-report_latest.md'))) {
  // always refresh latest pointer
}
writeFileSync(join(dir, 'security-report_latest.md'), md.join('\n'), 'utf8');

console.log(`security report ok ${stamp}`);
console.log(`file ${outFile}`);
console.log(
  `audit critical=${summary.critical} high=${summary.high} moderate=${summary.moderate} low=${summary.low}`,
);
console.log('See docs/sicherheitsreport.md for migration paths.');
process.exitCode = 0;
