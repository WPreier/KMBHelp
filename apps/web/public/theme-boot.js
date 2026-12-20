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
  var lang = read('kmbhelp_lang');
  if (lang !== 'de' && lang !== 'en') {
    lang = (navigator.language || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'de';
  }
  var theme = read('kmbhelp_theme');
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
})();
