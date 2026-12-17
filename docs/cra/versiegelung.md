# Versiegelung mit ppc-sealservice

## Vorschlag (verbindlich für KMBHelp)

CRA verlangt nachweisbare, nicht heimlich änderbare Aufzeichnungen zu Komponenten, Schwachstellenbehandlung und technischer Dokumentation — nicht die Versiegelung jedes Tickets.

Deshalb versiegelt KMBHelp **nur**:

1. **SBOM** (CycloneDX) — Anhang I Teil II Nr. 1  
2. **Sicherheitsbericht** der Evidence-Runde — Art. 13 Abs. 7 / Teil II Nr. 2–3  
3. **bewertungen.toml** — Bewertungsstand für VEX  
4. **produkt.json** — Fassung, Commit, Lizenzkennzeichnung  
5. **Hashliste der technischen Dokumentation** (`docs/cra/*`, `SECURITY.md`) — Anhang VII  

Jeder Artefakt-Hash geht an `POST /v1/hashes` (Bezug z. B. `kmbhelp-cra-<fassung>`). Der Nachweis kommt nach dem Checkpoint von `GET /v1/nachweis/{hash}` und liegt unter `CRA_DIR/nachweis/`.

## Nicht versiegelt

Mandantendaten, Tickettexte, Session-Secrets, Roh-`pnpm audit`-JSON mit internen Pfaden (der bereinigte Markdown-Report reicht), Dev-only-Noise.

## Client

`@kmbhelp/ppcseal` · Konfiguration `PPCSEAL_URL`, `PPCSEAL_CLIENT`, `PPCSEAL_SECRET` · API wie `ppc-sealservice` docs/api.md.
