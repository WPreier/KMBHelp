/* Copyright 2026 KMB Steuerberatung & Partner GmbH
 * SPDX-License-Identifier: Apache-2.0
 */
(function () {
  function read(name) {
    var parts = document.cookie.split(';');
    for (var i = 0; i < parts.length; i += 1) {
      var trimmed = parts[i].trim();
      var mark = trimmed.indexOf('=');
      if (mark === -1) continue;
      if (trimmed.slice(0, mark) === name) return decodeURIComponent(trimmed.slice(mark + 1));
    }
    return '';
  }
  var supported = {
    de: 1,
    en: 1,
    fr: 1,
    it: 1,
    es: 1,
    pl: 1,
    ro: 1,
    nl: 1,
    hu: 1,
    pt: 1,
    cs: 1,
    sv: 1,
    hr: 1,
    sk: 1,
    fi: 1,
    da: 1,
    lt: 1,
    sl: 1,
    lv: 1,
    et: 1,
  };
  var lang = read('kmbhelp_lang');
  if (!supported[lang]) {
    var candidates = [navigator.language].concat(navigator.languages || []);
    lang = 'en';
    for (var c = 0; c < candidates.length; c += 1) {
      var prefix = String(candidates[c] || '')
        .toLowerCase()
        .split('-')[0];
      if (supported[prefix]) {
        lang = prefix;
        break;
      }
    }
  }
  var theme = read('kmbhelp_theme');
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
})();
