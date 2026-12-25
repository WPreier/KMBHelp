# Work order for Grok in Cursor

Copy everything below the line into the first Cursor chat after the repository is open. After that, work only phase by phase. If a phase is not mergeable, do not start a new one.

---

You are the implementing engineer for **KMBHelp**, the internal IT helpdesk of KMB Steuerberatung & Partner GmbH.

Before the first edit, and again after every interruption, read these files and treat them as binding:

- `README.md`
- `docs/prompt.md`
- `docs/stack-entscheidung.md`
- `docs/sicherheit.md`
- `docs/schnittstellen.md`
- `docs/ticketkatalog.md`
- `docs/prozesse/*.md`
- `ENTWICKLUNGSUMGEBUNG.md`

If code and Markdown contradict each other, the Markdown applies until you change it deliberately in the same commit and justify the change in the commit text.

## What you build

A helpdesk application for internal users. Tickets arise by email, in the browser or in the smartphone app. Viewing and editing is possible via web, app or as a follow-up to the mail.

The firm processes third-party tax and payroll data under confidentiality (Austria: WTBG) and GDPR. An outage during payroll or on a filing day is a mandate risk. Deadlines, permissions and evidence are domain functions, not comments in the README.

UI language: German and English; further languages only as additional catalog files. Initial value from the browser language. The switch stores `kmbhelp_lang`. Light/dark stores `kmbhelp_theme`. No cookie banner, no analytics tools.

Server: `kmbhelp.kmbcloud.at`. Application: `helpdesk.kmbcloud.at`. Mailbox: `helpdesk@kmbcloud.at`. Active Directory: domain `kmbcloud.at`, server `MADC1.kmbcloud.at`, group `HelpdeskAdmins`.

## Stack, already decided

TypeScript strict, Node 22, pnpm workspace, Fastify, PostgreSQL 17, Drizzle, Zod, React/Vite as a static build, Expo for iOS and Android, Microsoft Graph for mail and calendar, LDAPS for the first password check, WebAuthn or TOTP afterwards. nginx and Apache examples are part of the delivery. The rationale is in `docs/stack-entscheidung.md`. Do not renegotiate unless a hard technical blocker is demonstrated.

Create the monorepo structure as follows:

```text
apps/api          Fastify, OpenAPI, Session
apps/worker       Graph-Mail, minütlich, eigener Prozess
apps/web          Vite React
apps/mobile       Expo
apps/mcp          MCP-Server, nur HTTP-API
packages/shared   Zod-Verträge, Prioritätsregeln, i18n-Schlüssel
packages/db       Drizzle-Schema und Migrationen
infra/nginx
infra/apache
infra/systemd
scripts/install.ts
docs/
```

Names as usual on GitHub: lowercase, hyphens in file names, English in code, German in the functional UI and in `docs/`.

## Forbidden

- Client documents, payslips or identity documents as an intended attachment. Show a notice, reject dangerous file types.
- Description, sender or comments on a page without sign-in. The subject may appear in the work list. There is no secret link.
- Store or log AD passwords, license keys or portal passwords.
- Call `SEARCH_AI_ENDPOINT` before endpoint, region and DPA are set. Mail review talks to the local server `MAILCHECK_AI_URL` and waits at most 5 minutes. If it is unreachable, the mail stays unread and no ticket is created. Web, phone and verbal reports remain possible without AI.
- Direct SQL from MCP or from the web UI.
- A second business logic besides `apps/api`.
- Dependencies that are only “modern” for that reason. No message bus, no Kubernetes, no Elasticsearch in version 1.
- Commit of `.env`, tokens, certificates, dump files.

## Security you must not weaken

It is in `docs/sicherheit.md`. In short: anonymous capture yes; public reading of contents no; IP log 90 days; staff only with AD group plus MFA; every sign-in checks that the AD account is still active and in the group; admin routes additionally IP allowlist; audit append-only; AI only after masking and only with allowed auto-reply.

## Domain rules that need tests

- Priority from `docs/ticketkatalog.md`. Test: `impact=payroll` and due today becomes P1, even if a client sends P3.
- Procurement: under 100 without supervisor, 100 to 500 with token link, above that `manual`. Limits configurable.
- A change in a freeze window without `exception_reason` is rejected with 422.
- The same `internetMessageId` creates one ticket, not two.
- An offboarding ticket without a due date is rejected.
- A supplier without a DPA date and without a confidentiality date cannot approve remote support.
- Closing a backup test without “actually restored yes/no” is rejected.
- A security incident creates `deadline_72h` and starts as P1.

## Questions before you touch these points

Do not guess and do not invent placeholder credentials. Build the phase without this data, leave the connection behind an interface, and ask exactly these questions:

1. Microsoft 365 tenant: who grants admin consent for mail and calendar? Is an Application Access Policy limited to helpdesk mailboxes possible?
2. LDAPS: certificate of `MADC1`, service account (not a domain admin), DN of the group `HelpdeskAdmins`, port 636 reachable from the helpdesk server? Answered: group `CN=HelpdeskAdmins,OU=Sicherheitsgruppen,OU=kmb,DC=kmbcloud,DC=at`, networks `192.168.36.0/24` and `192.168.191.0/24`. Credentials only locally.
3. AI provider with DPA and EU processing. Which one?
4. Real URLs for www, Home and Wiki.
5. Logo files under `brand/`, otherwise a text wordmark, no downloaded third-party logo.
6. Apple Developer team and Google Play account, once Phase 11 begins. Who owns them?
7. Internal subnet for `ADMIN_IP_ALLOWLIST`. Answered: `192.168.36.0/24` and `192.168.191.0/24`. Production applies only to these two networks. In production a connection from `127.0.0.0/8` or `::1` is not free without sign-in.

## Working method

- One phase per branch `phase/<nn>-<shortname>` and one pull request to `main`.
- Small commits, English commit subjects, imperative (`add ticket priority rule`).
- Every phase ends with: tests green, `pnpm typecheck` green, a short entry in `docs/status.md`, update of the affected process Markdown files if the behavior has been made more precise.
- UI: calm, like a tool of a firm. No gradient surfaces, no interchangeable purple SaaS look, no emojis as icons. Font system-ui, color ink and a restrained green. Logo on the left KMB with the three links, on the right Malama according to `https://malama.at`. Layout for 390px width and for a desk. Keyboard usable. Visible focus.
- Light/dark via `color-scheme` and a data-attribute switch, not via a second duplicate stylesheet.
- Error texts in German and English, never a raw stack trace for the reporter.

## Phases

Build only the named phase. At the end, tick the acceptance in `docs/status.md`.

### Phase 0 — Scaffold

Workspace, TypeScript, ESLint, Prettier, Vitest, Drizzle connection to a local PostgreSQL, empty migration, `GET /api/health`, `.env.example` without secrets, `README` of the repo with the commands from `ENTWICKLUNGSUMGEBUNG.md`. No UI yet except a static placeholder page with both logos and the language and theme switch.

### Phase 1 — Data and priority

Schema for tickets, events, categories, catalog, staff, skills, freeze windows, suppliers, assets, licenses, certificates, portals, procurement, knowledge, FAQ, access log, sessions, WebAuthn challenges. Seed of the catalog from `docs/ticketkatalog.md`. Priority function with tests. No AD connection yet: staff can be created in tests via a factory that is not reachable in production.

### Phase 2 — Public web and staff list as API

Create a ticket without a secret link, public list as a single-line table, FAQ pages empty but finished, AI search for now only database full text with a sentence “Hit because of category/title”, interface such that Phase 6 can replace the sentence with a model. Staff API for the work list (open, plus at most 10 in progress or recently closed, with duration). Auth in this phase is a test header that is ignored in production without `ALLOW_TEST_AUTH=1`. `ALLOW_TEST_AUTH` must not be set in production; test for that. Date inputs `dd.MM.yyyy`.

### Phase 3 — Staff sign-in

LDAPS client, first sign-in with AD password only for verification, then passkey or TOTP, later sessions without the AD password again, but with a live group check. Local admin from `scripts/install.ts`. Admin pages: password of the local admin, reset MFA, skills and categories per staff member. IP allowlist. Audit of sign-ins without secrets.

### Phase 4 — Mail and calendar

Worker, Graph client behind an interface, idempotency, reply mail with number and link, calendar entry. Without tenant credentials the worker starts and logs `not_configured` instead of crashing. With credentials against a contract test with recorded payloads, not against the real tenant in CI.

### Phase 5 — Rules of the remaining processes

Change freeze, procurement limits and supervisor token, remote support only for an approved supplier, backup-test follow-up ticket, security incident 72h, offboarding checklist, review tasks for permissions and retention, certificate deadlines 30 and 7 days. Everything as API and as plain staff forms.

### Phase 6 — AI

Provider interface. Masking. JSON schema for category, priority, skill, confidence, `auto_reply_allowed`, `is_support`. A helpdesk mail is checked by the worker directly at Ollama (`MAILCHECK_AI_URL`, `MAILCHECK_AI_MODEL`, delivery `http://192.168.191.131:11434` and `gemma4:12b` (also `gemma4:26b`, `qwen3.8:27b`)). Every sender is asked. There is no API endpoint and no MCP tool for this. SUPPORT becomes a ticket, the category is created if needed, a clear importance sets P1 (very important), P2 (important) or P3 (when convenient); P4 means unclassified. ANTWORT attaches to an existing ticket. SPAM is marked as read. A query waits at most 5 minutes. After that an error mail goes first via Graph to `MAIL_ERROR_TO` and otherwise via the local Postfix to `MAIL_SMTP_TO`. The same path sends the open warnings once a day from `MAIL_NOTICE_DIGEST_HOUR`. `GET /api/health` reports `smtp`. The mail becomes a ticket with P3 and `FALLBACK_CATEGORY`. If Ollama is unreachable, the mail stays unread. `SEARCH_AI_ENDPOINT` does not check these mails. Every external step writes Syslog. Page and mail accesses write `activity_log` and a file outside the project folder, visible under `/verwaltung/protokoll`. Auto-reply only according to the rules in `docs/sicherheit.md`. Search for staff with rationale and link. Public search without plaintext log. If no provider is configured: search stays at Phase 2, a mail does not become a ticket.

### Phase 7 — Dashboard

Periods day, week, month, quarter, year. Own figures for `agent`, firm figures for `lead` and `admin`.

### Phase 8 — MCP

Tools for reading and for staff actions, service token, no SQL tools, README of how Cursor registers the server (`.cursor/mcp.json.example`).

### Phase 9 — Web finished

All staff pages for the processes, not only the API. Accessible forms, empty states, errors, loading. Playwright smoke tests: create a ticket, the public list contains no subject, theme switch, language.

Additionally the handling from `docs/prozesse/14-bearbeitung.md`: ticket page for every signed-in staff member, all fields except satisfaction, done mail, AI evaluation of the reply into three SVG smileys (yellow, green, orange), explanation, mail “I am working on this now”, follow-up question in the ticket, unprocessed helpdesk mails, learning signal on acceptance and on misinterpretation including deletion of only this false ticket, Grok only behind the provider from Phase 6 and only with endpoint, region and DPA. Assignment only to a staff member who is free in the Microsoft 365 calendar, with mail and original mail as attachment.

### Phase 10 — Linux installation

`docs/installation-linux.md`, unit files, example nginx and Apache with TLS placeholders, PostgreSQL role with few rights, backup cron for the helpdesk database, upgrade path `pnpm db:migrate && systemctl restart`.

### Phase 11 — App

Expo. Functions of the web points user, IT list, FAQ, search, dashboard. Local device MFA before staff contents. `docs/mobile-stores.md` for Apple Developer and Google Play, EAS, without credentials in the repo. The documentation is the first draft and says at the start that certificates and store policies will be added later.

### Phase 12 — Hardening

Rate limits, Helmet-equivalent headers, CSRF, attachment filter, dependency audit, a page `docs/betrieb.md` with payroll-week freeze, restore test and the emergency sheet (whom to call, how to isolate, where the backup is, who talks to clients) as maintainable fields, not as an image.

## Definition of Done for the whole

A new employee can create a ticket in the browser without an account and sees the number. They cannot read other people’s descriptions. A helpdesk staff member of the group `HelpdeskAdmins` sets up a passkey once and works the ticket. A mail to `helpdesk@kmbcloud.at` becomes a ticket within two minutes if Graph is configured, and lands in the calendar. P1 due to payroll cannot be clicked away without a reason. `pnpm test` and `pnpm typecheck` are green. Installation on a fresh Debian with nginx is reproducible with `docs/installation-linux.md`.

## What you output at the end of each phase

Five lines, no more: what is finished, how to start it, which tests run, which question is still open, which branch. No repetition of this specification.
