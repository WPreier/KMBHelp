# Technical documentation (Annex VII) — index

The technical documentation for KMBHelp consists of the following parts. Hashes of the package are formed with `pnpm cra:evidence` and can be sealed with ppc-sealservice.

| Annex VII topic | Location |
|---|---|
| General description, purpose | `docs/prompt.md`, `README.md`, `docs/hersteller.md` |
| Design / architecture | `docs/stack-entscheidung.md`, `docs/stack-bruch.md`, `docs/bibliothek-update.md`, `docs/schnittstellen.md`, `docs/auslieferung-seda.md`, `docs/betriebsskizze.drawio` |
| Risk assessment | [risikobewertung.md](risikobewertung.md) |
| Implementation of Annex I | [checkliste-anhang-i.md](checkliste-anhang-i.md) |
| Vulnerability processes | [vulnerability-handling.md](vulnerability-handling.md), `SECURITY.md` |
| SBOM | Runtime artifact `sbom.cdx.json` under `CRA_DIR` |
| Tests / verification | Vitest, Playwright; `docs/status.md` |
| Support period | [supportzeitraum.md](supportzeitraum.md) |
| Declaration of conformity | [eu-konformitaetserklaerung.md](eu-konformitaetserklaerung.md) (draft) |
| Security picture of operations | `docs/nachtwache.md`, `docs/sicherheitsreport.md` |

The ongoing sealed snapshot is under `/var/lib/kmbhelp/cra/` (not in Git).
