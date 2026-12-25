# Cybersecurity risk assessment — KMBHelp

As of: 17.12.2026 · Regulation (EU) 2024/2847 Art. 13(3) · Product: KMBHelp

## Product and intended use

KMBHelp is a helpdesk for a tax advisory firm: tickets (web, app, mail), staff sign-in (AD + MFA), knowledge articles, dashboard, partner shop API. Operation behind SeDat on `kmbhelp`, otherwise behind nginx/Apache (`helpdesk.kmbcloud.at`), data in PostgreSQL.

**Assets to protect:** ticket contents (may contain client data), sessions, AD credentials (transient only), Graph/AI access, shop partner secrets, audit/activity logs.

**Environment:** trusted firm LAN; public ticket list without description; admin only from allowed networks or localhost socket.

## Material risks (short)

| Risk | Impact | Controls (current) | Residual |
|---|---|---|---|
| Unauthorized access to ticket texts | Confidentiality / DSGVO | Session, CSRF, roles, work list only after sign-in | medium |
| Credential theft / session hijacking | Admin access | Argon2id, WebAuthn/TOTP, HttpOnly cookie, rate limit | low–medium |
| Supply chain / known CVEs in dependencies | RCE / data exfiltration | `pnpm security:report`, drizzle ≥ 0.45.4, CRA evidence | medium |
| Tampering with audit evidence | missing accountability | append-only events; seal for CRA artifacts | low |
| AI/mail leakage | data to third parties | masking, EU/local Ollama path, AVV required | medium |
| Shop API abuse | ticket spam / status forgery | HMAC, nonce, IP allowlist | low |

## Annex I — applicability

All items of Part I No. 2 and Part II are treated as **applicable**, because KMBHelp is operated networked, receives updates, and includes third-party components. No “not networked” exception.

How the requirements are implemented is in [checkliste-anhang-i.md](checkliste-anhang-i.md). The assessment is updated on releases and on material architecture changes.
