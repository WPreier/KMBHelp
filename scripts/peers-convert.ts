// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  adoptLegacyConfig,
  fillBlankEnvFromFile,
  loadEnvFileIfPresent,
  loadWorkstationEnv,
} from '@kmbhelp/shared/env';
import { convertPeers } from '../apps/api/src/peers-convert.js';

loadEnvFileIfPresent(new URL('../.env', import.meta.url));
loadWorkstationEnv();
if (existsSync('/etc/kmbhelp/kmbhelp.env')) {
  fillBlankEnvFromFile(pathToFileURL('/etc/kmbhelp/kmbhelp.env'));
}
adoptLegacyConfig();

const result = convertPeers(process.env);
if (result.kind === 'kept') {
  process.stdout.write(
    `peers file already present: ${result.path} (${result.ids.join(', ') || 'empty'})\n`,
  );
} else {
  process.stdout.write(`wrote ${result.path}: ${result.ids.join(', ') || 'no peers'}\n`);
}
