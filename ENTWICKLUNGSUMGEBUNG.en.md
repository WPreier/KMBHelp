# Development environment — GitHub, Grok, Cursor

Target machine for development: an IT workstation, not the production server. Production is the Linux machine `kmbhelp.kmbcloud.at`. The application is named `helpdesk.kmbcloud.at`. Building and review happen in Cursor. Grok is the model. GitHub is the only source of the code.

Manufacturer: Ing. Wolfgang Preier, Penguin Power Communication (`https://ppc.at`, `preier@ppc.at`, +43 664 8585826). Co-author: Auto (Cursor Composer). See `docs/hersteller.md`.

## 1. Tools on the workstation

| Tool | Version | Purpose |
|---|---|---|
| Windows 11 or Debian/Ubuntu | current | Both are viable. iOS builds additionally need a Mac |
| Git | 2.45 or newer | |
| Node.js | 22 LTS | identical to production |
| pnpm | 9 or 10 | `corepack enable` |
| Docker Desktop or Docker Engine | current | only for local PostgreSQL 17, not a production requirement |
| Cursor | current stable release | editor and agent |
| Grok as model in Cursor | the strongest Grok model offered there for code | do not switch to a second model on the same branch on the side |
| PostgreSQL client `psql` | 17 | troubleshooting |
| A browser | current | Firefox or Chromium |

Not needed on this machine: Android Studio for everyday work (EAS builds in the cloud), a domain controller, a copy of BMD.

Check:

```bash
node -v
pnpm -v
git --version
docker --version
```

Local database:

```bash
docker run -d --name kmbhelp-pg \
  -e POSTGRES_PASSWORD=kmbhelp-dev-only \
  -e POSTGRES_DB=kmbhelp \
  -p 5432:5432 \
  postgres:17
```

This password is only for the development container. It does not go onto the server and not into GitHub.

## 2. GitHub

Repository **private**. A public repo with this domain logic is an unnecessary risk, even without credentials.

Suggestion: organization of the firm, name `kmbhelp`, default branch `main`.

Once, with an account that may administer the organization:

1. New private repository, without a license file for an open-source license. One line `Proprietary. No license granted.` in `LICENSE`.
2. Use this folder `helpdesk/` as the root of the first commit, or place its contents at the root. Recommendation: the contents become the root, so that `docs/` and `apps/` are not nested twice.
3. Branch protection on `main`: no direct push, one review, status checks `test` and `typecheck` must be green once the Actions from Phase 0 exist. Until then review is still required.
4. No GitHub Actions secrets for AD passwords. CI gets only a disposable PostgreSQL as a service container.
5. Create environments `staging` and `production` if a second host exists. Otherwise only `production`. Required reviewers for `production`.
6. `CODEOWNERS` with the GitHub names of the IT owners, once they exist as users.

`.gitignore` at least:

```gitignore
node_modules/
dist/
.expo/
.env
.env.*
!.env.example
*.pem
*.pfx
*.dump
.DS_Store
```

Commit form: `add payroll priority guard`, not “update”. One phase, one pull request.

What is never copied into an issue: real payroll lists, client names from a real case, AD passwords, Graph client secrets, screenshots with personal or client data. Invented examples are enough for errors (`Mandant Beispiel GmbH`).

## 3. Cursor

1. Install Cursor, sign in with the company account that may read GitHub privately.
2. `git clone` of the private repo, open the folder in Cursor. Not via “Upload” to a foreign agent service.
3. Set the model to Grok and leave it there while a branch is open. Switching models in the middle of a phase produces contradictory patterns.
4. Indexing of the repo on. `node_modules` stays out via `.gitignore`.
5. Project files that Cursor reads automatically:
   - `AGENTS.md` (short, points to this folder)
   - `.cursor/rules/kmbhelp.mdc`
6. First chat: paste the contents of `PROMPT.md` below the line and add: “Implement only Phase 0.”
7. Next chat, new conversation, after the PR is merged: “Read `docs/status.md` and implement only Phase 1.” Do not have the whole specification discussed a second time.
8. Agent mode may change files. Before the commit, read the diff view yourself. Especially migrations, auth and the mail worker.
9. The terminal in Cursor is fine for `pnpm test`. Do not put production access in the same terminal profile as public demos.

MCP, once Phase 8 exists: file `.cursor/mcp.json` locally, do not commit. Template `.cursor/mcp.json.example` shows only the form. The service token is in the local file.

## 4. Grok, and what Grok must not see

Grok works here as a model in Cursor on the local checkout. The chat content leaves the machine toward the model provider. Therefore:

- Do not paste real client data into the prompt to show “an example”.
- Do not open `.env` and ask the agent to explain it.
- The domain rules are already formulated in `docs/`. The agent should read these files instead of someone copying tickets from the production system into the chat.
- If later an AI provider **in the application** evaluates ticket texts, that is a different contract from the coding agent. Connect the application provider only after DPA and EU region (`docs/sicherheit.md`). The coding agent and the ticket classifier are two separate topics. A mail to `helpdesk@kmbcloud.at` is checked by the local Ollama server `http://192.168.191.131:11434`, model `gemma4:12b`. Every sender is asked. `SEARCH_AI_ENDPOINT` does not check these mails. If the server is unreachable, the mail stays unread. If a query lasts longer than 5 minutes, a ticket with low importance and the default category is created, and `helpdesk@ppc.at` receives an error mail, first via Graph and otherwise via the local Postfix. Operations are in `docs/betrieb.md`. The daily mail stays off on the workstation as long as `MAIL_NOTICE_DIGEST` is not `on`. The review status of 28.10.2026 is in `docs/schnittstellen.md`.

Grok outside Cursor (grok.com) only for questions without code excerpts from auth and without real data. Results that should apply belong as Markdown in the repo, not in a chat history.

## 5. Secrets

| Secret | Where it lives | Where it does not live |
|---|---|---|
| PostgreSQL production | `/etc/kmbhelp/api.env`, mode 0600, user `kmbhelp` | Git, Cursor chat, issue |
| This workstation | `%LOCALAPPDATA%\kmbhelp\secrets.json` for accounts, passwords and certificates, plus `dev.env` for the database URL. Only the user. The API reads both as long as `NODE_ENV` is not `production`. `.env` in the project folder takes the remaining values and must not contain a password or a certificate, because the folder lives on Google Drive | Git |
| Graph client secret | the same file | |
| AD service account | the same file | not a domain admin |
| Session key | the same file, long random values | |
| Local admin password | only Argon2id hash in the database, table `staff`, column `password_hash`. The website cannot change it. `LOCAL_ADMIN_PASSWORD` applies only for the moment of `pnpm install:helpdesk` | do not keep in plaintext, not in `secrets.json` |
| Expo token | machine of the person who builds stores, or EAS secret | not needed on the Linux helpdesk |
| GitHub | personal access or SSH key | |

Template of the variable names, without values, is `.env.example` and is created in Phase 0.

## 6. Production, briefly

Linux, Node 22, PostgreSQL 17 on the same machine or an internal database machine, nginx or Apache in front, TLS with the firm’s certificate. Three systemd units: `kmbhelp-api`, `kmbhelp-worker`, `kmbhelp-web`. The exact guide is in `docs/installation-linux.md`.

The server needs outbound connections to Microsoft Graph and to the later chosen AI provider, and an inbound LDAPS connection to `MADC1.kmbcloud.at:636`. Port 443 public only if anonymous reports from outside are intended. Staff and admin paths remain limited by allowlist to the firm network, even if the API has the same host. Production accepts only `192.168.36.0/24` and `192.168.191.0/24`. In production, loopback is not free without sign-in. A forwarded address counts only if the socket is the API or loopback. Syslog goes first to `192.168.191.215` port 514 UDP, name `KMBHelp`, facility `local0`, time `+01:00`, format RFC 5424, and can afterwards be changed on the configuration page. `SYSLOG_NAME`, `SYSLOG_FACILITY` and `SYSLOG_UTC_OFFSET` are in `.env`.

Time via NTP. Without a correct clock the 72-hour deadline and the calendar are wrong.

## 7. iOS and Android

One Expo codebase in `apps/mobile`. Everyday testing via Expo on a device preview in the firm network against a staging URL. Store builds not from the helpdesk server.

Apple

- An Apple Developer account of the GmbH, not of a private employee.
- A Mac only in case local signing is required. With EAS Build the Mac can be omitted; the Developer account cannot.
- Set the app id, for example `at.kmbcloud.helpdesk`.
- Internal distribution via TestFlight before anything sits in the public App Store. For a purely internal app the public store is the wrong place; Apple Business Manager or TestFlight are enough.

Google

- Play Console account of the GmbH.
- Internal test track.
- App id the same reverse domain.

The click path is in `docs/mobile-stores.md`. The first sentence says that certificates, store policies and the GmbH accounts will be added later.

Local MFA of the app (biometrics or device code) is in addition to server MFA. It protects the device; it does not replace LDAPS.

## 8. Order of the first week

1. Private GitHub repo and branch protection.
2. This tree as commit `add kmbhelp specification`.
3. Open Cursor, choose Grok, Phase 0.
4. Read the PR, merge, locally `pnpm test`.
5. Only then Phase 1.
6. In parallel, clarify the questions from `PROMPT.md` (Graph, LDAPS, AI provider, logos, URLs, IP network). Without these answers, Phases 0, 1, 2 and 5 are still buildable. Phases 3, 4 and 6 wait for the access.

## 9. Hourly database backup

The backup sits in the same folder as the access log: `%LOCALAPPDATA%\kmbhelp\backups`. The file is named `kmbhelp-yyyyMMdd-HH.backup` and is a `pg_dump` in custom format. Files older than seven days are deleted by the script. The password stays in `dev.env` and is not in the task scheduler.

The script in the repository is `scripts/backup-database.ps1`. The scheduled task `KMBHelp-Database-Backup` starts the copy under `%LOCALAPPDATA%\kmbhelp\backup-database.ps1`, hourly, as long as this Windows user is signed in. A dump does not belong in Git and not on the storage drive. On the Linux server `docs/installation-linux.md` applies: there `scripts/backup-database.mjs` backs up to `/var/backups/kmbhelp`.

Restore, only onto an empty test database:

`pg_restore --dbname postgresql://…/kmbhelp_restore --clean --if-exists datei.backup`

## 10. Test residue

The database tests load the workstation environment so that they use the same local database `kmbhelp`. Integration tests write into this database. Each such test remembers its rows and deletes them at the end of the test via `deleteTestResidue` in `packages/db/src/testing/cleanup.ts`. `createTestStaff` enters the person into this list as soon as the test hands them over. After the entire API test run, `sweepTestArtifacts` additionally cleans up: addresses on `@example.com` and `@example.invalid`, display names `Phase*`, `Dash Agent`, `Dash Lead`, `Dash Other`, `Test Staff` and `Factory Tester`, break-glass users `breakglass-*`, directory test accounts `agent-<kennzeichnung>@kmbcloud.at`, tickets with a UUID in the subject, suppliers `Dash *` and `Scan AG` with purpose `Scan`, and the related events. The triggers for append-only rows are switched off and on again in the same transaction for this. Helpdesk and the named staff members do not fall under these patterns. The test row `automation@kmbhelp.invalid` is removed by migration `0011_remove_automation_staff`. The application itself does not delete staff. `pnpm test` runs the packages one after another so that cleanup at the end of the API tests does not delete a row that another package is currently checking.

## 11. Minimum check before the first real user

- Public ticket list does not show a created subject.
- Departed AD account (in a test OU) no longer gets in, even though the passkey is still on the device.
- Second delivery of the same mail does not create a second ticket.
- A change on the 2nd of the month without an exception reason fails.
- Backup of the helpdesk database was restored once, not only copied.
- `ADMIN_IP_ALLOWLIST` checked from a mobile network: admin page refuses.
