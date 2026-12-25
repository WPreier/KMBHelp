# Status

V 0.4.43: The UI has a language list for the living EU languages with more than one million native speakers, without Greek and Bulgarian. English is the fallback. German documents stay; English versions are in `docs/en/`. V 0.4.42: `kmbhelp-web` and the API read the PROXY preamble even when the HTTP request in the same packet is longer than 512 bytes. `kmbhelp-web` listens on `127.0.0.1:8005`. Port 8004 stays with Seda. The server is named `kmbhelp.kmbcloud.at`, the application `helpdesk.kmbcloud.at`. New TOTP secrets use SHA-256. The emergency sheet is in `docs/notfallblatt.md`. The ticket list exists only after sign-in. Production accepts only `192.168.36.0/24` and `192.168.191.0/24`.

Phase 11 is accepted. The app on `phase/11-app` is complete and is enough without store accounts. Further work is on `phase/12-haerten`. The Apple and Google accounts of the GmbH come later. Phase 12 is open: hardening, field test and the emergency sheet. The pages Tests, KI-Mailtest and Helpdesk mailbox are for administrators only. Since 29.10.2026 mail review talks to the local Ollama server `http://192.168.191.131:11434`, model `gemma4:12b`, and no longer to `SEARCH_AI_ENDPOINT`, `POST /api/v1/mail/review` or MCP. Live operations are in `docs/betrieb.md`. A query that is too long first writes via Graph to `MAIL_ERROR_TO` and otherwise via the local Postfix to `MAIL_SMTP_TO`. The same path sends the open warnings once a day from `MAIL_NOTICE_DIGEST_HOUR`. `GET /api/health` additionally reports `smtp` as `up` or `down`. On the server `kmbhelp.kmbcloud.at` (`192.168.36.55`) `/opt/kmbhelp` needs mode `0751`, `SESSION_SECRET` a long value and nginx the same address instead of the placeholder `192.0.2.10`. Migration reads `DATABASE_URL` from `/etc/kmbhelp/kmbhelp.env`. A failed sign-in shows the reason on `/anmelden` and writes it to the activity log. A local admin is created only with `pnpm install:helpdesk`. A repeated call replaces this account and leaves domain accounts in place. Errors go to `error.log`, page views to `activity.log`, mail operations and every access to `helpdesk@kmbcloud.at` to `mail.log`, every model request to kmblmt1 to `ki.log`, all in the directory of `activity.log`. The response does not wait for the file. From `ADMIN_IP_ALLOWLIST`, username and password are enough for this account, administration opens, and the sign-in name is shown at the top right. A domain account without a one-time code sees the QR code immediately. The domain certificate is stored as PEM under `/etc/kmbhelp/madc1.crt`, `LDAPS_CA_FILE` points to it, `LDAPS_CA_PEM` stays empty. `pnpm db:seed` fills the delivered catalog. `pnpm catalog:export` and `pnpm catalog:import` transfer only skills and categories. The services are on `/verwaltung/tests`. The T button checks the respective service immediately. The log shows `activity.log`, `error.log`, `mail.log` and `ki.log` separately, from seven days before today until today, with CSV and PDF per table. The version is in `version.md` and starts on 06.11.2026 at V 0.1.1. The staff list and a staff member’s calendar cannot be retrieved without a session or `MCP_SERVICE_TOKEN`. The visible ticket ID is the two-digit year, a hyphen and four digits, for example `26-0091`. Fertig marks completion in advance. On weekdays at 23:00 the worker writes the archive and only then sets the ticket to closed. The ticket page stores the formatted text and shows change time and last editor. File types and maximum size are in `TICKET_FILE_TYPES` and `TICKET_FILE_MAX_BYTES`. The content must match the extension. The configuration is sorted alphabetically. The menu item Offene Tickets shows the same list as Ticket erfassen. The AI log separates request and response and states the response time in seconds. Staff selection reads active helpdesk accounts from `staff`. A change of this address stores only this field and sends the transfer mail. The menu starts with Ticket erfassen, then Meine offenen Tickets, Alle offenen Tickets, Abgeschlossene Tickets and Dashboard. Ticket abschließen saves first and asks. Ticket offen writes the status immediately. The M button sends the follow-up question of the list. PDF erstellen downloads the closing PDF without closing. On the ticket page the checkbox is to the left of PDF erstellen; the Index link is removed there. Every account from `EMAIL_AUTH_DOMAINS` can sign in. The helpdesk group is administrator. Other accounts see only their own tickets and do not close them. A cookie is valid for 30 days and is renewed after one day. After sign-in the page names the role and the email of the account; below that is Abmelden. The QR code and the readable code belong to the signed-in account. Teste Passkey jetzt checks the number. Sign-in, check and sign-out go to the log and via Syslog. `LOG_ROTATE_DAYS` renames the log files every 30 days to `name.log_ddMMyyyy`. The template of all keys is `.env.example`, on the server `/opt/kmbhelp/.env.example`. The server template is `/opt/kmbhelp/infra/kmbhelp.env.example`.

| Phase | Contents | State |
|---|---|---|
| 0 | Scaffold, health, placeholder page | done |
| 1 | Schema, catalog, priority | done |
| 2 | Public web, staff API, test auth only outside production | done |
| 3 | AD, MFA, local admin | done |
| 4 | Graph mail and calendar | done |
| 5 | Remaining process rules | done |
| 6 | AI behind provider | done |
| 7 | Dashboard | done |
| 8 | MCP | done |
| 9 | Staff UIs, Playwright | done |
| 10 | Linux installation, nginx, Apache | done |
| 11 | Expo, store documentation | done |
| 12 | Hardening, operations, emergency sheet, admin tests | open |

## Phase 0 — Acceptance

- [x] pnpm workspace, TypeScript strict, ESLint, Prettier, Vitest
- [x] Drizzle connection and empty migration
- [x] `GET /api/health`
- [x] `.env.example` without secrets
- [x] Placeholder page with wordmarks, `kmbhelp_lang`, `kmbhelp_theme`
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm install`, PostgreSQL as in `ENTWICKLUNGSUMGEBUNG.md`, `.env` from `.env.example`, `pnpm db:migrate`, `pnpm dev`.

## Phase 1 — Acceptance

- [x] Schema for tickets, events, catalog, staff, skills, freeze, suppliers, assets, licenses, certificates, portals, procurement, knowledge, FAQ, access log, sessions, WebAuthn
- [x] `ticket_event` is append-only
- [x] `internet_message_id` is unique
- [x] Catalog, FAQ stubs, freeze windows and procurement limits from `docs/ticketkatalog.md`
- [x] Priority: payroll or tax office due or overdue is P1, even if P3 is reported
- [x] Test factory for staff, not reachable in production and not imported by the API
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm db:migrate`, then `pnpm db:seed`. The database is named `kmbhelp`.

## Phase 2 — Acceptance

- [x] Create ticket, priority from deadline and impact. No secret link and no email for that
- [x] Public list as a single-line table with headers ID, Text, Age, Due until, plus Open, Priority, Done. Rows light and dark, border like the input fields
- [x] Reset clears the form. Language and appearance sit as flag, sun and moon in the header
- [x] Date `dd.MM.yyyy`. Priority: Very important, important, when convenient; P4 unclassified
- [x] Open, inactive, expired, closed. Closed stays closed. Reopening informs everyone as an event
- [x] Links www, Home, Wiki and other external links in a new window. Search to the right of Wiki
- [x] FAQ pages, empty until the firm publishes
- [x] Search over database full text, sentence “Hit because of category/title”, replaceable
- [x] Staff list: open, plus at most 10 in progress or recently closed, with duration
- [x] Test header only outside production and only with `ALLOW_TEST_AUTH=1`
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`. Page on `http://127.0.0.1:5173`.

The header shows the logos from `brand/`, light and dark. White surfaces and the dark Malama mark are not yet finely finished. The header links www, Home and Wiki.

## Phase 3 — Acceptance

- [x] First sign-in checks the AD password via the directory interface. The password is not stored
- [x] Then passkey or TOTP. A waiting session reaches no ticket contents
- [x] Later sign-in with email plus code or passkey, without the AD password again, as long as the account is active and in HelpdeskAdmins
- [x] Exactly one local admin, password Argon2id. Create and replace via `pnpm install:helpdesk`
- [x] Admin pages: password, reset MFA, skills and categories. An empty address list refuses every access
- [x] `login_audit` append-only, without password or code
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`. Sign-in on `http://127.0.0.1:5173/anmelden`. The local admin is created by `pnpm install:helpdesk` when `LOCAL_ADMIN_USERNAME` and `LOCAL_ADMIN_PASSWORD` are set in the shell. A repeated call deletes the existing local admin and creates it again. Domain accounts remain. Afterwards remove the values from the history. The website does not change this password. The plaintext is in no file. The Argon2id hash is in the table `staff`, column `password_hash`.

The group is `HelpdeskAdmins`. Production applies only to `192.168.36.0/24` and `192.168.191.0/24`. In production `127.0.0.0/8` or `::1` does not open the administration pages without sign-in. A forwarded address counts only if the socket is the API or loopback. Service account, password and the MADC1 certificate live in `%LOCALAPPDATA%\kmbhelp\secrets.json`, not in Git and not in the project folder. Settings without a secret are in `.env` in the project folder. A value stored on the configuration page without a secret lives in `app_setting` under `config.NAME` and applies at the next start before `.env`.

Startup checks only `MADC1.kmbcloud.at`. If the domain controller is unreachable, the message `directory.unreachable` goes to the process log and via Syslog. The first recipient is `192.168.191.215` port 514 UDP, the APP-NAME is `KMBHelp`, the facility `local0`, the time `+01:00` via `SYSLOG_UTC_OFFSET`, the format RFC 5424. The local admin changes and checks every configuration value under `/verwaltung/konfiguration`. Messages are under `/verwaltung/meldungen`. `/verwaltung` reads `HelpdeskAdmins`, creates new staff via the email address and can only deactivate missing entries. `staff.active` is the status active or inactive. Inactive staff are under “Inaktive Mitarbeiter”. New tickets offer only active staff. Existing tickets show the abbreviation even for inactive staff. Delivery is in `ConfigDefaults.md`.

## Phase 4 — Acceptance

- [x] Worker without tenant values logs `not_configured` and does not crash
- [x] Graph client behind an interface. The contract test uses recorded payloads and does not call the real tenant
- [x] The same `internetMessageId` creates one ticket and one reply
- [x] Reply with number. No secret link. The ticket list exists only after sign-in
- [x] Calendar entry for the first free staff member with the matching skill. Subject `Neues Ticket` plus mail subject, body with the complete mail and the link. Duration `CALENDAR_DEFAULT_MINUTES` (30), start according to P1/P2/P3
- [x] `FALLBACK_CATEGORY` (delivery `printer`) applies when Ollama names no category or a query lasts longer than 5 minutes. Without a reachable server no ticket is created from the mail
- [x] Reopening informs all active staff once Graph is configured
- [x] `GET /api/health` shows the worker. The page remains reachable if it is down
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`, additionally `pnpm dev:worker`. Without `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID` and `GRAPH_CLIENT_SECRET` the worker stays at `not_configured`. The reply address is `PUBLIC_ORIGIN`. Retrieval follows `WORKER_SCHEDULE`. P1 starts after `CALENDAR_DELAY_P1` minutes (0), P2 after 60, P3 after 240. On-call is `ONCALL_EMAIL` and stays empty until an address is stored. Categories are in the table `category` and come from `packages/db/src/catalog.ts` via `pnpm db:seed`. Further entries are created on the page `/verwaltung/kategorien`. Skills are on `/verwaltung/kenntnisse`.

## Phase 5 — Acceptance

- [x] A change in the freeze window without `exception_reason` answers 422. With a reason it is stored. Without rollback text no approval
- [x] Procurement: under the first limit directly, up to the second limit a supervisor token, above that `manual`. Limits changeable via administration, default 100 and 500
- [x] The token link shows only item and amount. It does not read the ticket
- [x] Remote support rejects a supplier without approval or without DPA and confidentiality date
- [x] Backup test without yes/no to “actually restored” is not closed. Afterwards the follow-up ticket is created in 90 days
- [x] Security incident starts as P1 with `deadline_at` = detection plus 72 hours. Downgrade only with a reason
- [x] Offboarding without last working day is rejected. The checklist hangs on the ticket
- [x] Certificates remind at 30 and at 7 days. Permissions every 180 days per portal, retention every 365 days per data location. IP rows older than `ACCESS_LOG_RETENTION_DAYS` are deleted
- [x] The rules live in the API. The form page `/mitarbeit/vorgaenge` is removed on request. The approval page `/beschaffung/:token` remains
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`. The processes are called by the API. There is no separate form page. Procurement limits and additional freeze windows are stored by the local admin.

## Phase 6 — Acceptance

- [x] Search and skill check behind `@kmbhelp/ai`. Without https endpoint, EU region, key and DPA no call and the behavior of Phase 2. Mail review talks to Ollama
- [x] Social-security number, IBAN, credit-card patterns and date of birth are masked before the model
- [x] Decision as JSON: category, priority, skill, confidence, `auto_reply_allowed`, `is_support`
- [x] Helpdesk mail becomes a ticket when Ollama answers SUPPORT. Without a reachable server it stays unread and creates nothing
- [x] External review via `POST /api/v1/mail/review` and MCP `review_mail` is removed. The worker asks Ollama under `MAILCHECK_AI_URL`
- [x] Every sender is checked. `INTERNAL_MAIL_DOMAINS`, the mailbox and staff no longer block any mail
- [x] Syslog for every external step. Access log in `activity_log` and `%LOCALAPPDATA%\kmbhelp\activity.log`, visible under `/verwaltung/protokoll`, filterable and as text, CSV or PDF
- [x] Automatic close only with allowlist, confidence from 0.85, without personal patterns and with a published FAQ. Otherwise a human
- [x] `model_decision` stores model, input hash and output, not the ticket text
- [x] Staff search with rationale and link. Public search without model and without plaintext in the log
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`, additionally `pnpm dev:worker`. Search stays on `http://127.0.0.1:5173`. As long as the four AI fields are empty, the sentence “Hit because of category/title” applies. Mail review uses `MAILCHECK_AI_URL` and stays independent of that. If this server is unreachable, the mail stays unread. `SEARCH_AI_AUTO_REPLY_CATEGORIES` stays empty until the firm releases categories.

## Phase 7 — Acceptance

- [x] `GET /api/v1/staff/dashboard` with day, week, month, quarter and year according to `Europe/Vienna`
- [x] Role `agent` sees only assigned tickets. `lead`, `admin` and the local admin see the firm
- [x] Incoming, completions, open P1, median to first reaction, median to resolution, effort in minutes
- [x] Overdue remote support with case data and link to `/mitarbeit/ticket/{nummer}`
- [x] Pie chart: mails, web tickets, done, open P1, P2 and P3, together 100 percent
- [x] Page `/mitarbeit/dashboard`, no figures without sign-in
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm dev`. The dashboard is on `http://127.0.0.1:5173/mitarbeit/dashboard`. It needs a completed staff session. In development the local socket for administration remains administrator without sign-in.

On 27.10.2026 first 610 failed test tickets were removed and two per category kept. Afterwards these remnants, the people named `Phase*` and the remaining test persons and test suppliers were deleted. The append-only triggers on `ticket_event` and `login_audit` are switched off briefly for this only in the test factory and then switched on again. Every integration test deletes its own rows. The form page `/mitarbeit/vorgaenge` is removed. The hourly backup is in `ENTWICKLUNGSUMGEBUNG.md`.

## Phase 8 — Acceptance

- [x] `apps/mcp` speaks only the HTTP API. There is no SQL tool
- [x] Read: health, categories, staff list, one ticket, dashboard, process data, mail review
- [x] Staff actions mirror the existing POST routes. Admin routes and the public procurement decision are not tools
- [x] Service token `MCP_SERVICE_TOKEN`, at least 16 characters. It is not a staff member and sees the firm. The token is not in Git. After `pnpm peers:convert` the peer `mcp` in `peers.json` applies
- [x] `.cursor/mcp.json.example` shows how Cursor registers the server. The real file `.cursor/mcp.json` stays ignored
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm db:migrate`, write the same token into the local secret file and into the Cursor environment, restart the API. `KMBHELP_API_ORIGIN` is `http://127.0.0.1:3000`.

## Phase 9 — Acceptance

The form page `/mitarbeit/vorgaenge` remains removed. Handling is on `/mitarbeit/ticket/{nummer}`. Binding is `docs/prozesse/14-bearbeitung.md`.

- [x] Edit the same ticket page: every staff member may change every open ticket, except satisfaction.
- [x] Done sets the ticket to closed and stores a mail as a draft, subject `Ticket` plus number. The text says that it is resolved, names the link `/mitarbeit/ticket/{nummer}` and below that the original report.
- [x] The AI reads this reply, attaches it to the ticket and enters satisfaction. Three states, as SVG and not as emoji: satisfied yellow, neutral green, dissatisfied orange. Only the user changes this, never the staff member. Without endpoint, EU region, key and DPA the reply stays unread.
- [x] The staff member can store an explanation on the ticket.
- [x] A button stores a draft to the requester: I am working on this ticket now, with link and original report. Sender is `GRAPH_MAILBOX`. Without Microsoft 365 the action answers that the draft cannot be created.
- [x] A follow-up question is stored on the ticket and stored as a draft to the user, with link and original report. Every action writes a log line without the report text.
- [x] The page lists helpdesk mails that are not yet a ticket and can convert each of them into a ticket by hand.
- [x] If a mail is accepted as a ticket, the application remembers the reason. If a ticket is marked as a misinterpretation, exactly this ticket is deleted and the reason is stored so that a mail may not create a ticket in the future. This is not a general delete function.
- [x] Mail review lives in the worker and talks to Ollama. `POST /api/v1/mail/review` and the MCP tool `review_mail` no longer exist
- [x] The agent reports whether a mail should become a ticket, plus category, priority, user and an available staff member. Availability comes from the Microsoft 365 calendar. The staff member receives a mail with ticket number, all details and the original mail as attachment.
- [x] Playwright smoke test: create a ticket, the description is not in the public list, switch language and appearance.
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm dev`. The ticket page is on `http://127.0.0.1:5173/mitarbeit/ticket/{nummer}`. The smoke test is `pnpm --filter @kmbhelp/web e2e`.

## Phase 10 — Acceptance

Binding is `docs/installation-linux.md`. The examples are under `infra/`.

- [x] Unit files for API and worker, user `kmbhelp`, `NODE_ENV=production`, environment file `/etc/kmbhelp/kmbhelp.env`
- [x] nginx and Apache with TLS placeholders. `/api/` goes to the internal address, the website comes from `apps/web/dist`. Port 80 serves `/.well-known/acme-challenge/` for Certbot and redirects the rest to HTTPS
- [x] Debian 13, administration packages, Node 22, PostgreSQL 17. Size for 250 users, 5 IT staff, 10 tickets a day, 10 years: 2 vCPU, 4 GB RAM, 80 GB disk
- [x] Operations sketch `docs/betriebsskizze.drawio`: processes, directories, storage, API, MCP, mail, calendar, AI
- [x] `API_HOST` is the internal address of the server. `127.0.0.1` would show every visitor as localhost and open administration without sign-in
- [x] PostgreSQL role `kmbhelp`, not a superuser, owner of the database `kmbhelp`
- [x] Hourly backup cron, custom format, seven days, password only in the environment file
- [x] Upgrade `pnpm db:migrate` and `systemctl restart kmbhelp-api kmbhelp-worker`
- [x] `pnpm test` and `pnpm typecheck`

Start: the steps in `docs/installation-linux.md` on the Linux machine. On this workstation `pnpm dev` remains.

## Phase 11 — Acceptance

The app is in `apps/mobile`. Binding for the stores is `docs/mobile-stores.md`. The first sentence there says that certificates and store policies will be added later.

- [x] Public: ticket like the website, source `app`, without the list of open tickets. Menu: Ticket erfassen, Anleitungen, Dashboard. Title bar: search, language, light/dark
- [x] Sign-in and IT list are not shown in the app. The dashboard uses a stored session. The password is not stored
- [x] The same HTTP API. No second business logic
- [x] `eas.json` without token, without team ID and without keys
- [x] Start via `index.ts` in the app folder. `expo/AppEntry.js` does not find `App.tsx` under pnpm
- [x] `pnpm test` and `pnpm typecheck`

Start: `pnpm --filter @kmbhelp/mobile start`. Production talks to `https://helpdesk.kmbcloud.at`.

## Phase 12 — Acceptance

The app is in operation. This phase hardens it, checks it on real cases and records the emergency sheet. The branch is `phase/12-haerten`.

- [x] `/verwaltung/tests` for administrators only. The services were moved there from configuration. The T button still checks only the respective service
- [x] `/verwaltung/ki-mailtest` shows the query text (`MAILCHECK_AI_PROMPT`), local model and OpenRouter model (dropdown with costs, cache once a day). The local model list comes from Ollama under `MAILCHECK_AI_URL` (`/api/tags`). `MAIL_AI_PROMPT` remains the old JA/NEIN task for search. The checkbox “Automatischer Mail Check aktiv” is to the right of the text. A changed query text is stored. At most one AI job runs at a time; unread mails of a cycle are checked one after another
- [x] `/verwaltung/mailbox` lists the entire inbox of the helpdesk mailbox, read and unread. The table shows sender narrower, date as `dd.MM HH:mm`, subject and at most 800 characters of text in a wider column; subject and text are scrollable in the cell, the table has horizontal and vertical scrollbars. Reload and the first call show the wait cursor. Graph errors return a detailed message instead of only “internal”. T opens KI-Mailtest on the same page and fills the email. An unread row carries G on a dark background, a read row U on a light background. More than 500 messages show the newest 500
- [x] Mail review: with `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` the query goes to OpenRouter instead of Ollama; otherwise still locally via `MAILCHECK_AI_*`. The worker fetches unread mails individually afterwards so that Graph does not shorten the text in the list; at most 5000 characters still go to the AI
- [x] Mail review answers only with SUPPORT, ANTWORT or SPAM. Importance P1 very important, P2 important, P3 when convenient, P4 unclassified
- [x] At most 5000 characters of the mail (headers and text) go to the MAILCHECK AI; the rest is cut beforehand
- [x] nginx/Apache: under `/api/` timeouts at least 360s (`proxy_read_timeout`/`proxy_send_timeout` or `ProxyTimeout`), otherwise KI-Mailtest fails. Stated in `docs/installation-linux.md` and `docs/betrieb.md`
- [x] `docs/nachtwache.md` records the security picture. `docs/handlauf.md` records where work can become smoother. Both are described and not yet built in as a change
- [x] The worker on the development machine reads the helpdesk mailbox and leaves every mail in place. On kmbhelp the pre-rules `MAILCHECK_REGELN` apply before the AI. After that SUPPORT and ANTWORT land in tickets, everything else in Junk Email. If a rule folder is missing, the log writes the error and the rule is dropped
- [x] `MAILCHECK_REGELN` is in the configuration and on the configuration page, with a check of the regular expressions. Delivery: Action1, Dmarc, fdnas, Info, Proxmox, Ubiquiti
- [x] On `/ticket/{code}` the original report sits unchangeable above the handling. The handling box contains only later texts from user and staff. Below that the history remains with date, person and text. PDF and CSV contain the complete ticket
- [x] The M button is to the left of the staff list. Only an administrator changes it, after a confirmation. The handover mail is sent. Priority is a selection list for administrators and signed-in staff, with confirmation and immediate save. The history is under the file list. The format bar shows line icons
- [x] `mail_lesson` stores `ignored`. `mail.log` names sender, recipient, subject and the result in German. `activity.log` names the page in German and omits the address at the end of the line
- [x] Design language Leitstand fixed. Documentation in `docs/design/`. IBM Plex Sans locally under `apps/web/public/fonts/`
- [x] Configuration: `MAILCHECK_AI_*` instead of `MAILCHECK_KI_*`, groups by prefix with border and expand/collapse
- [x] Apache License 2.0: `LICENSE`, `NOTICE`, `docs/lizenz.md`, SPDX in the source files, `license` in the packages
- [x] Manufacturer and authors in `docs/hersteller.md`, `NOTICE`, README and `package.json` (Ing. Wolfgang Preier / Penguin Power Communication; co-author Auto / Cursor Composer)
- [x] Shop interface `/api/v1/partner/shop` with HMAC signature, nonce, IP list, idempotency via `shop_ref`, close via `PATCH` and signed notifications to the shop via `partner_outbox`. Described in `docs/schnittstellen.md` section 19. Wolfgang enters the keys `PARTNER_SHOP_SECRET` and `PARTNER_SHOP_WEBHOOK_SECRET` on the server
- [x] Security report: `docs/sicherheitsreport.md`, `pnpm security:report` (own crypto + `pnpm audit` / outdated)
- [x] WebAuthn registration prefers Ed25519, then ES256, then RS256 (`supportedAlgorithmIDs`)
- [x] nginx/Apache templates: only TLS 1.2 and 1.3, modern ECDHE-AEAD ciphers
- [x] `drizzle-orm` ≥ 0.45.4 in API and DB package (audit identifier injection)
- [x] CRA: `docs/cra/`, `SECURITY.md`, `@kmbhelp/ppcseal`, `pnpm cra:evidence` (storage `/var/lib/kmbhelp/cra/`, seal placeholder)
- [x] Libraries 20.12.2026: same major, current patches; Vite 8, Vitest 5, ESLint 10. Held back: Zod 4, TypeScript 6/7, Expo 55–58, `@types/node` 26. Status in `docs/sicherheitsreport.md` and `version.md` (V 0.4.34)
- [x] Plans 20.12.2026: `docs/stack-bruch.md` (Node 26, TypeScript 6, Zod 4, Expo 58, pnpm, optional PostgreSQL) and `docs/bibliothek-update.md`. Implementation only after approval
- [x] Delivery 20.12.2026: templates for SeDat and Seda, PROXY evaluation in the API, start script without inline code. Public switch only with SAN `helpdesk.kmbcloud.at` and SPA fallback. Status `docs/auslieferung-seda.md` and `version.md` (V 0.4.35)
- [x] Peers 20.12.2026: MCP and shop in `peers.json`, conversion `pnpm peers:convert`, API TLS prepared. Live stays HTTP until the internal CA issues a server certificate and a SeDat client certificate. Status `docs/sicherheit.md` and `version.md` (V 0.4.36)
- [x] TOTP SHA-256: new secrets use SHA-256, verification still accepts SHA-1
- [x] Emergency sheet: `docs/notfallblatt.md`
- [x] SPA fallback: `kmbhelp-web` serves `index.html` for `/anmelden` and the other React paths
- [ ] Field test, set seal tenant, API TLS as soon as the CA files are there

Start: `pnpm dev`. The pages are on `http://127.0.0.1:5173/verwaltung/tests`. A user without the helpdesk group receives 401 from the API.

## Open questions

- Graph admin consent and calendar scope
- Apple and Google accounts of the GmbH
