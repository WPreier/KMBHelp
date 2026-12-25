# Version

Current state: **V 0.4.43**

| | |
|---|---|
| Date | 25.12.2026 |
| Commit | this state, branch `main` |
| Branch | `main` |
| File on the server | `/opt/kmbhelp/version.md` |

## Counting

The release is written `V 0.1.1`. The three places are major, minor and patch.

| Place | Name | When it increases |
|---|---|---|
| 0 | Major | Only when the customer actually works with KMBHelp. |
| 4 | Minor | Only when Wolfgang says so explicitly. On 07.11.2026 minor 2, on 26.11.2026 minor 3, on 08.12.2026 minor 4. |
| 41 | Patch | On every update that comes onto the server `kmbhelp`. The patch number continues and does not start again at 0. |

An update is a commit that is deployed to `kmbhelp`. In the same commit the new section is in this file. The next change will be **V 0.4.44**. The minor place stays 4 until Wolfgang releases a further minor. The major place stays 0 until the customer works with it. The first major after that is named **V 1.0.0**.

Only this file is counted. The `version` in `package.json` stays `0.0.0` and is not a customer release.

## Changes

### V 0.4.43 — 25.12.2026

The UI speaks the living EU languages with more than one million native speakers, without Greek and Bulgarian. The header has a select list. Without a choice the client language applies, otherwise English. German documents stay; English versions sit beside them. The API returns the same error texts in these languages, with English as the fallback. The steps are in `docs/i18n.md` and `docs/en/i18n.md`.

### V 0.4.42 — 25.12.2026

`kmbhelp-web` and the API read the PROXY preamble and then the HTTP request, even when both together in the first packet are longer than 512 bytes. A browser with the usual headers otherwise received 502 from SeDat, while a short `curl` returned 200.

### V 0.4.41 — 24.12.2026

`kmbhelp-web` listens on `127.0.0.1:8005`. Port 8004 stays with Seda. The server is named `kmbhelp.kmbcloud.at`, the application `helpdesk.kmbcloud.at`.

### V 0.4.40 — 24.12.2026

`kmbhelp-web` reads the PROXY preamble v1 and v2 from SeDat and then serves the built page. Without this evaluation Node answers the preamble with 400. On `kmbhelp` Seda occupies `127.0.0.1:8004` and `127.0.0.1:8005`. `kmbhelp-web` needs a free loopback port; SeDat `/` points to the same port.

### V 0.4.39 — 24.12.2026

`kmbhelp-web` listens on `127.0.0.1:8005`. Port 8004 stays with Seda. SeDat `/` for `helpdesk.kmbcloud.at` points to `kmbhelp-web`.

### V 0.4.38 — 24.12.2026

`kmbhelp-web` serves the built page on `127.0.0.1:8004` and returns `index.html` for `/anmelden`, `/ticket/…` and the other React paths. New TOTP secrets use SHA-256; verification still accepts SHA-1. The emergency sheet is in `docs/notfallblatt.md`. The texts on public list and localhost without sign-in in production are updated. The public name is `helpdesk.kmbcloud.at`. Seal tenant and API TLS remain open until the access is there.

### V 0.4.37 — 23.12.2026

The ticket list and the list of closed tickets exist only after a real sign-in. The local socket does not count for that. Without a session `GET /api/v1/tickets/public` and `GET /api/v1/tickets/closed` answer with 401. Creating a ticket remains possible without sign-in. Production accepts only visitors from `192.168.36.0/24` and `192.168.191.0/24`. Other addresses receive 403. In production, loopback does not open administration without sign-in. The visitor address remains PROXY, otherwise the trusted proxy header. SeDat and Seda on the server are not rewritten by this state.

### V 0.4.36 — 20.12.2026

MCP and shop become peers in one file. Production `/etc/kmbhelp/peers.json`, workstation `%LOCALAPPDATA%\kmbhelp\peers.json`. Each peer has its own key, an allowlist and a scope. `pnpm peers:convert` takes over `MCP_SERVICE_TOKEN` and the shop values, does not overwrite an existing file and does not print secrets. As long as the file is missing, the previous individual values apply. The API can load TLS and a client certificate. Without certificate files the internal path remains HTTP. The internal CA requires a client certificate; this certificate is not present here. SeDat and Seda on the server are not rewritten by this state.

### V 0.4.35 — 20.12.2026

Templates for delivering `helpdesk.kmbcloud.at` via SeDat and Seda, described in `docs/auslieferung-seda.md`. The API reads PROXY v1 and v2 from its own proxy and takes the visitor address from it. Language and appearance start from `/theme-boot.js` so that the SeDat policy `script-src 'self'` applies. The live certificate at that time did not yet contain `helpdesk.kmbcloud.at`. The API does not need its own certificate. The public switch waits for the SAN and for an SPA fallback in Seda. nginx and Apache remain the templates for a dedicated installation. The plans `docs/stack-bruch.md` and `docs/bibliothek-update.md` are stored as well.

### V 0.4.34 — 20.12.2026

Libraries to the current state of the same major line. Production: Fastify 5.12.10, Argon2 0.45.3, `@simplewebauthn/*` 14.2.x, ldapts 9.3.6, pg 8.23.1, React 19.3.1 (web), React Router 7.18.8. Development: Vite 8.4.4, Vitest 5.1.2, ESLint 10.17.0, jsdom 31.3.0, Playwright 1.66.1. Expo stays SDK 54 with the latest 54 patches. Deliberately held: Zod 3.25.76 (Zod 4 would be a schema migration), TypeScript 5.9.3 (Expo 54 and typescript-eslint), `@types/node` 22 (runtime Node 22), Expo 55–58. `pnpm.overrides` sets `cross-spawn` to ≥ 7.1.2. ESLint 10 checks useless assignments; affected places are adjusted. The API tests run one after another because they share the same database.

### V 0.4.33 — 17.12.2026

CRA for KMBHelp as a product with digital elements: `docs/cra/`, `SECURITY.md`, `@kmbhelp/ppcseal`, `pnpm cra:evidence` (storage `/var/lib/kmbhelp/cra/`). Sealing via ppc-sealservice with placeholders `PPCSEAL_*`.

### V 0.4.32 — 09.12.2026

Security report and crypto migration: `docs/sicherheitsreport.md`, `pnpm security:report`. WebAuthn prefers Ed25519, then ES256, then RS256. nginx/Apache templates only TLS 1.2/1.3. `drizzle-orm` to ^0.45.4.

### V 0.4.31 — 09.12.2026

Shop interface `/api/v1/partner/shop` (section 19 in `docs/schnittstellen.md`): tickets from the shop with signature and idempotency, automatic close via `PATCH` as done, notifications to the shop via the worker. New tables `partner_ticket_ref`, `partner_nonce`, `partner_outbox` (migration 0019), categories of the Shop group, configuration `PARTNER_SHOP_*`. In detail in `docs/shop-schnittstelle.md`. Co-author of the interface: Claude (Anthropic). The mail worker has no lunch pause; the test now follows `WORKER_SCHEDULE`. Five lint errors (unused code) removed.

### V 0.4.30 — 08.12.2026

Manufacturer and authors: Ing. Wolfgang Preier (Penguin Power Communication, Sportplatzgasse 3, 7441 Pilgersdorf, https://ppc.at, preier@ppc.at, +43 664 8585826) and co-author Auto (Cursor Composer). Stated in `NOTICE`, `docs/hersteller.md`, `docs/lizenz.md`, README and the `package.json` files.

### V 0.4.29 — 08.12.2026

Minor 4: KMBHelp is licensed under the Apache License 2.0. `LICENSE`, `NOTICE`, `docs/lizenz.md`, `license` in the `package.json` files and SPDX headers in the source files.

### V 0.3.28 — 26.11.2026

Minor 3: Pre-rules `MAILCHECK_REGELN` move mails into subfolders before the AI. New MAILCHECK prompt. SUPPORT and ANTWORT go to tickets, everything else to Junk Email. ANTWORT attaches to the TICKET-ID; if it is missing or the ticket is closed, a new ticket is created. Every mail move is in `mail.log`.

### V 0.2.27 — 20.11.2026

On the ticket page the original report remains unchangeable; handling and mail replies live in `working_markdown`. Confirmation boxes sit at the trigger, with the text at the top and Yes/No side by side.

### V 0.2.26 — 16.11.2026

`mail.log`: Graph/message ID removed. After the response time stands `http=200` or `http=fehler` or the status code; for individual mails sender, date/time and subject.

### V 0.2.25 — 15.11.2026

Guide `docs/ollama-debian.md`: Debian host with Ollama, models `gemma4:12b` and `qwen3.8:27b`, LAN bind and connection via `MAILCHECK_AI_URL` / `MAILCHECK_AI_MODEL` in the KMBHelp configuration.

### V 0.2.24 — 15.11.2026

KI-Mailtest fetches the local models from Ollama under `MAILCHECK_AI_URL` (`/api/tags`). The query text remains `MAILCHECK_AI_PROMPT`; `MAIL_AI_PROMPT` is only the old JA/NEIN task for search. Duplicate configuration entry in `ConfigDefaults.md` removed. Any installed Ollama names can be stored.

### V 0.2.23 — 15.11.2026

KI-Mailtest: checkbox to the right of the text, local model and OpenRouter dropdown (text-optimized, cost per million input tokens, cache once a day). Query text storable as `MAILCHECK_AI_PROMPT`, new SUPPORT/ANTWORT/SPAM default text. OpenRouter HTTP 429 is reported as a rate limit instead of “Ollama unreachable”.

### V 0.2.22 — 14.11.2026

Helpdesk mailbox: sender narrower, date `dd.MM HH:mm`, text column wider with up to 800 characters preview. OpenRouter as an alternative to Ollama via `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`. The worker fetches unread mails individually afterwards so that Graph does not shorten the text in the list response; at most 5000 characters still go to the AI.

### V 0.2.21 — 13.11.2026

`WORKER_SCHEDULE` delivery without lunch pause: 00:00–08:00 every 30 minutes, 08:00–17:00 every 10 minutes, 17:00–24:00 every 30 minutes. The reply draft to the reporter carries the subject KMBHelp Ticket with code and short subject, the defined text and the original mail as `original.eml`. The same file sits on the ticket and is downloadable. KI-Mailtest from the mailbox opens on the same page.

### V 0.2.20 — 13.11.2026

The AI interface runs at most one job at a time; API and worker wait in a shared queue. `MAILCHECK_AI_ACTIVE` switches automatic mail check on and off; the checkbox on KI-Mailtest stores the value immediately. Released models are `gemma4:12b` (delivery), `gemma4:26b` and `qwen3.8:27b`. Unread mails of a cycle are checked one after another. nginx/Apache need timeouts of at least 360 seconds under `/api/` for KI-Mailtest.
### V 0.2.19 — 13.11.2026

Helpdesk mailbox shows detailed Graph errors, wait cursor and reload. Mail review now answers only with SUPPORT, ANTWORT or SPAM; importance is P1 very important, P2 important, P3 when convenient, P4 unclassified. At most 5000 characters of the mail go to the AI. KI-Mailtest has model selection with a check at the Ollama server and stores `MAILCHECK_AI_MODEL`. Possible models: `qwen2.5:7b`, `gemma3:4b`, `gemma4:12b`, `gemma4:26b`, `qwen3.8:27b`. Outlook drag-and-drop takes over the mail text. Priority label P2 means important. Documentation and operations sketch are adjusted.
### V 0.2.18 — 13.11.2026

The UI follows the design language Leitstand firmly. The sidebar shows the helpdesk mark, the active page and hover. Ticket erfassen is the start page and is first in the menu. Open tickets have fixed columns without age; the checkbox is named offen. Date is `dd.MM.yyyy`. IBM Plex Sans lives locally under `apps/web/public/fonts/`. The large title and the subtitle under the header are omitted.

### V 0.2.17 — 11.11.2026

`mail_lesson` may store the outcome `ignored`. Mails that do not become a ticket are therefore not checked again on every run and no longer write an error. `mail.log` names sender, recipient, subject and the result in German, without message ID. `activity.log` names the page in German and omits the address at the end of the line.

### V 0.2.16 — 10.11.2026

The M button is on the left between staff and the selection list. Only an administrator changes this list, and only after the confirmation. The mail to the new staff member is sent and names ticket number, category, subject, description, reporter, data, priority and the link. Priority is a selection list for administrators and signed-in staff, with a confirmation and immediate save. The history is under the file list. The format bar shows line icons.

### V 0.2.15 — 10.11.2026

The worker on the development machine reads the helpdesk mailbox and leaves the mails in place. On kmbhelp a mail recognized as a ticket is moved after processing into the Tickets subfolder. Other mails stay unread. On the ticket page the field is named Beschreibung, shows three lines, and below that is the history of date, handler and text. PDF and CSV contain the complete ticket. The history lives in `ticket_history` and is append-only.

### V 0.2.14 — 08.11.2026

In the helpdesk mailbox an unread message shows G on a dark background and a read message U on a light background. The button continues to toggle the state. On KI-Mailtest the mouse pointer becomes a wait cursor during the check and then returns to normal.

### V 0.2.13 — 08.11.2026

The helpdesk mailbox shows the entire inbox, read and unread. Unread rows are bold. More than 500 messages show the newest 500. The unmasked mail text is only in the individual check, not in the list. `docs/nachtwache.md` describes what the app locks and where further improvement is still needed. `docs/handlauf.md` describes where work can become smoother, including Teams, Slack, wiki, Obsidian and a search on the web. Neither is built in as a function yet. The worker still reads only unread messages.

### V 0.2.12 — 07.11.2026

Phase 11 is complete. Phase 12 hardens the app and checks it in operation. The services are on the Tests page. KI-Mailtest checks an email with the same Ollama interface as the worker and states the duration in seconds. The helpdesk mailbox shows unread messages with the fields of the AI check. T opens the mail test, U/G sets read or unread. Both are for administrators only.

### V 0.1.11 — 07.11.2026

`.env.example` and `infra/kmbhelp.env.example` name every current configuration key. Secrets stay empty. The workstation template uses `127.0.0.1` and `http://127.0.0.1:5173`. The server template uses the internal address and `https://helpdesk.kmbcloud.at`. The real files `.env` and `/etc/kmbhelp/kmbhelp.env` are not replaced.

### V 0.1.10 — 07.11.2026

The services are at the start of the configuration. The T button checks the respective service immediately. The Syslog server and Local SMTP blocks are removed there. After sign-in the page names role and email; below that is Abmelden. The QR code and the readable code belong to the signed-in account. The passkey field uses the email above. Teste Passkey jetzt checks the number. Sign-in, check and sign-out go to the log and via Syslog. `LOG_ROTATE_DAYS` renames the log files every 30 days.

### V 0.1.9 — 07.11.2026

The sign-in page no longer names the long note on domains and ticket rights. The passkey sentence says Windows account. The QR code is under the button Mit Passkey anmelden.

### V 0.1.8 — 07.11.2026

Every account from `EMAIL_AUTH_DOMAINS` signs in with the Active Directory password. The group helpdesk or HelpdeskAdmins is administrator and sees all tickets. Other accounts are users, see only their own tickets and cannot close them. Mails to the staff member name “Ausgelöst durch” and the name. The cookie is valid for 30 days and is renewed when it is older than one day. Sign-out deletes cookie and session. Without sign-in only the sign-in page remains. A QR code opens passkey sign-in after the account has signed in once.

### V 0.1.7 — 07.11.2026

On the ticket page the checkbox is without a label and at normal size to the left of PDF erstellen. If it is set, the hint is “Setze Ticket inaktiv”, otherwise “Aktiviere Ticket”. The Index link is removed from this page.

### V 0.1.6 — 07.11.2026

The menu is named Dashboard, Ticket erfassen, Meine offenen Tickets, Alle offenen Tickets, Abgeschlossene Tickets. Meine offenen Tickets shows only the open tickets of the signed-in helpdesk account. Ticket abschließen saves first and asks whether the ticket should be closed. The checkbox Ticket offen sets active or inactive immediately in the database.

### V 0.1.5 — 06.11.2026

Staff selection reads the active helpdesk accounts from the database and not from Active Directory. On the ticket page a change stores only this address and sends the transfer mail to the new staff member. The M button sends the same follow-up question as the list. PDF erstellen downloads the same PDF as close, without closing the ticket. Discard reloads the text. The wiki buttons explain themselves on hover. The Index link opens the archive page.

### V 0.1.4 — 06.11.2026

Every ticket stores the email address of the staff member. It is in the open and closed lists, at capture and at change. If an assignment is missing, `helpdesk@kmbcloud.at` is shown.

### V 0.1.3 — 06.11.2026

Attachments are checked for type and size before upload and afterwards for content. The limits are in `TICKET_FILE_TYPES` and `TICKET_FILE_MAX_BYTES`. The configuration is sorted alphabetically. `OLLAMA_` is named `MAILCHECK_KI_`, `SMTP_` is named `MAIL_SMTP_`, `NOTICE_` is named `MAIL_NOTICE_DIGEST`, `AI_MAIL_` is named `MAIL_AI_` and the remaining `AI_` are named `SEARCH_AI_`. An old name still applies as long as the new name is empty. Offene Tickets is the first menu item. The AI log shows request and response separately and the response time in seconds.

### V 0.1.2 — 06.11.2026

The visible ticket number is the two-digit year, a hyphen and four digits, for example `26-0091`. Fertig marks completion in advance. On weekdays at 23:00 the worker writes the archive to `/var/lib/kmbhelp/archiv/{code}/`, including `index.html`. The ticket page shows the text formatted, stores it, and names change time and last editor. The list Abgeschlossene Tickets shows Fazit and Summary. Search has the areas Fazit, Summary and Ticket.

### V 0.1.1 — 06.11.2026

First guided release. The server runs on commit `e2cad45`.

On 06.11.2026 every Graph access to `helpdesk@kmbcloud.at` writes a line to `mail.log`: inbox, read, draft, send and the calendar query, with mailbox, duration and result. Subject and recipient are included for draft and send. Every request to the model writes to `ki.log`: host, model, duration, HTTP status, response and the masked request. The log page shows the four files activity, error, mail and AI, each with CSV and PDF.

Included is the previous work since 26.10.2026:

| Date | Commit | What was added |
|---|---|---|
| 26.10.2026 | `fbb170c` | Ticket schema, catalog and priority rule |
| 26.10.2026 | `783c0a5` | Public ticket pages and the work list |
| 26.10.2026 | `0e005fb` | Public page adapted to the company list |
| 26.10.2026 | `1e3956b` | Language, appearance and reset in the header |
| 26.10.2026 | `4ca2d99` | Staff sign-in, startup check and notices |
| 27.10.2026 | `418879c` | Syslog in local time, inactive staff get no new tickets |
| 27.10.2026 | `38291b0` | Scheduled mail retrieval and calendar appointment |
| 27.10.2026 | `7baeda2` | Rules for freeze, procurement and reviews |
| 27.10.2026 | `4205f6c` | Check of the support mail and access log |
| 27.10.2026 | `15d74c1` | Dashboard shows each ticket once |
| 28.10.2026 | `6cff376` | MCP service, test remnants removed |
| 28.10.2026 | `21929c8` | Handling by staff, outgoing remains a draft |
| 28.10.2026 | `d2fafe3` | Linux installation and operations sketch |
| 28.10.2026 | `44b6d9a` | Linux guide accepted |
| 28.10.2026 | `a8d03c2` | Expo app with device lock before staff detail |
| 28.10.2026 | `8396afc` | App is loaded from the app folder |
| 28.10.2026 | `7db4a99` | App form matches the website |
| 28.10.2026 | `9aece10` | Office edits skills and categories |
| 29.10.2026 | `3553512` | Mail review via the local Ollama server, model `qwen2.5:7b` |
| 03.11.2026 | `ee26129` | Daily mail of open warnings, Postfix in the health check |
| 03.11.2026 | `28e79fa` | Migration reads the server environment |
| 03.11.2026 | `a6eaec3` | Reason of a failed sign-in, API errors in the log |
| 03.11.2026 | `936740e` | QR code for the one-time code, local admin in the office without one-time code |
| 03.11.2026 | `4631a93` | New domain code immediately, local admin in administration |
| 03.11.2026 | `dedc119` | `install:helpdesk` replaces the existing local admin |
| 03.11.2026 | `da0a5a1` | `activity.log`, `error.log` and `mail.log`, the response does not wait |
| 03.11.2026 | `5f7d4f3` | Service status on the dashboard, log tables, catalog transfer |
| 03.11.2026 | `e8f4354` | Catalog import accepts the file path after `--` |
| 04.11.2026 | `3ed5890` | Staff list only with sign-in, localhost or service token |
| 06.11.2026 | `e2cad45` | Mailbox access in `mail.log`, model request in detail in `ki.log` |
