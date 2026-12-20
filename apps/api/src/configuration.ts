// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { createDatabase } from '@kmbhelp/db';
import { describeConfig, type ConfigurationReport } from '@kmbhelp/shared';
import { directoryCertificate, serviceBindWorks, type LdapsConfig } from './directory.js';
import { logError } from './file-log.js';
import { ldapsHost, peerFingerprint, tcpOpen, type TcpResult } from './probes.js';
import { formatSyslog, sendSyslog, syslogTarget } from './syslog.js';

const secretKeys = [
  'DATABASE_URL',
  'SESSION_SECRET',
  'LDAPS_BIND_PASSWORD',
  'LDAPS_CA_PEM',
  'GRAPH_CLIENT_SECRET',
  'SEARCH_AI_API_KEY',
  'OPENROUTER_API_KEY',
  'MCP_SERVICE_TOKEN',
  'PARTNER_SHOP_SECRET',
  'PARTNER_SHOP_WEBHOOK_SECRET',
  'LOCAL_ADMIN_PASSWORD',
  'MAIL_SMTP_PASSWD',
];

const shownKeys = [
  'LDAPS_URL',
  'LDAPS_BIND_DN',
  'LDAPS_BASE_DN',
  'LDAPS_GROUP_DN',
  'LDAPS_CA_FILE',
  'ADMIN_IP_ALLOWLIST',
  'SYSLOG_HOST',
  'SYSLOG_PORT',
  'GRAPH_TENANT_ID',
  'GRAPH_CLIENT_ID',
  'GRAPH_MAILBOX',
  'PUBLIC_ORIGIN',
  'ONCALL_EMAIL',
  'FALLBACK_CATEGORY',
  'CALENDAR_DEFAULT_MINUTES',
  'CALENDAR_DELAY_P1',
  'CALENDAR_DELAY_P2',
  'CALENDAR_DELAY_P3',
  'WORKER_SCHEDULE',
  'ACCESS_LOG_RETENTION_DAYS',
  'WEBAUTHN_RP_ID',
  'WEBAUTHN_ORIGIN',
  'SEARCH_AI_PROVIDER',
  'INTERNAL_MAIL_DOMAINS',
  'MAIL_AI_PROMPT',
  'SEARCH_AI_ENDPOINT',
  'SEARCH_AI_REGION',
  'SEARCH_AI_AVV_REFERENCE',
  'SEARCH_AI_AUTO_REPLY_CATEGORIES',
  'MAILCHECK_AI_URL',
  'MAILCHECK_AI_MODEL',
  'MAILCHECK_AI_ACTIVE',
  'MAILCHECK_AI_PROMPT',
  'MAILCHECK_REGELN',
  'OPENROUTER_MODEL',
  'MAIL_ERROR_TO',
  'MAIL_SMTP_SERVER',
  'MAIL_SMTP_PORT',
  'MAIL_SMTP_USER',
  'MAIL_SMTP_LOGIN',
  'MAIL_SMTP_TO',
  'MAIL_NOTICE_DIGEST',
  'MAIL_NOTICE_DIGEST_HOUR',
  'PARTNER_SHOP_IP_ALLOWLIST',
  'PARTNER_SHOP_WEBHOOK_URL',
  'API_TLS_CERT',
  'API_TLS_KEY',
  'API_TLS_CLIENT_CA',
  'API_TLS_REQUIRE_CLIENT',
  'API_TLS_REQUIRED',
  'MCP_IP_ALLOWLIST',
  'PEERS_FILE',
];

export type Check = ConfigurationReport['checks'][number];

type Probes = {
  tcp: (host: string, port: number) => Promise<TcpResult>;
  fingerprint: (host: string, port: number) => Promise<string | null>;
  bind: (config: LdapsConfig) => Promise<boolean>;
  database: (url: string) => Promise<{ ok: boolean; version: string; admins: number }>;
  graphDns: () => Promise<boolean>;
  syslog: (host: string, port: number, line: string) => Promise<boolean>;
};

const liveProbes: Probes = {
  tcp: tcpOpen,
  fingerprint: peerFingerprint,
  bind: serviceBindWorks,
  database: readDatabase,
  graphDns: async () => (await tcpOpen('login.microsoftonline.com', 443)) === 'open',
  syslog: async (host, port, line) => {
    try {
      await sendSyslog(host, port, line);
      return true;
    } catch {
      return false;
    }
  },
};

function present(env: NodeJS.ProcessEnv, key: string): boolean {
  return (env[key] ?? '').trim() !== '';
}

function valuesOf(env: NodeJS.ProcessEnv): ConfigurationReport['values'] {
  const secret = secretKeys.map((key) => ({
    key,
    state: present(env, key) ? ('set' as const) : ('missing' as const),
    value: '',
  }));
  const shown = shownKeys.map((key) => ({
    key,
    state: present(env, key) ? ('shown' as const) : ('missing' as const),
    value: present(env, key) ? (env[key] ?? '').trim() : '',
  }));
  return [...secret, ...shown];
}

function check(code: string, status: Check['status'], textDe: string, textEn: string): Check {
  return { code, status, textDe, textEn };
}

function ldapsConfig(env: NodeJS.ProcessEnv): LdapsConfig | null {
  const url = env.LDAPS_URL?.trim() ?? '';
  const bindDn = env.LDAPS_BIND_DN?.trim() ?? '';
  const bindPassword = env.LDAPS_BIND_PASSWORD ?? '';
  const baseDn = env.LDAPS_BASE_DN?.trim() ?? '';
  const groupDn = env.LDAPS_GROUP_DN?.trim() ?? '';
  if (!url || !bindDn || bindPassword.trim() === '' || !baseDn || !groupDn) return null;
  return {
    url,
    bindDn,
    bindPassword,
    baseDn,
    groupDn,
    caFile: env.LDAPS_CA_FILE?.trim() || undefined,
    caPem: env.LDAPS_CA_PEM?.trim() || undefined,
  };
}

async function readDatabase(
  url: string,
): Promise<{ ok: boolean; version: string; admins: number }> {
  const database = createDatabase(url);
  try {
    const version = await database.pool.query<{ server_version: string }>('show server_version');
    const admins = await database.pool.query<{ count: string }>(
      'select count(*)::text as count from staff where is_local_admin',
    );
    return {
      ok: true,
      version: version.rows[0]?.server_version ?? '',
      admins: Number(admins.rows[0]?.count ?? '0'),
    };
  } finally {
    await database.pool.end();
  }
}

export async function inspectConfiguration(
  env: NodeJS.ProcessEnv,
  probes: Probes = liveProbes,
  syslog: ReturnType<typeof syslogTarget> = syslogTarget(env),
): Promise<ConfigurationReport> {
  const checks: Check[] = [];
  const target = ldapsHost(env.LDAPS_URL);
  const fqdn = await probes.tcp(target.host, target.port);
  checks.push(
    fqdn === 'open'
      ? check(
          'directory.fqdn',
          'ok',
          `${target.host}:${target.port} ist erreichbar.`,
          `${target.host}:${target.port} is reachable.`,
        )
      : check(
          'directory.fqdn',
          'error',
          `${target.host}:${target.port} ist nicht erreichbar (${fqdn}).`,
          `${target.host}:${target.port} is not reachable (${fqdn}).`,
        ),
  );

  if (env.DATABASE_URL?.trim()) {
    try {
      const database = await probes.database(env.DATABASE_URL);
      checks.push(
        check(
          'database',
          database.ok ? 'ok' : 'error',
          database.ok
            ? `PostgreSQL antwortet, Version ${database.version}.`
            : 'PostgreSQL antwortet nicht.',
          database.ok
            ? `PostgreSQL answers, version ${database.version}.`
            : 'PostgreSQL does not answer.',
        ),
      );
      checks.push(
        database.admins === 1
          ? check(
              'local_admin',
              'ok',
              'Genau ein lokaler Admin ist angelegt.',
              'Exactly one local admin exists.',
            )
          : check(
              'local_admin.missing',
              'warning',
              `Lokale Admins: ${database.admins}. Erwartet wird einer.`,
              `Local admins: ${database.admins}. One is expected.`,
            ),
      );
    } catch {
      checks.push(
        check(
          'database.unreachable',
          'error',
          'PostgreSQL antwortet nicht.',
          'PostgreSQL does not answer.',
        ),
      );
    }
  } else {
    checks.push(
      check('database.unreachable', 'error', 'DATABASE_URL fehlt.', 'DATABASE_URL is missing.'),
    );
  }

  let certificate: ReturnType<typeof directoryCertificate>;
  let certificateUnreadable = false;
  try {
    certificate = directoryCertificate({
      caFile: env.LDAPS_CA_FILE,
      caPem: env.LDAPS_CA_PEM,
    });
  } catch {
    certificate = null;
    certificateUnreadable = true;
    checks.push(
      check(
        'certificate.missing',
        'error',
        'Das Zertifikat lässt sich nicht lesen.',
        'The certificate cannot be read.',
      ),
    );
  }
  if (certificateUnreadable) {
    // already reported
  } else if (!certificate) {
    checks.push(
      check(
        'certificate.missing',
        'warning',
        'Es ist kein Domänencontroller-Zertifikat hinterlegt.',
        'No domain controller certificate is stored.',
      ),
    );
  } else {
    const expires = new Date(certificate.validTo);
    const days = Math.floor((expires.getTime() - Date.now()) / 86_400_000);
    if (days < 0) {
      checks.push(
        check(
          'certificate.expired',
          'error',
          'Das Zertifikat ist abgelaufen.',
          'The certificate has expired.',
        ),
      );
    } else if (days < 30) {
      checks.push(
        check(
          'certificate.expiring',
          'warning',
          `Das Zertifikat läuft in ${days} Tagen ab.`,
          `The certificate expires in ${days} days.`,
        ),
      );
    } else {
      checks.push(
        check(
          'certificate',
          'ok',
          `Zertifikat ${certificate.subject} gilt noch ${days} Tage.`,
          `Certificate ${certificate.subject} is valid for ${days} more days.`,
        ),
      );
    }
    if (fqdn === 'open') {
      const peer = await probes.fingerprint(target.host, target.port);
      checks.push(
        peer && peer === certificate.fingerprint256
          ? check(
              'certificate.pin',
              'ok',
              'Das hinterlegte Zertifikat entspricht dem Server.',
              'The stored certificate matches the server.',
            )
          : check(
              'certificate.mismatch',
              'error',
              'Das hinterlegte Zertifikat entspricht dem Server nicht.',
              'The stored certificate does not match the server.',
            ),
      );
    }
  }

  const directory = ldapsConfig(env);
  if (!directory) {
    checks.push(
      check(
        'directory.bind_failed',
        'warning',
        'LDAPS ist nicht vollständig konfiguriert.',
        'LDAPS is not fully configured.',
      ),
    );
  } else if (fqdn === 'open') {
    const bound = await probes.bind(directory);
    checks.push(
      bound
        ? check(
            'directory.bind',
            'ok',
            'Das Dienstkonto kann suchen.',
            'The service account can search.',
          )
        : check(
            'directory.bind_failed',
            'error',
            'Das Dienstkonto kann nicht suchen.',
            'The service account cannot search.',
          ),
    );
  }

  checks.push(
    (env.ADMIN_IP_ALLOWLIST ?? '').trim()
      ? check(
          'allowlist',
          'ok',
          'Die Admin-Adressliste ist gesetzt.',
          'The admin address list is set.',
        )
      : check(
          'allowlist.empty',
          'warning',
          'Die Admin-Adressliste ist leer.',
          'The admin address list is empty.',
        ),
  );

  checks.push(
    (env.SESSION_SECRET ?? '').trim().length >= 16
      ? check(
          'session_secret',
          'ok',
          'Der Sitzungsschlüssel ist gesetzt.',
          'The session secret is set.',
        )
      : check(
          'session_secret.weak',
          'warning',
          'Der Sitzungsschlüssel fehlt oder ist kürzer als 16 Zeichen.',
          'The session secret is missing or shorter than 16 characters.',
        ),
  );

  const mailReady = [
    'GRAPH_TENANT_ID',
    'GRAPH_CLIENT_ID',
    'GRAPH_CLIENT_SECRET',
    'GRAPH_MAILBOX',
  ].every((key) => present(env, key));
  checks.push(
    mailReady
      ? check(
          'mail',
          'ok',
          'Die Mail-Werte sind gesetzt. Der Worker liest das Postfach nach WORKER_SCHEDULE.',
          'The mail values are set. The worker reads the mailbox on WORKER_SCHEDULE.',
        )
      : check(
          'mail.not_configured',
          'warning',
          'Der Mailversand ist nicht konfiguriert.',
          'Mail sending is not configured.',
        ),
  );

  const graphReady = ['GRAPH_TENANT_ID', 'GRAPH_CLIENT_ID', 'GRAPH_CLIENT_SECRET'].every((key) =>
    present(env, key),
  );
  if (!graphReady) {
    checks.push(
      check(
        'graph.not_configured',
        'warning',
        'Microsoft 365 ist nicht konfiguriert.',
        'Microsoft 365 is not configured.',
      ),
    );
  } else {
    const reach = await probes.graphDns();
    checks.push(
      reach
        ? check(
            'graph',
            'ok',
            'login.microsoftonline.com ist erreichbar. Die Prüfung selbst holt kein Token.',
            'login.microsoftonline.com is reachable. This check does not request a token.',
          )
        : check(
            'graph.not_configured',
            'error',
            'login.microsoftonline.com ist nicht erreichbar.',
            'login.microsoftonline.com is not reachable.',
          ),
    );
  }

  const syslogReachable = await probes.syslog(
    syslog.host,
    syslog.port,
    formatSyslog('informational', 'KMBHelp syslog check', new Date(), syslog),
  );
  checks.push(
    check(
      syslogReachable ? 'syslog' : 'syslog.unreachable',
      syslogReachable ? 'ok' : 'warning',
      syslogReachable
        ? `Das Syslog-Datagramm wurde an ${syslog.host}:${syslog.port} übergeben. UDP bestätigt den Empfang nicht.`
        : `Das Syslog-Datagramm an ${syslog.host}:${syslog.port} wurde nicht übergeben.`,
      syslogReachable
        ? `The syslog datagram was handed to ${syslog.host}:${syslog.port}. UDP does not confirm delivery.`
        : `The syslog datagram to ${syslog.host}:${syslog.port} was not handed over.`,
    ),
  );

  const origin = env.WEBAUTHN_ORIGIN?.trim() ?? '';
  const rpId = env.WEBAUTHN_RP_ID?.trim() ?? '';
  if (origin && rpId) {
    let host: string;
    try {
      host = new URL(origin).hostname;
    } catch {
      host = '';
    }
    checks.push(
      host === rpId
        ? check(
            'webauthn',
            'ok',
            'WebAuthn-Host und Origin passen.',
            'The WebAuthn host and origin match.',
          )
        : check(
            'webauthn.mismatch',
            'warning',
            'WebAuthn-Host und Origin passen nicht.',
            'The WebAuthn host and origin do not match.',
          ),
    );
  }

  checks.push(
    present(env, 'SEARCH_AI_ENDPOINT')
      ? check(
          'ai',
          'ok',
          'Ein externer KI-Endpunkt ist gesetzt. Die Mailprüfung spricht davon unabhängig MAILCHECK_AI_URL.',
          'An external model endpoint is set. Mail review calls MAILCHECK_AI_URL independently of it.',
        )
      : check(
          'ai.not_configured',
          'informational',
          'Kein externer KI-Endpunkt. Die Mailprüfung spricht MAILCHECK_AI_URL. Die Suche bleibt beim Satz aus Phase 2.',
          'No external model endpoint. Mail review calls MAILCHECK_AI_URL. Search keeps the phase 2 sentence.',
        ),
  );

  const smtpHost = env.MAIL_SMTP_SERVER?.trim() || '127.0.0.1';
  const smtpPort = Number(env.MAIL_SMTP_PORT?.trim() || '25');
  const smtpReachable =
    Number.isInteger(smtpPort) && smtpPort >= 1 && smtpPort <= 65535
      ? await probes.tcp(smtpHost, smtpPort)
      : 'closed';
  checks.push(
    smtpReachable === 'open'
      ? check(
          'smtp',
          'ok',
          `Der lokale SMTP-Server ${smtpHost}:${smtpPort} nimmt Verbindungen an.`,
          `The local SMTP server ${smtpHost}:${smtpPort} accepts connections.`,
        )
      : check(
          'smtp.unreachable',
          'warning',
          `Der lokale SMTP-Server ${smtpHost}:${smtpPort} nimmt keine Verbindung an. Die Fehlermail über Postfix fällt aus.`,
          `The local SMTP server ${smtpHost}:${smtpPort} does not accept a connection. The Postfix error mail fails.`,
        ),
  );

  const nodeMajor = Number(process.versions.node.split('.')[0] ?? '0');
  checks.push(
    nodeMajor === 22
      ? check('node', 'ok', 'Node 22 ist aktiv.', 'Node 22 is running.')
      : check(
          'node',
          'warning',
          `Node ${process.versions.node} ist aktiv. Erwartet wird 22.`,
          `Node ${process.versions.node} is running. 22 is expected.`,
        ),
  );

  for (const item of checks) {
    if (item.status === 'error') logError(`${item.code}: ${item.textDe}`, env);
  }
  return { values: valuesOf(env), checks, syslog, entries: describeConfig(env) };
}
