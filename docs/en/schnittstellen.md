# Interfaces

Base URL production: `https://helpdesk.kmbcloud.at`
API: `https://helpdesk.kmbcloud.at/api/v1`
OpenAPI: `https://helpdesk.kmbcloud.at/api/docs`
Health: `https://helpdesk.kmbcloud.at/api/health`. The public route behind SeDat is in `docs/auslieferung-seda.md`. The API speaks on `API_HOST`. Without `API_TLS_CERT` and `API_TLS_KEY` this path remains HTTP so that live operations do not break. With both files the API speaks TLS. `API_TLS_REQUIRE_CLIENT` additionally requires a client certificate against `API_TLS_CLIENT_CA`. `smtp` is `up` if `MAIL_SMTP_SERVER` accepts a connection on `MAIL_SMTP_PORT`, otherwise `down`. That does not change the status of the page.

## 1. Email

- Mailbox `helpdesk@kmbcloud.at`.
- Retrieval via Microsoft Graph (`Mail.Read`, `Mail.ReadWrite`, `Mail.Send`, `Calendars.ReadWrite` as application permission with admin consent). `Mail.Send` applies to the error mail to `MAIL_ERROR_TO` when an Ollama query lasts longer than 5 minutes, and to the daily mail with the open warnings from `MAIL_NOTICE_DIGEST_HOUR`. If Graph fails, Postfix on `127.0.0.1:25` sends the same mail to `MAIL_SMTP_TO`. `MAIL_SMTP_LOGIN` is `none`. Replies to reporters remain drafts. The cadence is in `WORKER_SCHEDULE`. Delivery: 00:00–08:00 every 30 minutes, 08:00–17:00 every 10 minutes, 17:00–24:00 every 30 minutes. The clock is `SYSLOG_UTC_OFFSET`. The process still writes a heartbeat about every minute so that `GET /api/health` does not treat it as failed.
- Idempotency via `internetMessageId`. The same mail never creates a second ticket and no second reply.
- Before the AI the worker moves hits from `MAILCHECK_REGELN` (lines `Regular Expression;Zielordner`) into the named subfolders of the inbox. If the folder is missing, `mail.log`/`error.log` write the error and the rule is dropped. After that it asks Ollama under `MAILCHECK_AI_URL` with the model `MAILCHECK_AI_MODEL`. Delivery: `http://192.168.191.131:11434` and `gemma4:12b` (also `gemma4:26b`, `qwen3.8:27b`). If `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` are set, it uses OpenRouter instead of Ollama. Per cycle the remaining unread mails are checked one after another; only one request at a time goes to the AI. `MAILCHECK_AI_ACTIVE` controls the automatic run (`on` delivery, `off` stops before the next mail and between the AI steps; the manual KI-Mailtest remains usable). API and worker let at most one AI job run at a time; further requests wait. The worker reacts only to SUPPORT and ANTWORT. SUPPORT creates a ticket. The named category is created if it is missing, group `manual`, first skill as default. A clear importance sets P1 (very important), P2 (important) or P3 (when convenient). P4 means unclassified and sets no priority; if the line is missing, the worker asks once. Otherwise the calculation from impact applies. ANTWORT attaches the reply text to the TICKET-ID (`YY-NNNN`), otherwise to subject or `In-Reply-To`. If the ID is missing or the ticket is closed, the mail is created like SUPPORT. SUPPORT and ANTWORT land in the Tickets folder, everything else in Junk Email. If a query lasts over 5 minutes, a mail goes to `MAIL_ERROR_TO` (`helpdesk@ppc.at`) and the original mail becomes a ticket with P3 and `FALLBACK_CATEGORY` (`printer`). If Ollama is unreachable, the mail stays unread. Assignment takes the first active staff member with a matching skill who is free in the calendar. The appointment starts `CALENDAR_DELAY_P1` (0), `CALENDAR_DELAY_P2` (60) or `CALENDAR_DELAY_P3` (240) minutes after creation. If the slot is taken, it moves in 30-minute steps. Without Microsoft 365 release the first matching staff member remains, and no appointment is invented.
- Reply to the sender from `GRAPH_MAILBOX` as a draft: subject `KMBHelp Ticket "{code}"` and in parentheses the first at most 50 characters of the mail subject. The text starts with Hallo, names helpdesk.kmbcloud.at, greeting, then ticket ID, link `/mitarbeit/ticket/{nummer}`, date, importance, category, sender, subject and the summary. Attached is the original mail as `original.eml` (MIME including attachments, insofar as Graph delivers them and the file stays under 3 MB). The same file sits on the ticket and is downloadable on the ticket page. There is no secret link. The reply is not sent. It sits in the Drafts folder of `helpdesk@kmbcloud.at`. Every action of the worker writes a line to `activity_log` and to the log file. The text of the report is not there.
- Calendar entry for the handler: subject `Neues Ticket` plus mail subject. The body contains the complete mail, sender and the link `/mitarbeit/ticket/{nummer}`. This page follows in Phase 9. Duration is `CALENDAR_DEFAULT_MINUTES`, delivery 30. As soon as Phase 6 names a duration between 5 and 480 minutes, that number applies for exactly this ticket. Too much text is deleted by the staff member in the calendar themselves. A P1 mail to `ONCALL_EMAIL` is created only as a draft if the address is set and Graph is configured.
- If an inactive ticket is reopened, a mail to all active staff sits as a draft in the Drafts folder: `Ticket {nummer} ist wieder offen`, plus the link `/mitarbeit/ticket/{nummer}`. Without Graph the event remains; the worker creates the draft as soon as the values are set.
- The worker is a separate process `kmbhelp-worker`. Without tenant values it logs `not_configured` and does not crash. The website continues to work if it is down. `GET /api/health` shows `worker` as `up`, `down` or `not_configured` and `smtp` as `up` or `down`. Neither makes the API unreachable.

## 2. User web

- Ticket erfassen.
- Public overview by department only in the reduced form from `docs/sicherheit.md`.
- Language from `Accept-Language`, switchable German / English, further languages as additional JSON files without a code change. Choice in a cookie `kmbhelp_lang`.
- Brightness in cookie `kmbhelp_theme` (`light` or `dark`), additionally `prefers-color-scheme` as the start value.
- No cookie banner. Only technically necessary cookies are set (language, theme). This is a product decision of the firm; the software loads no trackers.
- Header: on the left the KMB logo, then `www` to `https://kmb-steuerberatung.at`, `Home` to `https://home.kmbcloud.at`, `Wiki` to `https://wiki.kmbcloud.at`. To the right of Wiki a small search field without a label; the button is a magnifying glass. Then small flags for German and English, then sun and moon for light and dark, to the left of the Malama logo. The target of Malama is `https://malama.at`. Light uses `kmb-logo--light.png` and `malama-logo-light.svg`, dark uses `kmb-logo-dark.png` and `malama-logo-dark.svg`. External links open a new window. The same background color carries the bar below with `KMBHelp` and the sentence “IT Helpdesk für die KMB Steuerberatung”. Below that, close to the bar, are Dashboard, Ticket erfassen, Meine offenen Tickets, Alle offenen Tickets and Abgeschlossene Tickets. Without a session these items are hidden and sign-in remains. To the left of sign-in is Administrator or Benutzer with the email. After sign-in the button is named Abmeldung.
- Date inputs in the format `dd.MM.yyyy`. The work list after sign-in is a single-line table. The Staff column contains the email address, otherwise `helpdesk@kmbcloud.at`. The selection list comes from `staff` and not from the directory. `GET /api/v1/tickets/assignees` returns display name and email of the active helpdesk accounts. Only an administrator changes the selection list, and only after the confirmation. The mail to the new staff member goes via `sendMail` and contains ticket number, category, subject, description, reporter, data, priority and the link. A change stores only this address. The archive page `/archiv/{code}` with Summary, Fazit, PDF and files remains reachable via the Summary page. On the ticket page the checkbox is without a label to the left of PDF erstellen; the Index link is removed there. The other headers are ID, Text, Age and Due until. The rows alternate light and dark. The table has the same light border and shadow as the input fields. Next to “Ticket anlegen” is “Zurücksetzen” and it clears the form.
- Operable with the keyboard, one column on narrow displays. Touch targets are at least 44px; the flag and appearance buttons in the header are smaller.

## 3. IT staff web

- Alle offenen Tickets and Meine offenen Tickets. Meine offenen Tickets filters on the email of the session.
- At most 10 tickets that are in progress or recently closed, with description and duration to resolution.
- Only after staff sign-in.

## 4. FAQ

- Editorially maintained short guides.
- Starting stock as an empty structure plus the keywords named in the ticket catalog (ELDA, Smartcard, VPN, Scanstau, FinanzOnline, Virenscanner); the firm writes the texts.

## 5. Resolved tickets

- Staff sees the searchable stock of resolved tickets.
- Public only what has been released and redacted as a knowledge article.

## 6. AI search

The header searches with `scope=verdict`, `scope=summary` or `scope=ticket`. Without `scope` the previous search in FAQ and redacted knowledge remains. Fazit and Summary search only closed tickets. The Ticket area searches the text only with a staff session. Without a session it searches the subject of closed tickets.

For a later local search model the configuration fields `SEARCH_MODEL_URL`, `SEARCH_MODEL_NAME`, `SEARCH_MODEL_INTERFACE` (`api`, `rest` or `ssh`), `SEARCH_MODEL_CALL`, `SEARCH_MODEL_USER`, `SEARCH_MODEL_PASSWORD`, `SEARCH_MODEL_API_ID` and `SEARCH_MODEL_API_KEY` are created. For `SEARCH_MODEL_NAME` and `MAILCHECK_AI_MODEL` the same names apply: `gemma4:12b`, `gemma4:26b`, `qwen3.8:27b`. Password and key remain secrets. There is no call yet. Search remains full text until a model is set.

`POST /api/v1/staff/tickets/work/{code}` stores the ticket text. The response names `updatedAt` and `lastEditor`. The same readers as the wiki page. Without a session the call answers with 401. A frozen ticket answers with 409.

`POST /api/v1/staff/tickets/work/{code}/files` stores a file. `TICKET_FILE_TYPES` and `TICKET_FILE_MAX_BYTES` set extensions and size. A foreign type answers with “Dateitype unzulässig”, a file that is too large with “Datei ist zu groß”. If the content does not match the extension, the call answers with “Dateiinhalt entspricht nicht der Dateiendung, diese Datei wird nicht akzeptiert.” and stores nothing. `GET /api/v1/staff/tickets/work/{code}` names the same limits as `fileTypes` and `maxFileBytes`.

## 6a. Previous search

- A search field on all content pages.
- Searches FAQ, released articles and — staff only — ticket texts.
- Result: link, title, short rationale why the hit matches. No free retelling of client data in public search.
- The rationale comes from the model and is stored with the hit ids when staff searches. Public search stores only the search-term hash and the time, not the plaintext, insofar as the term could be personal. Simpler and binding: public search queries are not stored permanently in plaintext.

## 7. Dashboard

- Staff only. `GET /api/v1/staff/dashboard?range=day|week|month|quarter|year`. Without sign-in 401. Localhost counts as the firm.
- Role `agent` sees tickets assigned to them. Role `lead`, `admin` and the local admin see the firm.
- The period follows `Europe/Vienna`. The week starts on Monday. Open P1 are the current stock, not the period.
- Incoming are tickets with `created_at` in the period. Completions are tickets with `closed_at` in the period. Effort is the sum of `effort_minutes` of these completions. A completion without minutes counts as 0. The minutes are entered by a staff member at close. The work list does not ask for them.
- First reaction is the first event `assigned`, `reply`, `closed` or `priority_changed` after creation. Resolution is `closed_at` minus `created_at`. Both medians are in minutes, rounded. If a value is missing, `null` is shown.
- A remote-support session whose window has passed and that has no `ended_at` appears with number, subject, category, priority, status, supplier, account name and window. The link leads to `/mitarbeit/ticket/{nummer}`. The description text is there, not in the list.
- The pie chart assigns every report exactly once. Mails not yet completed are “Mails”, web and app tickets not yet completed are “Webtickets”, the remaining incomplete reports stand by P1, P2 and P3. “Erledigt” are those closed in the period. The rounded shares add up to 100 percent. The incomplete shares are the current stock.
- The page is `/mitarbeit/dashboard`. The ticket page is for staff only and contains the description. The work list remains without text, reporter and comments. Editing comes in Phase 9.
- `GET /api/v1/staff/services` checks database, mail worker, Postfix, directory with certificate and service account, helpdesk mailbox, Ollama and the Syslog target. `GET /api/v1/staff/services/{code}` checks only this service. `code` is `database`, `worker`, `smtp`, `directory`, `mailbox`, `ollama` or `syslog`. The same readers as the dashboard. Every service is `ok` or `error`, with a German and an English sentence. The list is on `/verwaltung/tests`. The T button calls the individual check. The check lasts at most a few seconds. Syslog counts as in order as soon as a target is set. UDP does not confirm receipt.

## 8. Admin, internal only and authenticated only

- `GET /api/v1/admin/mail-test` returns query text (`MAILCHECK_AI_PROMPT` or delivery), local model and the model list from Ollama under `MAILCHECK_AI_URL` (`/api/tags`; fallback `gemma4:12b`, `gemma4:26b`, `qwen3.8:27b`), OpenRouter model list (text-optimized, sorted by input cost, cache once a day), `provider`, `active`. Setup of an Ollama host: `docs/ollama-debian.md`. `POST /api/v1/admin/mail-test` with `{ prompt, email, model? }` checks the email like the worker and stores a changed query text as `MAILCHECK_AI_PROMPT`. `POST /api/v1/admin/mail-test/prompt` stores the query text immediately. `POST /api/v1/admin/mail-test/model` with `{ model, provider }` stores `MAILCHECK_AI_MODEL` or `OPENROUTER_MODEL` (an empty OpenRouter model switches back to Ollama). `POST /api/v1/admin/mail-test/active` writes `MAILCHECK_AI_ACTIVE`. Behind nginx or Apache, `/api/` needs timeouts of at least 360 seconds. See `docs/installation-linux.md` and `infra/nginx/helpdesk.conf`.
- The worker reads unread mails. As long as `NODE_ENV` is not `production`, it stays at reading: no ticket, no move, no marking as read. In production only a mail recognized as a ticket is processed and then moved into the Tickets subfolder of the inbox. Reply, close, foreign and spam stay unread and are not checked again via `mail_lesson` with `ignored`. The check `mail_lesson_outcome` allows `accepted`, `rejected` and `ignored`. `GET /api/v1/staff/tickets/work/{code}/csv` downloads the same ticket as the PDF, including history.
- `GET /api/v1/admin/mailbox` lists the inbox, read and unread, newest first, at most 500 messages. The page shows sender, date as `dd.MM HH:mm`, subject and at most 800 characters of masked text. The API still returns the other fields. `truncated` is true if older messages remain in the mailbox. `GET /api/v1/admin/mailbox/message?id=` returns one message individually with full text (Graph lists can shorten the body) and the source for the mail test. `POST /api/v1/admin/mailbox/read` with `{ graphId, unread }` sets read or unread. The worker reads unread messages and fetches the full text per mail afterwards.
- These three paths apply to localhost, the local admin and a helpdesk account. A signed-in account without the helpdesk group receives 401. The mail text is not in the work list.
- The local admin password is not changed on the website.
- Reset MFA of a staff account.
- Skills, tasks and categories per helpdesk staff member.
- This assignment is the input for AI allocation together with the calendar.
- Graph permission `Calendars.ReadWrite` on the mailboxes of the helpdesk staff, not on the whole company, insofar as the tenant allows that (Application Access Policy).

## 9. Public pages without a user account

See the security document. Anonymous is allowed. IP log is mandatory.

## 10. Staff sign-in

As in `docs/sicherheit.md`. Domain `kmbcloud.at`, server `MADC1.kmbcloud.at`, group `HelpdeskAdmins` under `kmb/Sicherheitsgruppen`. The service account and the certificate of MADC1 live only in the local file outside the project folder.

`POST /api/v1/auth/login` checks the password the first time. For AD accounts that calls the directory interface. If `LDAPS_URL`, bind DN, bind password, base DN or group DN are missing, the API answers with 503 and stores nothing. A test double replaces the directory in the tests. The password is neither in the database nor in the audit. `login_audit` is append-only. If an account is deleted, the row remains and the reference becomes empty.

If MFA is set up, email and TOTP or passkey are enough. Membership is checked again. Whoever is no longer in HelpdeskAdmins receives the same public rejection as for a wrong password. The audit names `not_member`.

The session is named `kmbhelp_session`, `HttpOnly`, `SameSite=Lax`, `Secure` only over https. The CSRF value is named `kmbhelp_csrf` and is readable by the page. Changes send it as `x-kmbhelp-csrf`. A session with open MFA setup must not read staff tickets.

After a completed sign-in, `POST /api/v1/auth/totp/setup` returns the stored one-time code of the session, as an `otpauth` address. The page shows it as a QR code and as text. A second call returns the same code. `POST /api/v1/auth/totp/check` checks the entered number and answers `{ ok: true }` or `{ ok: false }`. Sign-in, check, sign-out and opening `/anmelden` go to the activity log and via Syslog. `LOG_ROTATE_DAYS` moves the four log files every 30 days to `name.log_ddMMyyyy`. Passkey and TOTP: `POST /api/v1/auth/totp/setup`, `POST /api/v1/auth/totp/confirm`, `POST /api/v1/auth/webauthn/register/options`, `POST /api/v1/auth/webauthn/register/verify`, `POST /api/v1/auth/webauthn/login/options`, `POST /api/v1/auth/webauthn/login/verify`. Sign-out: `POST /api/v1/auth/logout`.

`WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN` override the defaults. Otherwise in production `helpdesk.kmbcloud.at` applies, locally `127.0.0.1` and `http://127.0.0.1:5173`.

## 11. Local admin

Asked once at `scripts/install.ts` or via an environment variable that is afterwards removed from the shell history. There is exactly one such account. The password lives as an Argon2id hash.

`GET /api/v1/admin/staff` lists the accounts from the database, without reading the directory, without password hash and without TOTP secret. The page shows this list and then calls `POST /api/v1/admin/directory/read`. That reads `HelpdeskAdmins` and reconciles them via the email address. The name is `cn`. `POST /api/v1/admin/directory/deactivate` sets selected accounts inactive if they are no longer in the group. Staff are never deleted. `POST /api/v1/admin/password` changes nothing and answers 403. The admin password is predefined. The plaintext is in no file. The Argon2id hash lives in the table `staff`, column `password_hash`. `POST /api/v1/admin/staff/:id/mfa/reset` deletes TOTP, passkeys and sessions and remains reserved for the local admin. `POST /api/v1/admin/staff/:id/access` replaces the assignment of skills and categories and likewise remains reserved for the local admin.

`POST /api/v1/admin/skills` and `DELETE /api/v1/admin/skills/:code` create or delete a skill. `POST /api/v1/admin/categories` and `DELETE /api/v1/admin/categories/:code` do the same for categories. The text may be 80 characters long, must contain a letter and must not already exist as a code or label. Before creating, the API asks the configured AI provider. The prompt for a skill is `Kann dieser Text als Kenntnis einer Person kategorisiert werden? ` plus the entered text. For a category it is `Kann dieser Text als Ticketkategorie kategorisiert werden? ` plus the text. The request is `task: accept_term` and waits at most 30 seconds. Answer `ja` or `accepted: true` creates the entry. Both labels receive the same text. The code is the lowercase form. A new category belongs to the group `manual` and uses the first existing skill as default. If the provider, the answer or the time is missing, nothing is stored. An entry that tickets, catalog or assignments still use is not deleted.

The list, the directory reconciliation and the Skills and Categories pages are open to signed-in helpdesk staff and the local admin. Changes send the CSRF header. Production applies only to `192.168.36.0/24` and `192.168.191.0/24`. An empty list refuses every access from outside in production. In production, loopback does not open administration without sign-in. A forwarded address counts only if the socket is the API or loopback. If a reverse proxy sits on the same machine, it must not pass public visitors through to the API as a connection from `127.0.0.1`.

`GET /api/v1/auth/session` says whether the own session is complete, whether it is the local admin, the display name and whether the connection is the internal admin from localhost.

`GET /api/v1/admin/notices` and `PATCH /api/v1/admin/notices/:code` maintain the message catalog. `GET /api/v1/admin/configuration` shows every value with explanation and check. Secrets come back only as set or missing. `POST /api/v1/admin/configuration/value` stores a value. `POST /api/v1/admin/configuration/value/check` checks the entered value without storing it. `POST /api/v1/admin/configuration/check` checks again and raises the failed messages. `POST /api/v1/admin/configuration/syslog` stores host, port, APP-NAME and facility. `POST /api/v1/admin/configuration/syslog/test` hands a UDP datagram to the entered address. The stored value applies before the environment file. Initial value is `192.168.191.215` port `514`, name `KMBHelp`, facility `local0`. The format is RFC 5424. Delivery is in `ConfigDefaults.md`.

## 12. Process rules

The form page `/mitarbeit/vorgaenge` is removed. The interfaces of the processes remain. They need a completed staff session. In development the local socket for administration remains administrator without sign-in.

- `POST /api/v1/staff/changes` stores a change. If the date is in `change_freeze`, storage is missing without `exceptionReason` (422). `POST .../approve` requires a rollback text.
- `POST /api/v1/staff/procurement` sets the path from `procurement_policy`: under `directBelow` directly, up to `tokenUntil` with a one-time token, above that `manual`. The token is valid for 7 days. `POST /api/v1/procurement/decision` shows item and amount and accepts only this decision.
- `POST /api/v1/staff/suppliers` creates a supplier as `draft`. Approval needs DPA date and confidentiality date. Remote support without this approval answers 422.
- `POST /api/v1/staff/backup-tests/:number/close` requires `restored` yes or no and creates the follow-up ticket for 90 days.
- `POST /api/v1/staff/security-incidents` sets P1 and `deadline_at` to 72 hours after `detectedAt`.
- `POST /api/v1/staff/offboarding` requires the last working day and creates the checklist.
- `POST /api/v1/staff/certificates/remind` creates at most one ticket per certificate for 30 days and one for 7 days.
- `POST /api/v1/staff/reviews/run` creates open review tickets per portal (180 days) and per retention location (365 days) and deletes `access_log` rows older than `ACCESS_LOG_RETENTION_DAYS`. Default 90.

## 13. Database

PostgreSQL 17. One instance, used by API and worker. Schema only via migrations.

## 14. HTTP API

All domain actions that web, app, worker or MCP trigger go through `/api/v1`. No second business logic in the UI.

Resources at least:

- `POST /api/v1/tickets` anonymous, limited. An anonymous call names no staff member. Inactive staff are rejected.
- `GET /api/v1/staff/assignable` and `GET /api/v1/staff/:id/availability` answer only with a completed staff session or with `Authorization: Bearer` of a peer with scope `staff`. As long as no peers file is present, `MCP_SERVICE_TOKEN` applies. If the file is present, the address must additionally be in the allowlist of this peer. An empty list blocks. Without that the answer is 401. The list contains only active staff. The calendar invents no appointments without Microsoft 365 release. The public form shows neither names nor calendar.
- `GET /api/v1/tickets/public` work list with number, subject, the first three characters of the staff email, status, priority, age and due date. No description text, no sender, no comments. An inactive staff member remains visible on existing tickets.
- `POST /api/v1/tickets/public/:number` switches open and inactive, changes priority or closes permanently
- `POST /api/v1/tickets/public/:number/ask` creates from `GRAPH_MAILBOX` a draft to the assigned staff member: subject `Ticket` plus number, the visible text, the link `/mitarbeit/ticket/{nummer}` and the sentence “Benutzer fragt wann das gelöst ist”. Without Graph the API answers 503.
- `GET|PATCH /api/v1/staff/tickets`
- The header `X-Kmbhelp-Test-Staff` with the email of a staff account applies only if `ALLOW_TEST_AUTH=1` is set and `NODE_ENV` is not `production`. In production the variable must not be set. Without this release the header is ignored. A completed session also applies without the header.
- `POST /api/v1/staff/tickets/:id/comments`
- `POST /api/v1/staff/tickets/:id/close`
- Catalog, FAQ, knowledge, dashboard figures, admin assignment, procurement, changes, backup tests, security incidents, assets
- `GET /api/v1/health`

Staff routes: session cookie, `Secure`, `HttpOnly`, `SameSite=Lax`, plus CSRF header.

Handling under `/mitarbeit/ticket/{nummer}`: `PATCH /api/v1/staff/tickets/{nummer}` changes an open ticket. The interface does not accept `satisfaction`. `POST .../done` closes and stores the resolution mail as a draft. `POST .../working` and `POST .../question` store the text to the reporter as a draft. Without Microsoft 365 they answer `mail_not_connected`. Replies to the reporter remain drafts. Only handover to another staff member uses `sendMail`. `POST .../misread` deletes only this ticket from a mail and stores the reason. `GET /api/v1/staff/mailbox` lists unread mails without a ticket. `POST /api/v1/staff/mailbox/{graphId}/accept` makes a ticket from that and stores the reason. Satisfaction is set only by the AI from the reply mail, and only if endpoint, EU region, key and DPA are set.

## 15. MCP

`apps/mcp` speaks only the versioned HTTP API. The service token `MCP_SERVICE_TOKEN` has at least 16 characters. It is not a staff member, sees the firm and is assigned to no ticket. A case via the token has no handler. The token is not in Git. After `pnpm peers:convert` the same value is in the peer `mcp` with scope `staff`. Cursor starts the server from the repository with `.cursor/mcp.json`. The example is `.cursor/mcp.json.example`. The real file stays ignored. `KMBHELP_API_ORIGIN` points to the API. MCP talks to the API directly, not via the public website.

Tools for reading: `health`, `list_categories`, `list_staff_tickets`, `get_ticket`, `dashboard`, `list_processes`. Tools for staff actions mirror the POST routes of the processes. There is no SQL console, no `review_mail` and no access to the admin routes. Mail review is not a tool.

## 16. Apps

Expo app for the functions of points 2, 3, 4 and 6 as well as the dashboard (point 7). Staff areas require server MFA and additionally local device MFA (biometrics or device code) before ticket contents are drawn. Public capture is possible without an account.

## 17. Installation

Linux is in `docs/installation-linux.md`. The app and the stores are in `docs/mobile-stores.md`. Certificates and the GmbH accounts will be added there later.

## 18. AI

The provider sits behind `@kmbhelp/ai`. A call to a provider with its own key needs `SEARCH_AI_ENDPOINT` (https), `SEARCH_AI_REGION` (EU), `SEARCH_AI_API_KEY` and `SEARCH_AI_AVV_REFERENCE`. If one is missing, search stays with the behavior of Phase 2: full text and the sentence “Hit because of category/title”. `SEARCH_AI_PROVIDER` is only the display name, delivery `grok`. The name chooses no address and does not switch to Microsoft 365 Copilot. Gemini and Deepseek use the same call with a different name and the same `SEARCH_AI_ENDPOINT`.

### Microsoft 365 Copilot, checked on 28.10.2026

Copilot is not a second value of `SEARCH_AI_PROVIDER`. Mail review does not call Copilot. On `http://127.0.0.1:5173/verwaltung/konfiguration` there is no switch for that. `SEARCH_AI_ENDPOINT` and `SEARCH_AI_API_KEY` remain empty for Copilot. The Graph address is not entered there. The client secret of the app is not entered there.

The application token arises by itself. The API and the worker exchange `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID` and `GRAPH_CLIENT_SECRET` at Microsoft for a short-lived token. This token is stored nowhere and typed in nowhere. The same three values are already in the configuration and in the local secret file. On 28.10.2026 this token carried the application rights `Calendars.ReadWrite`, `Calendars.ReadWrite.All`, `ChannelMessage.Read.All`, `Chat.Create`, `Chat.ManageDeletion.All`, `Chat.Read.All`, `Chat.ReadWrite.All`, `CopilotPackages.ReadWrite.All`, `CopilotPolicySettings.ReadWrite`, `ExternalItem.Read.All`, `Mail.Read`, `Mail.ReadWrite`, `Mail.Send`, `OnlineMeetingTranscript.Read.All`, `People.Read.All` and `Sites.Read.All`. `POST https://graph.microsoft.com/beta/copilot/conversations` with this token answered **401**. A further application token does not change that. The chat API does not accept an application without a user.

The working sign-in is the user `Helpdesk@kmbcloud.at`. For that the app registration under Authentication, Advanced settings, “Allow public client flows” must be set to Yes. Device sign-in via `https://login.microsoft.com/device` then fetches a user token. On 28.10.2026 the same call with that answered **201** and created an empty conversation. The sign-in contained the delegated rights `Sites.Read.All`, `Mail.Read`, `People.Read.All`, `OnlineMeetingTranscript.Read.All`, `Chat.Read`, `ChannelMessage.Read.All` and `ExternalItem.Read.All`. The refresh token of this sign-in lives only in `%LOCALAPPDATA%\kmbhelp\secrets.json` under `GRAPH_DELEGATED_REFRESH_TOKEN`, not in Git and not on the configuration page. Mail review does not yet read this entry.

Entered are the region `Europe` and the DPA reference. The license query `licenseDetails` for the mailbox answered with this application token **403**. The inbox answered **200**. Beta is accepted for this state; operations are not productive. Under `/v1.0` the path `copilot/conversations` does not exist.

Mail review is a process in the worker. It calls `POST {MAILCHECK_AI_URL}/api/chat` and has no endpoint in the API and no MCP tool. At most 5000 characters of the mail (headers and text) go to the model; the rest is cut beforehand. `SEARCH_AI_ENDPOINT` remains for search and for checking new skills and categories on the website. An unreadable mail answer is retried once and then marked as read. No connection leaves the mail unread.

Before the model, social-security number, IBAN, credit-card patterns and obvious dates of birth are masked. The JSON decision with `category`, `priority`, `skill`, `confidence`, `auto_reply_allowed` and `faq_slug` follows only after a JA and controls category, priority and the automatic FAQ. The decision of a created ticket is stored as `ticket_event` `model_decision`: model name, input hash, output, whether an automatic reply was sent. The ticket text is not in the event.

Every external step writes Syslog: model check, classification, retrieval and marking as read at Graph. Without mail text and without keys. Page views go to `POST /api/v1/activity` with the path without query. `GET /api/v1/staff/activity` lists `activity_log` for localhost or a signed-in staff member. Query `from` and `to` are `yyyy-mm-dd` in `+01:00`, `q` searches in actor, kind, target and detail, `format` is `txt`, `csv` or `pdf`. Without a date it is the last 30 days. In the same directory are `activity.log` for page views, `error.log` for errors, `mail.log` for mail operations and every access to `helpdesk@kmbcloud.at`, and `ki.log` for every request to the model on kmblmt1. The default is `%LOCALAPPDATA%\kmbhelp\activity.log`, on the server `/var/lib/kmbhelp/activity.log`, not in the project folder. The response does not wait for the write. `GET /api/v1/staff/logs?file=activity|error|mail|ki` reads exactly these four files, the same reader circle, the same period in `+01:00`. Without a date it is the last 7 days. `format` is `csv` or `pdf`. The page `/verwaltung/protokoll` shows each file as its own table and sets From to seven days before today and To to today.

Automatic close happens only if the category is in `SEARCH_AI_AUTO_REPLY_CATEGORIES`, confidence is at least 0.85, the model agrees, the text contains none of the masked data and `faq_slug` is a published FAQ with text. The reply is this FAQ text plus the ticket number. Otherwise the ticket stays with a human. A rule priority is not downgraded by the model.

`GET /api/v1/search` remains limited. Publicly the search text does not go to a model and not into the log. For a signed-in staff member the model can supply a rationale sentence. Hits on tickets link `/mitarbeit/ticket/{nummer}`. The stored search sentence hangs on the hash of the request, not on the plaintext.

## 19. Shop interface

The web shop creates a ticket for every decision that its administrator must make and closes it again as soon as the matter is done in the shop. Base is `/api/v1/partner/shop`. The code is in `apps/api/src/partner-shop.ts`. The detailed description with setup and tests is in `docs/shop-schnittstelle.md`.

Every request needs three headers. `X-PPC-Zeit` is Unix time in seconds. `X-PPC-Nonce` is a random sequence of 16 to 128 characters (`A-Z a-z 0-9 _ -`). `X-PPC-Signatur` is HMAC-SHA-256 in hex with the request key of the peer `shop` over five lines, separated by `\n`: method in uppercase, path with query, time, nonce and SHA-256 of the body in hex (empty body: SHA-256 of the empty string). As long as no peers file is present, that is `PARTNER_SHOP_SECRET`. The time may deviate by at most 300 seconds. A nonce is valid once; it remains 24 hours in `partner_nonce`. In addition the address must be in the allowlist of the same peer, previously `PARTNER_SHOP_IP_ALLOWLIST`. Empty blocks the interface. Per address 120 requests per minute apply. Without a key of at least 32 characters every request answers with 503.

| Call | Purpose |
|---|---|
| `GET /health` | Checks reachability and signature. |
| `POST /tickets` | Creates a ticket. Body: `shop_ref` (1 to 64 characters, unique per shop), `kunde` with `nummer` and optionally `name`, `kategorie` (`admin_entscheidung`, `bestellung`, `kunde`), `prioritaet` (`P1` to `P4`), `betreff`, `text`, optionally `bezug` with `art`, `id`, `url` and `fristhinweis` as `YYYY-MM-DD`. Unknown fields are rejected. Response 201. The same `shop_ref` creates no second ticket; the response is then 200 with `neu: false`. |
| `GET /tickets/{id}` | State of a shop ticket. `{id}` is the ticket ID such as `26-0091`. Tickets without a shop reference answer with 404. |
| `GET /tickets?kunde={nummer}` | All shop tickets of a customer. |
| `POST /tickets/{id}/kommentare` | Attaches `text` (optionally `autor`) to the handling. A closed ticket answers with 409. |
| `PATCH /tickets/{id}` | `status` is `erledigt`, `hinfaellig` or `offen`, optionally `kommentar`. `erledigt` and `hinfaellig` mark completion in advance like the Fertig button; the comment becomes Fazit if none is there yet. The worker closes the ticket on the next weekday at 23:00 with archive. A second call changes nothing. `offen` withdraws the marking and opens inactive or expired tickets. A closed ticket stays closed and answers with 409. |
| `DELETE /kunden/{nummer}` | Deletes the customer reference: reporter becomes “Shop-Kunde (gelöscht)”, the customer number disappears. |

Every response for a ticket contains `ticket_id`, `nummer`, `shop_ref`, `status` (`offen`, `in_arbeit`, `inaktiv`, `abgelaufen`, `erledigt`, `geschlossen`), `prioritaet`, `kategorie`, `betreff`, `link` to `/mitarbeit/ticket/{nummer}`, `erstellt`, `geaendert`, `geschlossen` and `neu`. The shop stores `ticket_id` and `link` on its admin action and shows the link “IT-Ticket {ticket_id}”.

Shop tickets have source `api`, type `request` and one of the categories `shop_admin_decision`, `shop_order` or `shop_customer` in the Shop group. P1 and P2 remain, P3 and P4 become P3. Email and phone of the customer do not go into the ticket; contact runs via the shop. The reporter is “Shop-Kunde {nummer}”, so no mail from KMBHelp goes to the customer either.

Notifications to the shop are sent by the worker on every run. It compares the state of every open shop ticket with the last reported state and writes changes to `partner_outbox`. `ticket.status_geaendert` reports a new status, `ticket.frist` an expired one, `ticket.geschlossen` the close, each with `vorher` and `fazit`. `ticket.antwort` reports a follow-up question of a staff member with text. What the shop itself changed does not come back. Target is the webhook address of the peer `shop`, previously `PARTNER_SHOP_WEBHOOK_URL`, body `{ id, event, zeit, daten }`, signed as above with the own webhook key, previously `PARTNER_SHOP_WEBHOOK_SECRET`, over the path of the target address. If the shop does not answer with 2xx, the worker tries after 1, 2, 4 minutes and so on, at most every 6 hours, and writes the error to `error.log`. The `id` remains the same on retries so that the shop recognizes duplicate notifications. Without address or key the worker sends nothing and also collects nothing.

The interface does not yet accept attachments.

## 20. Peers

The file has the form `{ "peers": [ … ] }`. An entry names `id`, `auth` (`bearer` or `hmac`), `secret`, `ipAllowlist` and `scopes`. The shop additionally carries `webhookSecret` and `webhookUrl`. `pnpm peers:convert` creates the file if it is missing: `mcp` from `MCP_SERVICE_TOKEN`, `shop` from the previous shop values. An existing file remains unchanged. After that the file applies, no longer the individual environment value. The old values may remain so that removing the file restores the previous path. The file does not belong in Git.

