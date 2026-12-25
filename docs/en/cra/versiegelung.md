# Sealing with ppc-sealservice

## Proposal (binding for KMBHelp)

CRA requires demonstrable records of components, vulnerability handling, and technical documentation that cannot be changed in secret — not the sealing of every ticket.

Therefore KMBHelp seals **only**:

1. **SBOM** (CycloneDX) — Annex I Part II No. 1  
2. **Security report** of the evidence round — Art. 13(7) / Part II No. 2–3  
3. **bewertungen.toml** — assessment state for VEX  
4. **produkt.json** — version, commit, license marking  
5. **Hash list of the technical documentation** (`docs/cra/*`, `SECURITY.md`) — Annex VII  

Each artifact hash goes to `POST /v1/hashes` (reference e.g. `kmbhelp-cra-<fassung>`). The evidence comes after the checkpoint from `GET /v1/nachweis/{hash}` and is stored under `CRA_DIR/nachweis/`.

## Not sealed

Client data, ticket texts, session secrets, raw `pnpm audit` JSON with internal paths (the cleaned Markdown report is enough), dev-only noise.

## Client

`@kmbhelp/ppcseal` · Configuration `PPCSEAL_URL`, `PPCSEAL_CLIENT`, `PPCSEAL_SECRET` · API as in `ppc-sealservice` docs/api.md.
