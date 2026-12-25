# Checklist CRA Annex I — KMBHelp

As of: 17.12.2026 · Result: met / partial / open · Evidence in Git or under `/var/lib/kmbhelp/cra/`.

## Part I — product properties

| No. | Requirement | Result | Evidence |
|---|---|---|---|
| A-01 | No known exploitable vulnerabilities at delivery | partial | `pnpm security:report`; Expo/dev hits separate; prioritize production |
| A-02 | Secure default configuration | partial | no default passwords; TLS templates 1.2/1.3; `SESSION_SECRET` required in prod |
| A-03 | Security updates | partial | GitHub Releases / `version.md`; patch process in `docs/betrieb.md` |
| A-04 | Protection against unauthorized access | met | AD+MFA, roles, IP allowlist admin, shop HMAC |
| A-05 | Confidentiality | met | TLS, secrets outside Git, ticket list only after sign-in, without body |
| A-06 | Integrity | partial | CSRF, Argon2id, WebAuthn; CRA artifacts via ppcseal |
| A-07 | Data minimization | met | public redaction; AI masking; retention periods |
| A-08 | Availability / DoS resistance | partial | rate limits; host firewall is an operations matter |
| A-09 | Small attack surface | partial | only needed services; night watch |
| A-10 | Limit consequences of incidents | partial | separate secrets; security incident process |
| A-11 | Logging of security-relevant operations | met | `login_audit`, `activity_log`, file logs |
| A-12 | Secure deletion / transfer | partial | ticket archive; access-log retention; client-channel notice |

## Part II — vulnerability handling

| No. | Requirement | Result | Evidence |
|---|---|---|---|
| B-01 | Components / SBOM | met | `pnpm cra:evidence` → `sbom.cdx.json` |
| B-02 | Fix vulnerabilities promptly | partial | traffic light in `vulnerability-handling.md`; `sicherheit/bewertungen.toml` |
| B-03 | Regular tests | partial | Vitest/CI; monthly `pnpm security:report` |
| B-04 | Publish fixed vulnerabilities | open | no public `/offen/` page yet |
| B-05 | Coordinated disclosure | met | `SECURITY.md` |
| B-06 | Reporting contact | met | `SECURITY.md` / security.txt template |
| B-07 | Secure update distribution | partial | Git + SHA of the evidence; GitHub |
| B-08 | Updates free of charge with notice | met | Apache-2.0; `version.md` sections |

Open items feed into Phase 12 (hardening / emergency sheet) and into the next CRA evidence round.
