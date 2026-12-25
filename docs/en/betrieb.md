# Operations

This page is for the admin who keeps the application `helpdesk.kmbcloud.at` running on the server `kmbhelp.kmbcloud.at`. First setup is in `docs/installation-linux.md`. A dedicated Ollama machine with `gemma4:12b` and `qwen3.8:27b` and the connection via `MAILCHECK_AI_URL` is described in `docs/ollama-debian.md`. The firm sets the firewall according to company rules. This page contains no iptables rules.

## Services

API, worker, `kmbhelp-web` and the TLS proxy:

```bash
systemctl status kmbhelp-api kmbhelp-worker kmbhelp-web sedat seda postfix
```

With Apache the web server is named `apache2`. A restart after a change to the API or the worker:

```bash
sudo systemctl restart kmbhelp-api kmbhelp-worker
```

Postfix and the web server stay up as long as their files have not changed.

Health:

```bash
curl -fsS https://helpdesk.kmbcloud.at/api/health
```

`worker` is `up`, `down` or `not_configured`. `smtp` is `up` if Postfix accepts a connection on `MAIL_SMTP_SERVER` and `MAIL_SMTP_PORT`, otherwise `down`. `down` for worker or Postfix does not make the website unreachable. The response stays 200 as long as the database answers. `not_configured` means: the Graph values are missing, the worker does not crash. The result for Postfix is held for 30 seconds so that every query does not reconnect.

The dashboard under `/mitarbeit/dashboard` shows the ticket figures. The services are under `/verwaltung/tests`, for administrators only: database, mail worker, Postfix, directory, helpdesk mailbox, Ollama and Syslog. To the left of each service is the T button. It checks only this service and then sets the green check or the red cross. Green means the service answers. Red means it reports an error or is unreachable. For the directory, a readable, unexpired certificate, an open LDAPS connection and a search with the service account count. The mailbox is in order if Graph sign-in is accepted. Syslog is green as soon as a target is set. UDP does not confirm receipt.

## Updating

The release stored on GitHub is the branch `main`. `phase/12-haerten` remains on an older state.

```bash
cd /opt/kmbhelp
sudo -u kmbhelp git fetch origin
sudo -u kmbhelp git checkout main
sudo -u kmbhelp git pull --ff-only origin main
sudo -u kmbhelp pnpm install --frozen-lockfile
sudo -u kmbhelp pnpm --filter @kmbhelp/web build
sudo -u kmbhelp pnpm db:migrate
sudo -u kmbhelp pnpm peers:convert
sudo systemctl restart kmbhelp-api kmbhelp-worker kmbhelp-web
```

`pnpm peers:convert` writes `/etc/kmbhelp/peers.json` if the file is missing. The output names only the identifiers, no keys. An existing file remains. After that the peers `mcp` and `shop` apply. The old values in `/etc/kmbhelp/kmbhelp.env` remain.

After the web build, root restarts `kmbhelp-web`: `sudo systemctl restart kmbhelp-web`. The service listens on `127.0.0.1:8005`, reads `/opt/kmbhelp/apps/web/dist` and serves `index.html` for `/anmelden` and the other React paths. It reads the PROXY preamble from SeDat. Port 8004 stays with Seda. The templates are in `docs/auslieferung-seda.md`. A KMBHelp update does not rewrite `/etc/sedat` and `/etc/seda`. `sedat` has no `reload`; after a SeDat change `systemctl restart sedat`.

`git status` must be clean afterwards. A local change in `/opt/kmbhelp` does not belong on the server.

## CRA evidence and sealing

Evidence for the Cyber Resilience Act lives under `/var/lib/kmbhelp/cra/` (not in Git, not public). Generate as user `kmbhelp`:

```bash
cd /opt/kmbhelp
sudo -u kmbhelp pnpm cra:evidence
# Mit Mandant (PPCSEAL_CLIENT + PPCSEAL_SECRET in /etc/kmbhelp/kmbhelp.env):
sudo -u kmbhelp pnpm cra:evidence -- --seal
```

Documentation: `docs/cra/`. Seal service: `PPCSEAL_URL` (production `https://seals.ppc.at`).

## Version

The state is in `version.md` in the project root. On the server that is `/opt/kmbhelp/version.md`. The release is named `V 0.4.43`: major, minor, patch. Every update on `kmbhelp` increases the patch and gets a section with date, commit and a summary in the same commit. The minor place increases only when Wolfgang says so explicitly. The major place increases only when the customer actually works with KMBHelp. The `version` in `package.json` is not a customer release.

Secrets are in `/etc/kmbhelp/kmbhelp.env`, not in the repository. The file is not overwritten during an update. `pnpm db:migrate` reads the database URL from it if it is missing in `.env`. nginx and Apache under `/etc` likewise remain untouched. The placeholder `192.0.2.10` and an empty `SESSION_SECRET` survive an update.

## If the page answers 500

The start page comes from nginx out of `/opt/kmbhelp/apps/web/dist`. `/opt/kmbhelp` must have mode `0751` so that `www-data` can enter the directory. `0750` yields the nginx error 500 even though `index.html` exists. `.env` stays `0600`.

```bash
chmod 751 /opt/kmbhelp
```

An empty `SESSION_SECRET` in `/etc/kmbhelp/kmbhelp.env` ends the API before it listens. `journalctl -u kmbhelp-api` then shows `SESSION_SECRET must be set in production`. A new value is created with `openssl rand -base64 48`. Then `sudo systemctl restart kmbhelp-api`.

`API_HOST` is the internal address of the server, `192.168.36.55`. The same address is in `proxy_pass`. `127.0.0.1` is not accepted by production. `192.0.2.10` is only the placeholder in the guide. If it remains in nginx, `/api/` goes nowhere.

Under `location /api/`, `proxy_read_timeout` and `proxy_send_timeout` must be at least `360s`. Otherwise nginx aborts KI-Mailtest before Ollama answers, and the page shows only “Die Daten konnten nicht geladen werden.” The template is in `infra/nginx/helpdesk.conf`.

If only the database or the API changed, migration and restart are enough:

```bash
cd /opt/kmbhelp
sudo -u kmbhelp pnpm db:migrate
sudo systemctl restart kmbhelp-api kmbhelp-worker
```

## Sign-in

The page `/anmelden` shows no introductory text on domains and ticket rights. The button is named Mit Passwort anmelden. Below that is the passkey field. It applies together with the email above. An error message is directly under the heading, in red. A rejected password, a missing account and an unreachable directory do not remain without text. After sign-in it says “Angemeldet als Administrator mit …” or “Angemeldet als Benutzer mit …”, with the email of the signed-in account, below that Abmelden. Sign-out ends the session in the database and deletes the sign-in cookies. Below that the page shows the QR code and the readable code for 1Password or an authenticator app. A field and the button Teste Passkey jetzt check the entered number and write “Passkey akzeptiert” or “Passkey falsch”. At the next sign-in, email and the six-digit code are then enough. Every sign-in, the check and sign-out go to the activity log and additionally via Syslog. Opening the page `/anmelden` likewise. The local admin from `ADMIN_IP_ALLOWLIST` enters administration with username and password. The sign-in name is then shown at the top right.

A local admin is created only by `pnpm install:helpdesk`. The same command replaces it if it already exists: the old account is deleted and created with the new username and password. Domain accounts remain. Username and password are afterwards in no file, only the hash in the table `staff`. Without this row, sign-in checks the entered account in Active Directory.

The public page and the app name no staff names and no calendar. `GET /api/v1/staff/assignable` and `GET /api/v1/staff/:id/availability` answer 401 without a completed session. A service sends `Authorization: Bearer` and the value of `MCP_SERVICE_TOKEN`. In production a connection from `127.0.0.0/8` does not remain free without sign-in, and the API accepts only `192.168.36.0/24` and `192.168.191.0/24`. An anonymous ticket is assigned to nobody. The ticket list exists only after sign-in.

`LOG_ROTATE_DAYS` is set to 30. The worker checks once a day, from midnight. If the log files are that old, it renames `activity.log`, `error.log`, `mail.log` and `ki.log`. The new name ends in `_ddMMyyyy`, for example `activity.log_07112026`. After that the files start empty.

Every rejected sign-in and every other error writes a line to `/var/lib/kmbhelp/error.log`. A page view writes to `/var/lib/kmbhelp/activity.log`, a mail operation and every access to `helpdesk@kmbcloud.at` to `/var/lib/kmbhelp/mail.log`, every model request to `/var/lib/kmbhelp/ki.log`. The same lines of pages and mails are in `activity_log`. The file is written after the response; the request does not wait for the disk. Password, database URL and certificate text are not in it. The mail text is only masked in `ki.log`. The check “Das Dienstkonto kann nicht suchen.” is in `error.log`.

## Configuration

The page is `https://helpdesk.kmbcloud.at/verwaltung/konfiguration`. It is reachable from `192.168.36.0/24` and `192.168.191.0/24` with sign-in. On the server itself the same sign-in applies in production.

The configuration is alphabetical. Older names such as `OLLAMA_URL`, `SMTP_SERVER`, `NOTICE_DIGEST` and `AI_ENDPOINT` are still read as long as the new name is empty. Values without a secret are stored by the page in the database and in `.env`. A secret, including `MAIL_SMTP_PASSWD` and `LDAPS_CA_PEM`, is not written by the page on the production server. It is in `/etc/kmbhelp/kmbhelp.env`. Then restart the API and the worker. The dedicated Syslog server and Local SMTP blocks are removed from this page. Syslog and SMTP remain as individual fields in the list. The T button at the services checks reachability; it does not send mail.

This workstation does not read `/etc/kmbhelp/kmbhelp.env`. The local file is `.env` in the project folder. Empty keys are then filled by `%LOCALAPPDATA%\kmbhelp\dev.env`, then `%LOCALAPPDATA%\kmbhelp\secrets.json`. A stored value without a secret from the database applies at the next start before both files.

In the local `.env` these entries must be present, because they describe this machine and the central file does not supply them:

- `DATABASE_URL`
- `API_HOST` with `127.0.0.1`
- `API_PORT`
- `PUBLIC_ORIGIN` with `http://127.0.0.1:5173`

The same four names are on the server with the server values. `API_HOST` there is the internal address, `PUBLIC_ORIGIN` is `https://helpdesk.kmbcloud.at`.

The configuration page writes secrets locally to `secrets.json` and not on the server. They can be in the local `.env`, otherwise in `secrets.json`. On the server they are in `/etc/kmbhelp/kmbhelp.env`:

- `SESSION_SECRET`
- `LDAPS_BIND_PASSWORD`
- `LDAPS_CA_PEM`
- `GRAPH_CLIENT_SECRET`
- `MAIL_SMTP_PASSWD`
- `SEARCH_AI_API_KEY`
- `OPENROUTER_API_KEY`
- `SEARCH_MODEL_PASSWORD`
- `SEARCH_MODEL_API_KEY`
- `MCP_SERVICE_TOKEN`
- `PARTNER_SHOP_SECRET`
- `PARTNER_SHOP_WEBHOOK_SECRET`
- `DATABASE_URL` additionally, because the server process reads it from there

After conversion the service keys additionally live in `/etc/kmbhelp/peers.json`, mode `0600`, owner `kmbhelp`. The file stays outside Git. The API reads it again on every service call. The worker reads the shop key on every run.

`LOCAL_ADMIN_PASSWORD` remains only for the one-time command `pnpm install:helpdesk` in the shell. Afterwards it is not stored.

In the central file `/etc/kmbhelp/kmbhelp.env` all remaining entries can be present. A value without a secret that is stored on the configuration page applies afterwards before the file. These are:

`ALLOW_TEST_AUTH`, `EMAIL_AUTH_DOMAINS`, `ADMIN_IP_ALLOWLIST`, `API_HOST`, `API_PORT`, `API_TLS_CERT`, `API_TLS_KEY`, `API_TLS_CLIENT_CA`, `API_TLS_REQUIRE_CLIENT`, `API_TLS_REQUIRED`, `MCP_IP_ALLOWLIST`, `PEERS_FILE`, `PUBLIC_ORIGIN`, `LDAPS_URL`, `LDAPS_BIND_DN`, `LDAPS_BASE_DN`, `LDAPS_GROUP_DN`, `LDAPS_CA_FILE`, `SYSLOG_HOST`, `SYSLOG_PORT`, `SYSLOG_NAME`, `SYSLOG_FACILITY`, `SYSLOG_UTC_OFFSET`, `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, `GRAPH_MAILBOX`, `ONCALL_EMAIL`, `FALLBACK_CATEGORY`, `CALENDAR_DEFAULT_MINUTES`, `CALENDAR_DELAY_P1`, `CALENDAR_DELAY_P2`, `CALENDAR_DELAY_P3`, `WORKER_SCHEDULE`, `ACCESS_LOG_RETENTION_DAYS`, `LOG_ROTATE_DAYS`, `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN`, `SEARCH_AI_PROVIDER`, `INTERNAL_MAIL_DOMAINS`, `MAILCHECK_AI_URL`, `MAILCHECK_AI_MODEL`, `MAILCHECK_AI_ACTIVE`, `MAILCHECK_AI_PROMPT`, `MAILCHECK_REGELN`, `OPENROUTER_MODEL`, `MAIL_ERROR_TO`, `MAIL_SMTP_SERVER`, `MAIL_SMTP_PORT`, `MAIL_SMTP_USER`, `MAIL_SMTP_LOGIN`, `MAIL_SMTP_TO`, `MAIL_NOTICE_DIGEST`, `MAIL_NOTICE_DIGEST_HOUR`, `PARTNER_SHOP_IP_ALLOWLIST`, `PARTNER_SHOP_WEBHOOK_URL`, `MAIL_AI_PROMPT`, `SEARCH_AI_ENDPOINT`, `SEARCH_AI_REGION`, `SEARCH_AI_AVV_REFERENCE`, `SEARCH_AI_AUTO_REPLY_CATEGORIES`, `TICKET_FILE_TYPES`, `TICKET_FILE_MAX_BYTES`, `TICKET_ARCHIVE_DIR`, `SEARCH_MODEL_URL`, `SEARCH_MODEL_NAME`, `SEARCH_MODEL_INTERFACE`, `SEARCH_MODEL_CALL`, `SEARCH_MODEL_USER`, `SEARCH_MODEL_API_ID`, `LOCAL_ADMIN_USERNAME`.

`VITE_PUBLIC_URL_WWW`, `VITE_PUBLIC_URL_HOME` and `VITE_PUBLIC_URL_WIKI` are read only by the website build from the `.env` in the project folder. On the server that is `/opt/kmbhelp/.env`. The central file does not supply them to the build.

`ALLOW_TEST_AUTH` stays empty on the server. `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN`, `LDAPS_CA_FILE`, `ACTIVITY_LOG_FILE` and `TICKET_ARCHIVE_DIR` name paths or names of this machine. The workstation keeps its own values for that. `ACTIVITY_LOG_FILE` is not a field of the configuration page. Empty means locally `%LOCALAPPDATA%\kmbhelp` and on the server `/var/lib/kmbhelp`.

The complete template for the workstation is `.env.example` in the project folder. On the server the same file is under `/opt/kmbhelp/.env.example`. The template for the central file is `infra/kmbhelp.env.example`, on the server `/opt/kmbhelp/infra/kmbhelp.env.example`. Both name the same keys. Secrets are empty. An update does not replace `.env` and `/etc/kmbhelp/kmbhelp.env`.

The domain-controller certificate is stored as a PEM file under `/etc/kmbhelp/madc1.crt`, with `BEGIN CERTIFICATE`, `END CERTIFICATE` and real line breaks. `LDAPS_CA_FILE` names this path. `LDAPS_CA_PEM` stays empty. `certificate.missing: Das Zertifikat lässt sich nicht lesen.` means that a value is set but the file is missing or the text no longer has line breaks. Then `sudo systemctl restart kmbhelp-api`.

`Prüfen und melden` checks the values. Whether `MAIL_SMTP_SERVER` accepts a connection on `MAIL_SMTP_PORT` is shown by the Postfix service via the T button.

## Error mail

An AI query that lasts longer than 5 minutes creates the original mail as a ticket with low importance and the default category. The error mail names the limit and the message ID. Subject and text of the original mail are not in it.

The first path is Microsoft Graph to `MAIL_ERROR_TO`, delivery `helpdesk@ppc.at`. For that the app registration needs `Mail.Send`. Replies to reporters remain drafts.

If Graph fails, the local Postfix sends the same mail to `MAIL_SMTP_TO`, delivery likewise `helpdesk@ppc.at`. The application then talks to `MAIL_SMTP_SERVER` `127.0.0.1`, `MAIL_SMTP_PORT` `25`, `MAIL_SMTP_USER` empty, `MAIL_SMTP_PASSWD` empty and `MAIL_SMTP_LOGIN` `none`.

This path reaches the admin at `helpdesk@ppc.at`. It does not reach the chat in which the application was built.

Other faults are in the journal and under `/verwaltung/meldungen`. They are not sent individually by mail.

## Daily mail

Once a day, from `MAIL_NOTICE_DIGEST_HOUR` (delivery 7) on the clock `SYSLOG_UTC_OFFSET`, the worker checks the configuration. If there are warnings or errors, a short list goes to `MAIL_ERROR_TO`. If Graph fails, Postfix takes over to `MAIL_SMTP_TO`. Notices such as the missing external AI endpoint are not in it. If nothing is open, no mail goes out.

`MAIL_NOTICE_DIGEST` empty lets this run on the production server and stay off on the workstation. `on` switches it on everywhere, `off` off everywhere. There is one attempt per day. If sending fails, `digest-failed` is in the log; the next attempt is the next day. The Messages page still shows the state.

## Ticket archive

The worker checks every minute whether in Europe/Vienna a weekday 23:00 has been reached or an earlier weekday evening was missed. Marked tickets and already closed tickets without an archive are written to `TICKET_ARCHIVE_DIR`. Empty means on the server `/var/lib/kmbhelp/archiv/{code}/`. In it are `index.html`, `ticket.md`, `summary.md`, `fazit.md`, `ticket.pdf` and the folder `dateien` with the originals. `index.html` shows the complete ticket and links Summary, Fazit, the PDF and the files with name, size and date. The ticket page remembers `last_editor` and `updated_at` on every save. `TICKET_FILE_TYPES` and `TICKET_FILE_MAX_BYTES` limit attachments. An empty field uses png, jpg, jpeg, gif, webp, bmp, tif, tiff, pdf, docx, xlsx, pptx, txt, csv, md and 10485760 bytes. The content must match the extension. The page on the web under `/archiv/{code}` shows the same content only with a staff session, local admin or service token. The PDF is the text of the report. Images and Excel are not drawn into the PDF. The originals sit next to it. Fazit and Summary remain in the database. Description, handling and files are then deleted from the database. The directory is not in the web root.

## Postfix

```bash
systemctl status postfix
mailq
journalctl -u postfix --since today
```

`mailq` is empty if nothing is waiting. A waiting line means outbound delivery is still pending. Outbound TCP 25 must be allowed according to company rules. A relay of the firm belongs in `relayhost` in `/etc/postfix/main.cf`. This guide does not set the name. Postfix listens only on `127.0.0.1`. Port 25 stays closed from other machines.

The file in the repository is `infra/postfix/main.cf`. After a change:

```bash
sudo systemctl restart postfix
```

## Backup

Hourly a copy is in `/var/backups/kmbhelp/kmbhelp-yyyyMMdd-HH.backup`. Files older than seven days are deleted. The database password is not in the output.

A restore replaces the running database. First stop the services and insert the file name:

```bash
sudo systemctl stop kmbhelp-api kmbhelp-worker
sudo -u postgres pg_restore --dbname=kmbhelp --clean --if-exists /var/backups/kmbhelp/kmbhelp-yyyyMMdd-HH.backup
sudo systemctl start kmbhelp-api kmbhelp-worker
```

## Certificate

On a dedicated nginx or Apache host, Let’s Encrypt renews via `certbot.timer`. On `kmbhelp` SeDat terminates TLS. The certificate comes from secure-acme-dns and must carry the SAN `helpdesk.kmbcloud.at`. Expiry and download are in `docs/auslieferung-seda.md`.

```bash
systemctl list-timers certbot.timer
sudo certbot renew --dry-run
```

After a real renewal, reload the web server: `sudo systemctl reload nginx` or `sudo systemctl reload apache2`.

## Log

```bash
journalctl -u kmbhelp-api -u kmbhelp-worker --since today
```

Every action additionally writes a line to the table `activity_log` and, depending on the kind, to `activity.log`, `error.log`, `mail.log` or `ki.log` in the same directory. `mail.log` names every Graph access to `helpdesk@kmbcloud.at` with result, response time, then `http=200` or `http=fehler` or the status code, and for a single message sender, date/time and subject — without message ID and without Graph ID. `ki.log` names every request to kmblmt1 with model, duration, status, response and masked request. The page `/verwaltung/protokoll` shows the four files separately, each with title and table. From is set to seven days before today, To to today, both side by side, in the form `dd.MM.yyyy`. Next to each table are `Als CSV` and `Als PDF` for exactly this file. In activity, error and mail the message text is not present. In `ki.log` the masked request is present. The table `activity_log` remains reachable via `GET /api/v1/staff/activity`.

Syslog goes to the server from the configuration, delivery `192.168.191.215` port `514` UDP.

## What stays closed

Port 3000 and port 5432 stay closed from other machines. The database listens on `127.0.0.1`. The API listens on the internal address of the server. `API_HOST` must not be `127.0.0.1` in production, otherwise the API does not see the visitors and answers with 403.
