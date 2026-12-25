# CRA — Cyber Resilience Act for KMBHelp

KMBHelp is a **product with digital elements** within the meaning of Regulation (EU) 2024/2847. Manufacturer is Penguin Power Communication (Ing. Wolfgang Preier), see `docs/hersteller.md` and `SECURITY.md`.

This store is the **technical documentation and evidence framework** in Git. Ongoing sealing artifacts and seal evidence are **not** in Git, but under:

| Environment | Directory |
|---|---|
| Production (`kmbhelp`) | `/var/lib/kmbhelp/cra/` |
| Development (Windows) | `%LOCALAPPDATA%\kmbhelp\cra\` |
| Override | `CRA_DIR` |

There are currently **no** public transparency pages.

## Sealed evidence (minimum under CRA)

Only what Annex I / Art. 13 and the technical documentation typically require — no more:

| Artifact | CRA reference | File in the runtime directory |
|---|---|---|
| SBOM (CycloneDX) | Annex I Part II No. 1 | `sbom.cdx.json` |
| Security report | Part II No. 2–3, Art. 13(7) | `sicherheitsreport.md` (+ optional JSON) |
| Vulnerability assessments (VEX precursor) | Part II No. 2, 4 | `bewertungen.toml` |
| Product identity (version, commit, license) | Annex VII, product description | `produkt.json` |
| Technical documentation package | Art. 31 / Annex VII | `technik-dok.hashlist.json` (hashes of the files under `docs/cra/` + `SECURITY.md`) |
| CVD / reporting policy | Part II No. 5–6 | Hash of `SECURITY.md` (already in the hash list) |

Not sealed: ticket data, client data, secrets, raw logs, Expo/dev toolchain noise.

Generate and optionally seal:

```bash
pnpm cra:evidence          # Artefakte schreiben, ohne Seal
pnpm cra:evidence -- --seal  # Hashes an ppc-sealservice senden und Nachweise ablegen
```

Seal client: `@kmbhelp/ppcseal` against `PPCSEAL_URL` (production `https://seals.ppc.at`, local `http://127.0.0.1:8092`). Tenant: `PPCSEAL_CLIENT` + `PPCSEAL_SECRET` (empty placeholder = no send).

## Documents in this folder

| File | Content |
|---|---|
| [risikobewertung.md](risikobewertung.md) | Cybersecurity risk assessment (Art. 13(3)) |
| [checkliste-anhang-i.md](checkliste-anhang-i.md) | Annex I Part I and II with evidence status |
| [vulnerability-handling.md](vulnerability-handling.md) | Vulnerability handling |
| [supportzeitraum.md](supportzeitraum.md) | Support period |
| [technische-dokumentation.md](technische-dokumentation.md) | Index Annex VII |
| [versiegelung.md](versiegelung.md) | What is sealed and why |
| [eu-konformitaetserklaerung.md](eu-konformitaetserklaerung.md) | Draft EU declaration of conformity |

## Related

- `docs/sicherheitsreport.md` — ongoing crypto/dependency report
- `docs/nachtwache.md` — security picture of the app
- `docs/sicherheit.md` — confidentiality and operating rules
- ppc-sealservice API: `POST /v1/hashes`, `GET /v1/nachweis/{hash}`
