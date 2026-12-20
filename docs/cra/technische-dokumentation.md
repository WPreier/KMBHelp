# Technische Dokumentation (Anhang VII) — Index

Die technische Dokumentation für KMBHelp besteht aus den folgenden Teilen. Hashes des Pakets werden mit `pnpm cra:evidence` gebildet und können mit ppc-sealservice versiegelt werden.

| Anhang-VII-Thema | Ablage |
|---|---|
| Allgemeine Beschreibung, Zweck | `docs/prompt.md`, `README.md`, `docs/hersteller.md` |
| Design / Architektur | `docs/stack-entscheidung.md`, `docs/stack-bruch.md`, `docs/bibliothek-update.md`, `docs/schnittstellen.md`, `docs/auslieferung-seda.md`, `docs/betriebsskizze.drawio` |
| Risikobewertung | [risikobewertung.md](risikobewertung.md) |
| Umsetzung Anhang I | [checkliste-anhang-i.md](checkliste-anhang-i.md) |
| Schwachstellenprozesse | [vulnerability-handling.md](vulnerability-handling.md), `SECURITY.md` |
| SBOM | Laufartefakt `sbom.cdx.json` unter `CRA_DIR` |
| Tests / Verifikation | Vitest, Playwright; `docs/status.md` |
| Supportzeitraum | [supportzeitraum.md](supportzeitraum.md) |
| Konformitätserklärung | [eu-konformitaetserklaerung.md](eu-konformitaetserklaerung.md) (Entwurf) |
| Sicherheitsbild Betrieb | `docs/nachtwache.md`, `docs/sicherheitsreport.md` |

Die laufende, versiegelte Momentaufnahme liegt unter `/var/lib/kmbhelp/cra/` (nicht im Git).
