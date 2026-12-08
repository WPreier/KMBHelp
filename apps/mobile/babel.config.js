// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

export default function babelConfig(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
  };
}
