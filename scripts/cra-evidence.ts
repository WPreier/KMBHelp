#!/usr/bin/env node
// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

/**
 * Builds CRA evidence artifacts and optionally seals their SHA-256 hashes
 * via @kmbhelp/ppcseal (ppc-sealservice).
 *
 *   pnpm cra:evidence
 *   pnpm cra:evidence -- --seal
 */

import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fetchNachweis,
  ppcsealConfigFromEnv,
  ppcsealConfigured,
  submitHashes,
  type PpcsealConfig,
} from '@kmbhelp/ppcseal';
import { loadProjectEnv, loadWorkstationEnv } from '@kmbhelp/shared/env';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
loadProjectEnv(new URL('../.env', import.meta.url));
loadWorkstationEnv();

const wantSeal = process.argv.includes('--seal');

function sha256Hex(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

function craRoot(): string {
  const fromEnv = process.env.CRA_DIR?.trim();
  if (fromEnv) {
    mkdirSync(fromEnv, { recursive: true });
    return fromEnv;
  }
  if (process.platform === 'win32') {
    const dir = join(
      process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'),
      'kmbhelp',
      'cra',
    );
    mkdirSync(dir, { recursive: true });
    return dir;
  }
  const prod = '/var/lib/kmbhelp/cra';
  try {
    mkdirSync(prod, { recursive: true });
    return prod;
  } catch {
    const fallback = join(root, 'cra-evidence');
    mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

function readVersion(): string {
  const text = readFileSync(join(root, 'version.md'), 'utf8');
  const match = text.match(/\*\*V\s+([0-9.]+)\*\*/u);
  return match?.[1] ?? '0.0.0';
}

function gitCommit(): string {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' });
  return (result.stdout || '').trim() || 'unknown';
}

function gitShort(): string {
  const result = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  });
  return (result.stdout || '').trim() || 'unknown';
}

type PnpmListNode = {
  name?: string;
  version?: string;
  from?: string;
  path?: string;
  private?: boolean;
  dependencies?: Record<string, PnpmListNode>;
};

function addDep(into: Map<string, string>, name: string, version: string): void {
  const cleaned = version.replace(/^link:.*/u, 'workspace').trim();
  if (name === '' || cleaned === '') return;
  const previous = into.get(name);
  if (!previous || previous === 'workspace') into.set(name, cleaned);
}

function walkPnpmDeps(
  deps: Record<string, PnpmListNode> | undefined,
  into: Map<string, string>,
  seen: Set<string>,
): void {
  if (!deps) return;
  for (const [name, node] of Object.entries(deps)) {
    const version = node.version ?? '';
    const key = `${name}@${version}`;
    if (seen.has(key)) continue;
    seen.add(key);
    addDep(into, name, version);
    walkPnpmDeps(node.dependencies, into, seen);
  }
}

function buildSbom(version: string, commit: string): object {
  // Depth 4: top-level + typical transitive prod deps (CRA requires at least top-level).
  const listed = spawnSync('pnpm', ['list', '-r', '--json', '--prod', '--depth', '4'], {
    cwd: root,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 32 * 1024 * 1024,
  });
  if (listed.status !== 0) {
    throw new Error(`pnpm list failed: ${listed.stderr || listed.stdout || listed.status}`);
  }
  const components: Array<Record<string, unknown>> = [];
  const deps = new Map<string, string>();
  try {
    const parsed = JSON.parse(listed.stdout || '[]') as PnpmListNode[];
    const roots = Array.isArray(parsed) ? parsed : [parsed];
    const seen = new Set<string>();
    for (const tree of roots) {
      if (tree.name && tree.version) addDep(deps, tree.name, tree.version);
      walkPnpmDeps(tree.dependencies, deps, seen);
    }
  } catch {
    // empty SBOM components if pnpm list fails
  }
  for (const [name, ver] of [...deps.entries()].sort((a, b) => a[0].localeCompare(b[0], 'en'))) {
    components.push({
      type: name.startsWith('@kmbhelp/') ? 'application' : 'library',
      name,
      version: ver,
      'bom-ref': `pkg:npm/${name}@${ver}`,
    });
  }
  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    serialNumber: `urn:uuid:kmbhelp-${commit.slice(0, 12)}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      component: {
        type: 'application',
        name: 'kmbhelp',
        version: `V ${version}`,
        'bom-ref': `pkg:generic/kmbhelp@${version}`,
      },
      manufacture: {
        name: 'Penguin Power Communication',
        url: ['https://ppc.at'],
      },
    },
    components,
  };
}

function collectDocFiles(): string[] {
  const files: string[] = [];
  const craDocs = join(root, 'docs', 'cra');
  for (const name of readdirSync(craDocs).sort((a, b) => a.localeCompare(b, 'en'))) {
    const full = join(craDocs, name);
    if (statSync(full).isFile()) files.push(full);
  }
  files.push(join(root, 'SECURITY.md'));
  return files;
}

function runSecurityReport(): string | null {
  const result = spawnSync('pnpm', ['security:report'], {
    cwd: root,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 20 * 1024 * 1024,
  });
  const match = (result.stdout || '').match(/file\s+(.+\.md)/u);
  return match?.[1]?.trim() ?? null;
}

async function maybeSeal(
  config: PpcsealConfig,
  hashes: string[],
  bezug: string,
  nachweisDir: string,
): Promise<Array<{ hash: string; log: string; index: number; nachweis?: string }>> {
  if (!wantSeal) return hashes.map((hash) => ({ hash, log: '', index: -1 }));
  if (!ppcsealConfigured(config)) {
    console.error('seal skipped: set PPCSEAL_CLIENT and PPCSEAL_SECRET (64 hex chars)');
    return hashes.map((hash) => ({ hash, log: '', index: -1 }));
  }
  const submitted = await submitHashes(config, hashes, bezug);
  mkdirSync(nachweisDir, { recursive: true });
  const out: Array<{ hash: string; log: string; index: number; nachweis?: string }> = [];
  for (const row of submitted.angenommen) {
    let nachweisPath: string | undefined;
    try {
      const proof = await fetchNachweis(config, row.hash);
      nachweisPath = join(nachweisDir, `${row.hash}.json`);
      writeFileSync(nachweisPath, `${JSON.stringify(proof, null, 2)}\n`, 'utf8');
    } catch (error) {
      console.error(
        `nachweis pending for ${row.hash}:`,
        error instanceof Error ? error.message : error,
      );
    }
    out.push({
      hash: row.hash,
      log: row.log,
      index: row.index,
      ...(nachweisPath ? { nachweis: nachweisPath } : {}),
    });
  }
  return out;
}

async function main(): Promise<void> {
  const version = readVersion();
  const commit = gitCommit();
  const short = gitShort();
  const base = craRoot();
  const stamp = new Date().toISOString().replace(/[:.]/gu, '-').replace('T', '_').slice(0, 19);
  const runDir = join(base, 'berichte', stamp);
  const aktuell = join(base, 'aktuell');
  mkdirSync(runDir, { recursive: true });
  mkdirSync(aktuell, { recursive: true });

  const produkt = {
    name: 'KMBHelp',
    version: `V ${version}`,
    commit,
    commitShort: short,
    license: 'Apache-2.0',
    manufacturer: 'Penguin Power Communication / Ing. Wolfgang Preier',
    generatedAt: new Date().toISOString(),
  };
  writeFileSync(join(runDir, 'produkt.json'), `${JSON.stringify(produkt, null, 2)}\n`, 'utf8');

  const sbom = buildSbom(version, commit);
  writeFileSync(join(runDir, 'sbom.cdx.json'), `${JSON.stringify(sbom, null, 2)}\n`, 'utf8');

  const bewertungenSrc = join(root, 'sicherheit', 'bewertungen.toml');
  if (existsSync(bewertungenSrc)) {
    copyFileSync(bewertungenSrc, join(runDir, 'bewertungen.toml'));
  }

  const reportSrc = runSecurityReport();
  if (reportSrc && existsSync(reportSrc)) {
    copyFileSync(reportSrc, join(runDir, 'sicherheitsreport.md'));
  } else {
    writeFileSync(
      join(runDir, 'sicherheitsreport.md'),
      `# Platzhalter\n\n\`pnpm security:report\` lieferte keine Datei. Bitte manuell nachziehen.\n`,
      'utf8',
    );
  }

  const docFiles = collectDocFiles();
  const hashlist = docFiles.map((file) => ({
    path: relative(root, file).replace(/\\/gu, '/'),
    sha256: sha256Hex(readFileSync(file)),
  }));
  writeFileSync(
    join(runDir, 'technik-dok.hashlist.json'),
    `${JSON.stringify(hashlist, null, 2)}\n`,
    'utf8',
  );

  const artifacts = [
    'produkt.json',
    'sbom.cdx.json',
    'bewertungen.toml',
    'sicherheitsreport.md',
    'technik-dok.hashlist.json',
  ].filter((name) => existsSync(join(runDir, name)));

  const sealed = artifacts.map((name) => {
    const bytes = readFileSync(join(runDir, name));
    return { name, sha256: sha256Hex(bytes) };
  });

  const config = ppcsealConfigFromEnv(process.env);
  const nachweisDir = join(runDir, 'nachweis');
  const sealRows = await maybeSeal(
    config,
    sealed.map((row) => row.sha256),
    `kmbhelp-V${version}`,
    nachweisDir,
  );

  const manifest = {
    generatedAt: new Date().toISOString(),
    version: `V ${version}`,
    commit,
    craDir: base,
    runDir,
    sealUrl: config.baseUrl,
    sealed: sealed.map((row, index) => ({
      ...row,
      ...sealRows[index],
    })),
  };
  writeFileSync(join(runDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  for (const name of [...artifacts, 'manifest.json']) {
    copyFileSync(join(runDir, name), join(aktuell, name));
  }
  if (existsSync(nachweisDir)) {
    const dest = join(aktuell, 'nachweis');
    mkdirSync(dest, { recursive: true });
    for (const name of readdirSync(nachweisDir)) {
      copyFileSync(join(nachweisDir, name), join(dest, name));
    }
  }

  console.log(`cra evidence ok V ${version} ${short}`);
  console.log(`dir ${runDir}`);
  console.log(`aktuell ${aktuell}`);
  console.log(`artifacts ${sealed.map((row) => row.name).join(', ')}`);
  if (wantSeal) {
    console.log(`seal ${ppcsealConfigured(config) ? 'submitted' : 'skipped-not-configured'}`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
