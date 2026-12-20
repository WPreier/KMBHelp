// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs';
import type { ServerOptions } from 'node:https';

export type ApiTlsConfig = {
  certPath: string;
  keyPath: string;
  clientCaPath: string;
  requireClient: boolean;
  options: ServerOptions;
};

function flagOn(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase() ?? '';
  return normalized === '1' || normalized === 'on' || normalized === 'true';
}

export function readApiTls(env: NodeJS.ProcessEnv = process.env): ApiTlsConfig | null {
  const certPath = env.API_TLS_CERT?.trim() ?? '';
  const keyPath = env.API_TLS_KEY?.trim() ?? '';
  const clientCaPath = env.API_TLS_CLIENT_CA?.trim() ?? '';
  const requireClient = flagOn(env.API_TLS_REQUIRE_CLIENT);
  const required = flagOn(env.API_TLS_REQUIRED);
  if (certPath === '' && keyPath === '' && clientCaPath === '' && !requireClient) {
    if (required) throw new Error('API_TLS_REQUIRED needs API_TLS_CERT and API_TLS_KEY');
    return null;
  }
  if (certPath === '' || keyPath === '') {
    throw new Error('API_TLS_CERT and API_TLS_KEY must both be set');
  }
  if (requireClient && clientCaPath === '') {
    throw new Error('API_TLS_REQUIRE_CLIENT needs API_TLS_CLIENT_CA');
  }
  const cert = readFileSync(certPath);
  const key = readFileSync(keyPath);
  const options: ServerOptions = {
    cert,
    key,
    minVersion: 'TLSv1.2',
  };
  if (clientCaPath !== '') {
    options.ca = readFileSync(clientCaPath);
    options.requestCert = true;
    options.rejectUnauthorized = requireClient;
  }
  return { certPath, keyPath, clientCaPath, requireClient, options };
}
