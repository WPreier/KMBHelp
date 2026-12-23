# Prüfliste CRA Anhang I — KMBHelp

Stand: 17.12.2026 · Ergebnis: erfüllt / teilweise / offen · Belege in Git oder unter `/var/lib/kmbhelp/cra/`.

## Teil I — Produkteigenschaften

| Nr. | Anforderung | Ergebnis | Beleg |
|---|---|---|---|
| A-01 | Keine bekannten ausnutzbaren Schwachstellen bei Auslieferung | teilweise | `pnpm security:report`; Expo/Dev-Treffer getrennt; Produktion priorisieren |
| A-02 | Sichere Grundeinstellung | teilweise | keine Default-Passwörter; TLS-Vorlagen 1.2/1.3; `SESSION_SECRET` Pflicht in Prod |
| A-03 | Sicherheitsupdates | teilweise | GitHub Releases / `version.md`; Patchprozess in `docs/betrieb.md` |
| A-04 | Schutz vor unbefugtem Zugriff | erfüllt | AD+MFA, Rollen, IP-Allowlist Admin, Shop-HMAC |
| A-05 | Vertraulichkeit | erfüllt | TLS, Secrets außerhalb Git, Ticketliste erst nach Anmeldung, ohne Body |
| A-06 | Integrität | teilweise | CSRF, Argon2id, WebAuthn; CRA-Artefakte via ppcseal |
| A-07 | Datenminimierung | erfüllt | öffentliche Redaktion; KI-Maskierung; Aufbewahrungsfristen |
| A-08 | Verfügbarkeit / DoS-Resistenz | teilweise | Rate-Limits; Host-Firewall Betriebssache |
| A-09 | Angriffsfläche klein | teilweise | nur benötigte Dienste; Nachtwache |
| A-10 | Folgen von Vorfällen begrenzen | teilweise | getrennte Secrets; Prozess Sicherheitsvorfall |
| A-11 | Protokollierung sicherheitsrelevanter Vorgänge | erfüllt | `login_audit`, `activity_log`, Dateilogs |
| A-12 | Sicheres Löschen / Übertragen | teilweise | Ticketarchiv; Access-Log-Retention; Mandantenkanal-Hinweis |

## Teil II — Schwachstellenbehandlung

| Nr. | Anforderung | Ergebnis | Beleg |
|---|---|---|---|
| B-01 | Komponenten / SBOM | erfüllt | `pnpm cra:evidence` → `sbom.cdx.json` |
| B-02 | Schwachstellen zeitnah beheben | teilweise | Ampel in `vulnerability-handling.md`; `sicherheit/bewertungen.toml` |
| B-03 | Regelmäßige Tests | teilweise | Vitest/CI; monatlich `pnpm security:report` |
| B-04 | Behobene Schwachstellen veröffentlichen | offen | noch keine öffentliche `/offen/`-Seite |
| B-05 | Koordinierte Offenlegung | erfüllt | `SECURITY.md` |
| B-06 | Meldekontakt | erfüllt | `SECURITY.md` / security.txt-Vorlage |
| B-07 | Sichere Update-Verteilung | teilweise | Git + SHA der Evidence; GitHub |
| B-08 | Updates kostenlos mit Hinweis | erfüllt | Apache-2.0; `version.md`-Abschnitte |

Offene Punkte fließen in Phase 12 (Härtung / Notfallblatt) und in die nächste CRA-Evidence-Runde.
