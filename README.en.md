# KMBHelp — Specification and development environment

Package for **KMB Steuerberatung & Partner GmbH**.

**License:** [Apache License 2.0](LICENSE) — Open Source. Details in [`docs/lizenz.md`](docs/lizenz.md) and [`NOTICE`](NOTICE).

**Manufacturer:** Ing. Wolfgang Preier, Penguin Power Communication, Sportplatzgasse 3, 7441 Pilgersdorf, Austria · https://ppc.at · preier@ppc.at · +43 664 8585826  
**Authors:** Ing. Wolfgang Preier · Co-author Auto (Cursor Composer) · Co-author of the shop interface Claude (Anthropic) — see [`docs/hersteller.md`](docs/hersteller.md).

Brand name of the application: **KMBHelp**
Server: `kmbhelp.kmbcloud.at`  
Application: `helpdesk.kmbcloud.at`
Mailbox: `helpdesk@kmbcloud.at`

The functional specification is in `docs/` and in `PROMPT.md`. Phase 3 signs staff in: directory, passkey or TOTP, local admin. Startup checks `MADC1.kmbcloud.at` and writes Syslog according to RFC 5424. The first recipient is `192.168.191.215` port 514 UDP, the name `KMBHelp`, the facility `local0`, the time `+01:00`. The configuration page changes and checks every value. Administration reads `HelpdeskAdmins` and deactivates missing staff without deleting them. In production, loopback does not open administration without sign-in. The ticket list exists only after sign-in. Production accepts only `192.168.36.0/24` and `192.168.191.0/24`. Settings without a secret are in `.env` in the project folder. A stored value without a secret lives in `app_setting` and takes precedence over `.env`. Delivery defaults are in `ConfigDefaults.md`. The mail worker is Phase 4.

| File | Contents |
|---|---|
| [docs/prompt.md](docs/prompt.md) | Functional request: scope, processes, interfaces. |
| [PROMPT.md](PROMPT.md) | Ready-to-copy work order for Grok in Cursor. Phases, prohibitions, acceptance. |
| [ENTWICKLUNGSUMGEBUNG.md](ENTWICKLUNGSUMGEBUNG.md) | Machine, GitHub, Cursor, Grok, secrets, build, iOS, Android. |
| [docs/installation-linux.md](docs/installation-linux.md) | Debian, systemd, nginx or Apache, PostgreSQL role, backup, upgrade. |
| [docs/auslieferung-seda.md](docs/auslieferung-seda.md) | SeDat, Seda, API route and certificate for `helpdesk.kmbcloud.at`. |
| [docs/betriebsskizze.drawio](docs/betriebsskizze.drawio) | Processes, directories, storage, API, MCP, mail, calendar and AI. |
| [docs/stack-entscheidung.md](docs/stack-entscheidung.md) | Why TypeScript, PostgreSQL, Fastify, Vite, Expo. |
| [docs/stack-bruch.md](docs/stack-bruch.md) | Plan to lift the version fences (Node 22, TypeScript 5, Zod 3, Expo 54). |
| [docs/bibliothek-update.md](docs/bibliothek-update.md) | Plan for updating all included libraries. |
| [docs/sicherheit.md](docs/sicherheit.md) | WTBG, GDPR, what may be public and what may not. |
| [docs/sicherheitsreport.md](docs/sicherheitsreport.md) | Crypto inventory, RSA/ECDSA migration, `pnpm security:report`. |
| [docs/cra/](docs/cra/) | CRA evidence, SBOM, sealing with ppc-sealservice (`pnpm cra:evidence`). |
| [SECURITY.md](SECURITY.md) | Report vulnerabilities (manufacturer PPC). |
| [docs/schnittstellen.md](docs/schnittstellen.md) | Mail, web, admin, API, MCP, Graph, AD. |
| [docs/ticketkatalog.md](docs/ticketkatalog.md) | Domain cases, priority, catalog. |
| [docs/prozesse/](docs/prozesse/) | One Markdown file per process. |
| [docs/lizenz.md](docs/lizenz.md) | Apache-2.0 license, NOTICE, SPDX in the source files. |
| [docs/shop-schnittstelle.md](docs/shop-schnittstelle.md) | Interface to the web shop: calls, signature, notifications, setup, tests. |
| [docs/hersteller.md](docs/hersteller.md) | Manufacturer, address, web, email, phone, authors. |
| [LICENSE](LICENSE) | Full text of the Apache License 2.0. |

## Development

Tools and the local PostgreSQL container are in [ENTWICKLUNGSUMGEBUNG.md](ENTWICKLUNGSUMGEBUNG.md). Node 22 and pnpm 10.

```bash
node -v
pnpm -v
git --version
docker --version

docker run -d --name kmbhelp-pg \
  -e POSTGRES_PASSWORD=kmbhelp-dev-only \
  -e POSTGRES_DB=kmbhelp \
  -p 5432:5432 \
  postgres:17

pnpm install
cp .env.example .env
```

On Windows PowerShell the copy command is likewise `cp .env.example .env`.

Enter the password of the local container in `.env`. The file stays outside Git.

```bash
pnpm db:migrate
pnpm db:seed
pnpm test
pnpm typecheck
pnpm dev
```

`pnpm dev` starts the API on `http://127.0.0.1:3000` and the page on `http://127.0.0.1:5173`. Health: `GET /api/health`. Without a reachable database the API answers with 503.

The mail worker (`pnpm dev:worker`) reads `helpdesk@kmbcloud.at` according to `WORKER_SCHEDULE` once the Graph values are set. Every mail goes to the local Ollama server `MAILCHECK_AI_URL`, model `MAILCHECK_AI_MODEL`. SUPPORT becomes a ticket, including with a new category. A clear importance sets P1 (very important), P2 (important) or P3 (when convenient); P4 means unclassified. ANTWORT attaches to an existing ticket. SPAM is only marked as read. Possible models: `gemma4:12b`, `gemma4:26b`, `qwen3.8:27b`. The reply to the reporter is a draft with subject KMBHelp Ticket, ticket data and the original mail as original.eml on the ticket. It sits as a draft in the Drafts folder of `helpdesk@kmbcloud.at`. It is not sent. The error mail after a query lasting more than 5 minutes goes first via Graph to `MAIL_ERROR_TO`. If that fails, the local Postfix sends it to `MAIL_SMTP_TO`. The same path sends the open warnings once a day from `MAIL_NOTICE_DIGEST_HOUR`. `GET /api/health` reports `smtp` as `up` or `down`. Operations are in `docs/betrieb.md`. The first free staff member gets an appointment with subject `Neues Ticket` plus the mail subject, the complete mail and a direct link. If Ollama is unreachable, the mail stays unread and nothing is created. The check has no API endpoint and no MCP tool. Without Graph credentials the worker logs `not_configured` and does not crash. `GET /api/health` shows the worker; the page remains reachable. Access to pages and mails is in the log under `/verwaltung/protokoll`. The dashboard is under `/mitarbeit/dashboard`. A staff member sees their own figures; lead and admin see the firm. The pie chart counts each report once and adds up to 100 percent. An overdue remote-support session links to `/mitarbeit/ticket/{nummer}`. There a staff member works the open ticket. Satisfaction is set only by the user's reply, and only with a configured AI provider. The hourly database backup sits next to the access log; see `ENTWICKLUNGSUMGEBUNG.md`. The MCP server speaks only the HTTP API. Cursor registers it as shown in `.cursor/mcp.json.example`. The service token stays outside Git.

Only one phase per branch. Do not guess external access (AD, Graph, AI provider).

## Logos

The header uses the light and dark files from `brand/`. On the left KMB Steuerberatung, on the right Malama according to `https://malama.at`. Fine work on the surfaces follows.
