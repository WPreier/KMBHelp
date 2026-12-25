# Security report and crypto migration

This page describes which cryptographic methods KMBHelp itself uses, where RSA and ECDSA still occur, what the migration path looks like, and how a report on own code and dependencies is produced at any time. Binding rules remain in `docs/sicherheit.md`. The live security picture is in `docs/nachtwache.md`.

## Generate the report

On the workstation, in the project root:

```bash
pnpm security:report
```

The script `scripts/security-report.mjs` writes:

1. Inventory of own algorithms and libraries
2. `pnpm audit` (JSON and short form)
3. `pnpm outdated -r` (short form)
4. a Markdown file under `%LOCALAPPDATA%\kmbhelp\security-reports\` (Windows) or `/var/lib/kmbhelp/security-reports/` if writable there, otherwise `./security-reports/`

The report files do not belong in Git (see `.gitignore`). For the firm the generated Markdown file plus the fixed sections in this documentation are enough.

Additionally, without the script:

```bash
pnpm audit
pnpm outdated -r
```

## Own crypto inventory (state of the review)

| Place | Method | Assessment | Note |
|---|---|---|---|
| Local admin password `apps/api/src/passwords.ts` | Argon2id (memory 19456, time 2, parallelism 1) | current | Keep. Increase parameters only after a load test. |
| TOTP `apps/api/src/totp.ts` | New secrets HMAC-**SHA-256**; verification accepts SHA-256 and SHA-1, 6 digits, 30 s | transition | Existing SHA-1 entries remain valid until the user scans the QR code again. |
| TOTP secret at rest | AES-256-GCM, key = SHA-256(`SESSION_SECRET`) | good, improvable | Later switch key derivation to HKDF-SHA-256 (without breaking the format of ciphertexts with a version byte). |
| Passkey WebAuthn `@simplewebauthn/*` | Authenticator chooses among others **ES256** (ECDSA P-256), **RS256** (RSA), **Ed25519** | mixed | Registration prefers Ed25519, then ES256, then RS256. See migration path. |
| Token/input hashes | SHA-256 | ok | Fingerprint only, not a password substitute. |
| Shop partner API | HMAC-SHA-256 (request + webhook) | current | No RSA; keys separate (`PARTNER_SHOP_SECRET` / `PARTNER_SHOP_WEBHOOK_SECRET`). |
| CRA sealing | HMAC-SHA-256 to `ppc-sealservice` (`@kmbhelp/ppcseal`) | current | Hashes only; see `docs/cra/versiegelung.md`. |
| Random | `node:crypto` `randomBytes` | ok | |
| LDAPS | TLS of the Node/OpenSSL stack + CA file `madc1.crt` | depends on the host | The domain-controller certificate may still be RSA; that is controlled by the domain, not by KMBHelp code. |
| HTTPS in front of the app | On `kmbhelp` SeDat with the certificate from secure-acme-dns; otherwise nginx/Apache + `/etc/kmbhelp/tls/` | depends on the host | SeDat certificate needs SAN `helpdesk.kmbcloud.at`. The API does not terminate TLS. nginx/Apache templates: TLS 1.2/1.3. |
| SSH deploy | Ed25519 key (operations) | current | Do not plan an RSA SSH key for helpdesk operations. |

**Not in application code:** own RSA encryption, own ECDSA signatures, MD5, DES, 3DES, RC4.

## RSA and ECDSA — migration path

### 1. WebAuthn / passkeys (RSA RS256, ECDSA ES256)

Today the library accepts usual authenticator algorithms. Many platform authenticators deliver ES256; older ones and some security keys deliver RS256 (RSA). Ed25519 is the preferred classical successor without RSA.

**Path:**

1. **Immediately (code):** At registration set `supportedAlgorithmIDs` in the order **-8 (Ed25519), -7 (ES256), -257 (RS256)**. New passkeys prefer Ed25519/ES256; existing RS256 credentials remain valid.
2. **Operations:** Create new devices with Windows Hello / current authenticators; re-register old passkeys gradually (MFA reset by the local admin).
3. **Later (post-quantum):** As soon as WebAuthn/CTAP and `@simplewebauthn` offer standardized PQ algorithms (e.g. ML-DSA), rank these **before** ES256/RS256, dual-stack for a transition period, then strike RS256 and weak ECDSA curves from the allowlist. Until then no home-built PQ protocol.

### 2. TOTP with HMAC-SHA-1

Authenticator apps and `otpauth://` URLs expect SHA-1 by default. That is not the same as RSA signatures, but undesirable in the long term.

**Path:**

1. Existing secrets remain verifiable: the API tests SHA-256 and SHA-1.
2. New secrets carry `algorithm=SHA256` in the `otpauth` URI and HMAC-SHA-256 on the server.
3. Whoever still uses SHA-1 scans the QR code again after an MFA reset. SHA-1 is switched off when no old entries remain.

### 3. TLS certificates (often still RSA)

Server certificates from Let's Encrypt can be RSA or ECDSA. The application code does not sign with RSA; the web server does at the TLS handshake certificate chain.

**Path:**

1. nginx/Apache template: only TLS 1.2 and 1.3, modern ciphers (ECDHE, AEAD); see `infra/nginx/helpdesk.conf`.
2. With Certbot/internal CA prefer ECDSA P-256 or Ed25519 certificate as soon as all clients can do that.
3. RSA certificates only as a transition, documentation in operations.

### 4. Domain-controller certificate (LDAPS)

Remains a matter of the domain. KMBHelp checks only validity and chain. Migration to more modern certificates there, not in this app.

## Dependencies — care and report

Production-near direct dependencies (excerpt):

| Package | Role | Care / direction |
|---|---|---|
| `argon2` | Password hash | 0.45.3 (current) |
| `@simplewebauthn/server` / `browser` | Passkeys | 14.2.x |
| `fastify` | API | 5.12.10 |
| `drizzle-orm` | SQL | ≥ 0.45.4 (identifier injection fixed) |
| `zod` | Validation | 3.25.76 deliberately; Zod 4 is a major migration |
| `ldapts` | LDAPS | 9.3.6 |
| `pg` | PostgreSQL driver | 8.23.1 |
| `expo` / React Native | Mobile | SDK 54 with 54.0.38 / RN 0.81.5; plan SDK 55–58 separately |
| `vite` / `vitest` / `eslint` | Web build and development | Vite 8.4.4, Vitest 5.1.2, ESLint 10.17.0 |

Many `pnpm audit` hits hang on the **Expo toolchain** (`tar`, `ws`, `postcss`, `node-forge`). For the security report of **production**, first assess direct dependencies of `apps/api`, `apps/web`, `apps/worker`, `packages/*`; list mobile and dev separately.

### Library state 20.12.2026

Direct dependencies are pulled to the newest state of the same major line, insofar as typecheck, tests and the fixed stack allow that. The plan for the held majors is in `docs/bibliothek-update.md`, the version fences to be lifted in `docs/stack-bruch.md`.

| Line | State | Reason |
|---|---|---|
| Zod 3 | 3.25.76 | Zod 4 changes schema APIs; migration is its own assignment |
| TypeScript | 5.9.3 | Expo SDK 54 requires `^5`; typescript-eslint 8 does not yet carry TypeScript 7 |
| `@types/node` | 22.20.8 | Runtime is Node 22 |
| Expo / React Native | 54 / 0.81.5 | SDK jump 55–58 is its own mobile assignment |
| React in the app | 19.1.0 | held by Expo SDK 54; the website uses 19.3.1 |

`pnpm.overrides` in the root `package.json` raises `cross-spawn` to at least 7.1.2 (advisory GHSA-ghv9-86vm-4v8m). ESLint 10 requires `tsconfigRootDir` and reports useless assignments (`no-useless-assignment`).

## Recommended immediate measures (after this review)

1. ~~Raise `drizzle-orm` to a released version ≥ 0.45.2 and run tests.~~ Done: `drizzle-orm` ^0.45.4 in `apps/api` and `packages/db`.
2. ~~`@simplewebauthn/*` to the current 14.x patch.~~ Done: server 14.2.1, browser 14.2.0.
3. ~~Set WebAuthn algorithm order Ed25519 → ES256 → RS256 in code.~~ Done in `apps/api/src/phase3.ts`.
4. ~~Extend nginx/Apache template with TLS 1.2/1.3 and modern ciphers.~~ Done in `infra/nginx/helpdesk.conf` and `infra/apache/helpdesk.conf` (server reload after deploy).
5. Put `pnpm security:report` on the operations calendar (e.g. monthly) and before every server update.

## What the report does not replace

No substitute for a penetration test, DPA of the AI providers or the organizational points in `docs/sicherheit.md`. No client data and no secrets in the report files.
