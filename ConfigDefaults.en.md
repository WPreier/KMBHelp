# KMBHelp — Delivery state

This file describes the values with which a fresh installation starts. Credentials of the firm are not here. They live on the respective machine in a file that only the process user can read.

## Sign-in and directory

| Value | Delivery | Meaning |
|---|---|---|
| `LDAPS_URL` | `ldaps://MADC1.kmbcloud.at:636` | The only domain controller. Startup checks exactly this name. |
| `LDAPS_BIND_DN` | empty | Service account. Without bind DN, password, base DN and group DN the directory check stays off and sign-in answers 503. |
| `LDAPS_BIND_PASSWORD` | empty | Never logged and never shown on the configuration page. |
| `LDAPS_BASE_DN` | empty | Search base, at the firm `DC=kmbcloud,DC=at`. |
| `LDAPS_GROUP_DN` | empty | Group `HelpdeskAdmins`. At the firm `CN=HelpdeskAdmins,OU=Sicherheitsgruppen,OU=kmb,DC=kmbcloud,DC=at`. |
| `LDAPS_CA_PEM` or `LDAPS_CA_FILE` | empty | Certificate of MADC1. A leaf certificate is pinned; a CA certificate is used as a trust anchor. |
| `SESSION_SECRET` | empty | In production the API does not start. In development a key applies only for this process. |
| `ADMIN_IP_ALLOWLIST` | empty | An empty list refuses every administration from outside in production. The firm sets `192.168.36.0/24,192.168.191.0/24`. Production accepts only these two networks. In production, loopback is not free without sign-in. In development the local socket remains administrator without sign-in. |
| `ALLOW_TEST_AUTH` | empty | Must not be set in production. |

## Syslog

| Value | Delivery | Meaning |
|---|---|---|
| `SYSLOG_HOST` | `192.168.191.215` | First recipient, as long as the configuration page has not stored another server. |
| `SYSLOG_PORT` | `514` | UDP. |
| `SYSLOG_NAME` | `KMBHelp` | APP-NAME according to RFC 5424. The HOSTNAME of the line remains the machine name. |
| `SYSLOG_FACILITY` | `local0` | Facility. Allowed are `local0` through `local7`. |
| `SYSLOG_UTC_OFFSET` | `+01:00` | Time in the RFC 5424 line. Winter time of the firm. Summer time is `+02:00`. |

Format is RFC 5424. A line starts with `<PRI>1`, then the local time with `SYSLOG_UTC_OFFSET` (delivery `+01:00`, not `Z`), hostname, APP-NAME, three dashes for PROCID, MSGID and STRUCTURED-DATA, and the message in UTF-8 with BOM. PRI is facility times 8 plus severity. For `local0`:

| Category | Severity | PRI |
|---|---|---|
| Informational | 6 | 134 |
| Warning | 4 | 132 |
| Error | 3 | 131 |

`local1` and Error yield 139. Every message from the catalog also goes into the process log. If the message is set to Ignore, it is not raised. Startup checks the servers and raises the related message if the check is not in order. UDP does not confirm receipt. If sending fails, a warning remains in the process log, without sending the same message again via Syslog.

The local admin stores recipient, server name and facility under `/verwaltung/konfiguration`. These values live in `app_setting` under `syslog.host`, `syslog.port`, `syslog.name` and `syslog.facility` and take precedence over the environment variables. The button Syslog testen hands a UDP datagram to the entered address without storing it.

## Messages in the delivery state

All are raised. The local admin can change the category.

| Code | Category | When |
|---|---|---|
| `directory.unreachable` | Error | `MADC1.kmbcloud.at` is unreachable |
| `database.unreachable` | Error | PostgreSQL does not answer |
| `directory.bind_failed` | Error | The service account cannot search |
| `certificate.missing` | Warning | No certificate stored |
| `certificate.expired` | Error | Certificate expired |
| `certificate.expiring` | Warning | Less than 30 days remaining |
| `certificate.mismatch` | Error | Stored certificate and server differ |
| `allowlist.empty` | Warning | No admin address list |
| `session_secret.weak` | Warning | Session key missing or shorter than 16 characters |
| `mail.not_configured` | Warning | Graph mail is incomplete |
| `graph.not_configured` | Warning | Microsoft 365 is incomplete or the sign-in host is unreachable |
| `syslog.unreachable` | Warning | The UDP datagram to the Syslog host was not handed over |
| `webauthn.mismatch` | Warning | Relying party and origin do not match |
| `local_admin.missing` | Warning | There is not exactly one local admin |
| `ai.not_configured` | Informational | No external AI endpoint. Mail review talks to Ollama. Search stays with the sentence from Phase 2 |

## Further checks on the configuration page

Every entry has a short explanation, a field to change it and its own check button. Secrets appear empty. Saving empty leaves the stored value in place. Values without a secret are written by the page to `app_setting` (`config.SCHLÜSSEL`) and to `.env`. Secrets are written only to `secrets.json` and into the running process, never to `.env` and never to Git. A stored value without a secret applies at the next start before the handwritten `.env`. In addition the page checks Node 22, exactly one local admin, `MADC1.kmbcloud.at` port 636, the certificate date, the comparison with the live presented certificate, the Graph values and `login.microsoftonline.com`, the stored Syslog server and the pairing of WebAuthn host and origin. The worker reads the mailbox according to `WORKER_SCHEDULE` when tenant, client, secret and mailbox are set. The check on this page does not fetch a token for that. `PUBLIC_ORIGIN` is the address in the reply and in the calendar. Locally that is `http://127.0.0.1:5173`.

## Mail, calendar and on-call

| Value | Delivery | Meaning |
|---|---|---|
| `GRAPH_TENANT_ID` | empty | Directory ID of the app registration in Entra. |
| `GRAPH_CLIENT_ID` | empty | Application ID of the same registration. |
| `GRAPH_CLIENT_SECRET` | empty | Client secret. Only in `secrets.json`, never in Git. |
| `GRAPH_MAILBOX` | `helpdesk@kmbcloud.at` | Mailbox that the worker reads, and sender of the replies. |
| `PUBLIC_ORIGIN` | `http://127.0.0.1:5173` | Address in reply and calendar. Production: `https://helpdesk.kmbcloud.at`. |
| `ONCALL_EMAIL` | empty | On-call. A P1 mail goes there only if the address is set. |
| `FALLBACK_CATEGORY` | `printer` | Category code after the AI has confirmed the mail as support and no catalog code follows from it. Must exist in the table `category`. |
| `CALENDAR_DEFAULT_MINUTES` | `30` | Appointment duration until Phase 6 delivers an estimate between 5 and 480 minutes. |
| `CALENDAR_DELAY_P1` | `0` | Minutes after creation when a P1 appointment starts. |
| `CALENDAR_DELAY_P2` | `60` | Minutes after creation when a P2 appointment starts. |
| `CALENDAR_DELAY_P3` | `240` | Minutes after creation when a P3 appointment starts. |
| `CRA_DIR` | empty / `/var/lib/kmbhelp/cra` | Storage for CRA evidence and seal proofs. |
| `WORKER_SCHEDULE` | `00:00-08:00=30,08:00-17:00=10,17:00-24:00=30` | Retrieval at Microsoft 365. `0` is a pause. The clock is `SYSLOG_UTC_OFFSET`. |
| `ACCESS_LOG_RETENTION_DAYS` | `90` | After that the review run deletes the IP rows in `access_log`. `activity_log` remains. |
| `SEARCH_AI_PROVIDER` | `grok` | Only the name. Allowed are grok, gemini, deepseek, other. The address is `SEARCH_AI_ENDPOINT`. |
| `INTERNAL_MAIL_DOMAINS` | `kmb-steuerberatung.at,ght.at,koller-rohrschach.at` | Former sender list. Mail review no longer blocks anyone with it. |
| `MAILCHECK_AI_URL` | `http://192.168.191.131:11434` | Local Ollama server. A query waits at most 5 minutes. New host: `docs/ollama-debian.md`. |
| `MAILCHECK_AI_MODEL` | `gemma4:12b` | Local Ollama model. The selection list on KI-Mailtest comes from `MAILCHECK_AI_URL` (`/api/tags`). |
| `MAILCHECK_AI_PROMPT` | delivered SUPPORT/ANTWORT/SPAM text | Query text for mail review and KI-Mailtest. Empty uses the delivery. Do not confuse with `MAIL_AI_PROMPT`. |
| `MAILCHECK_REGELN` | delivered list Action1/Dmarc/… | Pre-rules before the AI. One line `Regular Expression;Zielordner`. If the folder is missing, error in the log and the rule is ignored. |
| `MAIL_AI_PROMPT` | JA/NEIN task | Old task for search/skills. Mail review does not use it. |
| `OPENROUTER_API_KEY` | empty | Secret. Together with `OPENROUTER_MODEL`, mail review goes to OpenRouter instead of Ollama. |
| `OPENROUTER_MODEL` | empty | OpenRouter model ID. Empty or without key: Ollama stays active. |
| `MAIL_ERROR_TO` | `helpdesk@ppc.at` | Recipient of the error mail via Graph when a query takes too long. The mail is sent. |
| `MAIL_SMTP_SERVER` | `127.0.0.1` | Local Postfix. Only this address. |
| `MAIL_SMTP_PORT` | `25` | TCP. |
| `MAIL_SMTP_USER` | empty | User. Empty as long as `MAIL_SMTP_LOGIN` is `none`. |
| `MAIL_SMTP_PASSWD` | empty | Password. Secret, not in Git. Empty when `none`. |
| `MAIL_SMTP_LOGIN` | `none` | `none`, `plain` or `login`. |
| `MAIL_SMTP_TO` | `helpdesk@ppc.at` | Recipient when Graph does not send the error mail or the daily mail. |
| `MAIL_NOTICE_DIGEST` | empty | Daily mail with open warnings. Empty applies in production. `on` everywhere, `off` off. |
| `MAIL_NOTICE_DIGEST_HOUR` | `7` | Hour on the clock `SYSLOG_UTC_OFFSET`. One attempt per day. |
| `ACTIVITY_LOG_FILE` | `%LOCALAPPDATA%\kmbhelp\activity.log` | Page log. In the same directory are `error.log` and `mail.log`. On the server `/var/lib/kmbhelp/`. |
| `SEARCH_AI_ENDPOINT` | empty | https address for search and skill check. Mail review uses `MAILCHECK_AI_URL`. Without EU region, key and DPA no call. |
| `SEARCH_AI_REGION` | empty | Must be recognizable as EU processing. A US region blocks the call. |
| `SEARCH_AI_API_KEY` | empty | Key. Only in `secrets.json`, never in Git. |
| `SEARCH_AI_AVV_REFERENCE` | empty | Reference to the data processing agreement. |
| `SEARCH_AI_AUTO_REPLY_CATEGORIES` | empty | Category codes for automatic closing. Empty never closes automatically. |

The categories themselves are not in this file. They live in `packages/db/src/catalog.ts`, functionally in `docs/ticketkatalog.md`, and `pnpm db:seed` writes them into the table `category`. There is no page for creating categories. `/verwaltung` only assigns existing categories to staff.

## Helpdesk staff

When `/verwaltung` is opened, the API reads the group `HelpdeskAdmins`. The key is the email address, the displayed name the LDAP field `cn`. New members are created. Whoever is active in the database but no longer in the group appears as an error message. The button “Einträge deaktivieren” sets these rows to inactive. Staff are never deleted. The button “AD Lesen” repeats the same reconciliation. If the directory is unreachable, the existing list remains.

## Files

The delivery contains no filled secret file. On this development machine password and certificate live under `%LOCALAPPDATA%\kmbhelp\secrets.json`. The remaining values are in `.env` in the project folder. This file is excluded from Git. Password and certificate do not belong in it, because the project folder lives on Google Drive. In production the intended location is `/etc/kmbhelp/api.env`, mode `0600`, user `kmbhelp`.

## Shop interface

| Value | Delivery | Meaning |
|---|---|---|
| `PARTNER_SHOP_SECRET` | empty | Key for requests from the shop, at least 32 characters. Empty switches `/api/v1/partner/shop` off (503). |
| `PARTNER_SHOP_IP_ALLOWLIST` | empty | Addresses of the shop. Empty blocks the interface (403). |
| `PARTNER_SHOP_WEBHOOK_URL` | empty | Target of notifications to the shop. Empty sends nothing. |
| `PPCSEAL_CLIENT` | empty | Tenant UUID for seals.ppc.at (placeholder). |
| `PPCSEAL_SECRET` | empty | HMAC key hex 64 characters; server file only. |
| `PPCSEAL_URL` | `https://seals.ppc.at` | Local/test: `http://127.0.0.1:8092`. |
| `PARTNER_SHOP_WEBHOOK_SECRET` | empty | Key for notifications to the shop, at least 32 characters, a different value from `PARTNER_SHOP_SECRET`. |
