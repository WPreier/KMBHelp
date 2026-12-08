// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import tls from 'node:tls';
import { Client } from 'ldapts';

export class DirectoryUnavailable extends Error {
  constructor() {
    super('directory unavailable');
  }
}

export type DirectoryAccount = {
  email: string;
  displayName: string;
  adObjectId: string;
  active: boolean;
  inHelpdeskGroup: boolean;
};

export type DirectoryMember = {
  email: string;
  cn: string;
  adObjectId: string;
  active: boolean;
};

export type Directory = {
  readonly configured: boolean;
  verifyPassword(email: string, password: string): Promise<DirectoryAccount | null>;
  lookup(email: string): Promise<DirectoryAccount | null>;
  assertMembership(email: string): Promise<'member' | 'absent'>;
  listHelpdeskAdmins(): Promise<DirectoryMember[]>;
};

export type MemoryDirectoryAccount = DirectoryAccount & { password: string };

export function unconfiguredDirectory(): Directory {
  return {
    configured: false,
    verifyPassword(): Promise<DirectoryAccount | null> {
      throw new DirectoryUnavailable();
    },
    lookup(): Promise<DirectoryAccount | null> {
      throw new DirectoryUnavailable();
    },
    assertMembership(): Promise<'member' | 'absent'> {
      throw new DirectoryUnavailable();
    },
    listHelpdeskAdmins(): Promise<DirectoryMember[]> {
      throw new DirectoryUnavailable();
    },
  };
}

function accountView(found: MemoryDirectoryAccount): DirectoryAccount {
  return {
    email: found.email,
    displayName: found.displayName,
    adObjectId: found.adObjectId,
    active: found.active,
    inHelpdeskGroup: found.inHelpdeskGroup,
  };
}

export function memoryDirectory(accounts: MemoryDirectoryAccount[]): Directory {
  return {
    configured: true,
    async verifyPassword(email, password) {
      const found = accounts.find((account) => account.email.toLowerCase() === email.toLowerCase());
      if (!found || found.password !== password) return null;
      return accountView(found);
    },
    async lookup(email) {
      const found = accounts.find((account) => account.email.toLowerCase() === email.toLowerCase());
      return found ? accountView(found) : null;
    },
    async assertMembership(email) {
      const found = accounts.find((account) => account.email.toLowerCase() === email.toLowerCase());
      if (!found || !found.active || !found.inHelpdeskGroup) return 'absent';
      return 'member';
    },
    async listHelpdeskAdmins() {
      return accounts
        .filter((account) => account.inHelpdeskGroup)
        .map((account) => ({
          email: account.email,
          cn: account.displayName,
          adObjectId: account.adObjectId,
          active: account.active,
        }));
    },
  };
}

export type LdapsConfig = {
  url: string;
  bindDn: string;
  bindPassword: string;
  baseDn: string;
  groupDn: string;
  caFile?: string | undefined;
  caPem?: string | undefined;
};

export function ldapsConfigFromEnv(env: NodeJS.ProcessEnv): LdapsConfig | null {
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

export function directoryFromEnv(env: NodeJS.ProcessEnv): Directory {
  const config = ldapsConfigFromEnv(env);
  return config ? ldapDirectory(config) : unconfiguredDirectory();
}

export function ldapFilterEscape(value: string): string {
  return value.replace(
    /[\\*()\0]/gu,
    (char) => `\\${char.charCodeAt(0).toString(16).padStart(2, '0')}`,
  );
}

function first(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

function text(value: unknown): string {
  const item = first(value);
  if (typeof item === 'string') return item;
  if (Buffer.isBuffer(item)) return item.toString('utf8');
  return '';
}

function disabled(value: unknown): boolean {
  return (Number(first(value) ?? 0) & 2) === 2;
}

function memberEntries(value: unknown): string[] {
  const entries = Array.isArray(value) ? value : value == null ? [] : [value];
  return entries.map((entry) => text(entry)).filter((entry) => entry !== '');
}

function memberOfGroup(value: unknown, groupDn: string): boolean {
  const wanted = groupDn.toLowerCase();
  return memberEntries(value).some((entry) => entry.toLowerCase() === wanted);
}

export function inAdministratorGroup(value: unknown, groupDn: string): boolean {
  if (memberOfGroup(value, groupDn)) return true;
  return memberEntries(value).some((entry) => {
    const cn = /^cn=([^,]+)/iu.exec(entry)?.[1]?.toLowerCase() ?? '';
    return cn === 'helpdesk' || cn === 'helpdeskadmins';
  });
}

function objectId(value: unknown): string {
  const item = first(value);
  if (Buffer.isBuffer(item)) return item.toString('hex');
  return text(item);
}

async function searchAccount(client: Client, config: LdapsConfig, email: string) {
  const escaped = ldapFilterEscape(email);
  const { searchEntries } = await client.search(config.baseDn, {
    scope: 'sub',
    filter: `(&(objectCategory=person)(|(mail=${escaped})(userPrincipalName=${escaped})))`,
    attributes: ['dn', 'displayName', 'cn', 'mail', 'userAccountControl', 'objectGUID', 'memberOf'],
    sizeLimit: 2,
  });
  return searchEntries[0] as ({ dn: string } & Record<string, unknown>) | undefined;
}

function memberEmail(entry: Record<string, unknown>): string {
  const mail = text(Array.isArray(entry['mail']) ? entry['mail'][0] : entry['mail']);
  if (mail.includes('@')) return mail;
  const upn = text(
    Array.isArray(entry['userPrincipalName'])
      ? entry['userPrincipalName'][0]
      : entry['userPrincipalName'],
  );
  return upn.includes('@') ? upn : '';
}

async function searchHelpdeskAdmins(
  client: Client,
  config: LdapsConfig,
): Promise<DirectoryMember[]> {
  const { searchEntries } = await client.search(config.baseDn, {
    scope: 'sub',
    filter: `(&(objectCategory=person)(memberOf=${ldapFilterEscape(config.groupDn)}))`,
    attributes: ['cn', 'mail', 'userPrincipalName', 'userAccountControl', 'objectGUID'],
    sizeLimit: 500,
  });
  const members: DirectoryMember[] = [];
  const seen = new Set<string>();
  for (const entry of searchEntries) {
    const record = entry as Record<string, unknown>;
    const email = memberEmail(record);
    const key = email.toLowerCase();
    if (!email || seen.has(key)) continue;
    seen.add(key);
    members.push({
      email,
      cn: text(record['cn']) || email,
      adObjectId: objectId(record['objectGUID']),
      active: !disabled(record['userAccountControl']),
    });
  }
  return members;
}

export function ldapDirectory(config: LdapsConfig): Directory {
  function client(): Client {
    const pinned = pinnedCertificate(config);
    const trusted = trustedCertificate(config);
    return new Client({
      url: config.url,
      tlsOptions: pinned
        ? { rejectUnauthorized: false }
        : { rejectUnauthorized: true, ...(trusted ? { ca: [trusted] } : {}) },
      ...(pinned
        ? {
            createSecureConnection: (port: number, host: string, options?: tls.ConnectionOptions) =>
              connectPinned(port, host, options, pinned.fingerprint256),
          }
        : {}),
    } as ConstructorParameters<typeof Client>[0]);
  }

  async function serviceSearch(email: string) {
    let bound: Client | undefined;
    try {
      bound = client();
      await bound.bind(config.bindDn, config.bindPassword);
      return await searchAccount(bound, config, email);
    } catch {
      throw new DirectoryUnavailable();
    } finally {
      await bound?.unbind().catch(() => undefined);
    }
  }

  return {
    configured: true,
    async verifyPassword(email, password) {
      const entry = await serviceSearch(email);
      if (!entry) return null;
      const dn = text(entry['dn']);
      if (!dn) return null;
      const user = client();
      try {
        await user.bind(dn, password);
      } catch {
        return null;
      } finally {
        await user.unbind().catch(() => undefined);
      }
      const active = !disabled(entry['userAccountControl']);
      return {
        email,
        displayName: text(entry['displayName']) || text(entry['cn']) || email,
        adObjectId: objectId(entry['objectGUID']),
        active,
        inHelpdeskGroup: inAdministratorGroup(entry['memberOf'], config.groupDn),
      };
    },
    async lookup(email) {
      const entry = await serviceSearch(email);
      if (!entry) return null;
      return {
        email,
        displayName: text(entry['displayName']) || text(entry['cn']) || email,
        adObjectId: objectId(entry['objectGUID']),
        active: !disabled(entry['userAccountControl']),
        inHelpdeskGroup: inAdministratorGroup(entry['memberOf'], config.groupDn),
      };
    },
    async assertMembership(email) {
      const entry = await serviceSearch(email);
      if (
        !entry ||
        disabled(entry['userAccountControl']) ||
        !memberOfGroup(entry['memberOf'], config.groupDn)
      ) {
        return 'absent';
      }
      return 'member';
    },
    async listHelpdeskAdmins() {
      let bound: Client | undefined;
      try {
        bound = client();
        await bound.bind(config.bindDn, config.bindPassword);
        return await searchHelpdeskAdmins(bound, config);
      } catch {
        throw new DirectoryUnavailable();
      } finally {
        await bound?.unbind().catch(() => undefined);
      }
    },
  };
}

export async function serviceBindWorks(config: LdapsConfig): Promise<boolean> {
  try {
    const membership = await ldapDirectory(config).assertMembership(
      'probe-does-not-exist@kmbcloud.at',
    );
    return membership === 'absent' || membership === 'member';
  } catch {
    return false;
  }
}

export function directoryCertificate(
  config: Pick<LdapsConfig, 'caFile' | 'caPem'>,
): X509Certificate | null {
  const inline = certificateText(config.caPem) || certificateText(config.caFile);
  const pem = inline || (config.caFile ? readFileSync(config.caFile, 'utf8') : '');
  if (!pem.trim()) return null;
  return new X509Certificate(pem);
}

function certificateText(value: string | undefined): string | null {
  const text = value?.trim() ?? '';
  return text.includes('BEGIN CERTIFICATE') ? text : null;
}

function trustedCertificate(config: LdapsConfig): string | undefined {
  const certificate = directoryCertificate(config);
  if (!certificate?.ca) return undefined;
  return certificate.toString();
}

function pinnedCertificate(config: LdapsConfig): X509Certificate | undefined {
  const certificate = directoryCertificate(config);
  if (!certificate || certificate.ca) return undefined;
  return certificate;
}

function connectPinned(
  port: number,
  host: string,
  options: tls.ConnectionOptions | undefined,
  fingerprint: string,
): tls.TLSSocket {
  const socket = tls.connect(port, host, { ...options, rejectUnauthorized: false });
  socket.once('secureConnect', () => {
    const peer = socket.getPeerCertificate();
    if (!peer.raw) {
      socket.destroy(new Error('ldaps certificate missing'));
      return;
    }
    const presented = new X509Certificate(peer.raw);
    if (presented.fingerprint256 !== fingerprint) {
      socket.destroy(new Error('ldaps certificate does not match the pinned certificate'));
    }
  });
  return socket;
}
