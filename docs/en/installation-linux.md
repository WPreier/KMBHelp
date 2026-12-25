# Installation on Linux

This guide applies to a fresh Debian machine. The server is named `kmbhelp.kmbcloud.at` and delivers the application `helpdesk.kmbcloud.at`. nginx and Apache are alternatives. Docker is not a requirement. The examples use the placeholder address `192.0.2.10`. Replace it with the internal address of this server before start. The operations sketch is in `docs/betriebsskizze.drawio`. Live operations are in `docs/betrieb.md`. On the host `kmbhelp` SeDat terminates TLS; the templates for that are in `docs/auslieferung-seda.md`. The Ollama machine for mail review is a separate host; setup and connection are in `docs/ollama-debian.md`.

## Size

Assumption: 250 users, 5 IT staff, 10 tickets a day, 10 years. The 250 users are the circle of people. At the same time the 5 staff and individual reporters work. The machine does not need a GPU. Architecture is x86-64.

| Resource | Target | Why |
|---|---|---|
| CPU | 2 vCPU | One core carries API, worker and the web server. The second keeps `pg_dump`, package updates and TLS away from response time. 10 tickets a day do not fill a core. |
| RAM | 4 GB | Debian without desktop about 0.4 GB, PostgreSQL 17 about 1 GB, API and worker together about 0.5 GB, nginx or Apache under 0.1 GB. The rest is page cache and the hourly backup. 2 GB run and swap during `pg_dump`. |
| Disk | 80 GB | Ticket text stays small. The 168 backup copies of a week sit on the same disk. |

Calculation for the disk, state of the tables in this repository:

- 10 tickets a day × 365 × 10 years = 36,500 tickets.
- Per ticket about 20 KB of text (subject, report, explanation, events). 36,500 × 20 KB is about 0.7 GB. With indexes the ticket stock stays under 2 GB. Attachments live in Microsoft 365. The database has no binary column for that.
- `access_log` deletes rows after 90 days (`ACCESS_LOG_RETENTION_DAYS`) and stays small.
- `activity_log` and the files `/var/lib/kmbhelp/activity.log`, `error.log`, `mail.log` and `ki.log` remain. Five staff with 30 log lines a day and 250 users with two visits a week together stay under 2 GB over 10 years. If the page is called much more often, only this log grows.
- PostgreSQL including WAL and free space: 8 GB are enough for this assumption.
- Operating system, packages and `/opt/kmbhelp`: about 10 GB.
- Backup runs hourly and keeps 7 days: 24 × 7 = 168 files. For a 2 GB database a custom copy is often 0.3 to 0.6 GB. 168 copies are then 50 to 100 GB.

80 GB is the target if the copies stay on the server. If `/var/backups/kmbhelp` is on another volume, 40 GB on the server are enough. A desktop package and a second database are not included in this calculation.

## Debian

Debian 13 “trixie”, 64-bit, without a graphical interface. During installation select only the SSH server and the standard system tools. Time zone `Europe/Vienna`. Locale `de_DE.UTF-8`. The DNS name of the application is `helpdesk.kmbcloud.at`.

After the first start:

```bash
sudo apt update
sudo apt full-upgrade
sudo timedatectl set-timezone Europe/Vienna
sudo reboot
```

A reboot after `full-upgrade` takes over a new kernel. Then check `timedatectl`: the clock is synchronized. TLS and LDAPS fail with a wrong time.

## Packages

First the administration tools that sit on every Debian server of this firm. One command installs them:

```bash
sudo apt install --yes \
  ca-certificates \
  curl \
  gnupg \
  sudo \
  openssh-server \
  net-tools \
  iproute2 \
  bind9-dnsutils \
  traceroute \
  mtr-tiny \
  vim-nox \
  less \
  htop \
  tmux \
  lsof \
  psmisc \
  rsync \
  unzip \
  wget \
  git \
  bash-completion \
  man-db \
  unattended-upgrades \
  chrony \
  build-essential \
  python3
```

| Package | Purpose |
|---|---|
| `net-tools` | `ifconfig`, `netstat`, `arp`, `route` |
| `iproute2` | `ip` and `ss`. Often already present from the base system |
| `bind9-dnsutils` | `dig` and `nslookup` |
| `traceroute`, `mtr-tiny` | Path to `MADC1.kmbcloud.at` and to Microsoft |
| `lsof` | Which process holds a port |
| `psmisc` | `fuser`, `killall`, `pstree` |
| `chrony` | Time |
| `unattended-upgrades` | Security updates from Debian |
| `build-essential`, `python3` | `argon2` may build a native module during install |
| `git` | The repository under `/opt/kmbhelp` |

PostgreSQL 17 comes from Debian 13:

```bash
sudo apt install --yes postgresql-17 postgresql-client-17
psql --version
pg_dump --version
```

Both outputs name version 17. `pg_dump` must be in the `PATH` of user `kmbhelp`. The path is `/usr/bin/pg_dump`.

Node.js: Debian 13 ships the package `nodejs` in version 20.19. KMBHelp requires Node 22, line `engines` in `package.json`. The Debian package stays uninstalled. Node 22 comes from the NodeSource repository for the 22 line:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install --yes nodejs
node -v
corepack enable
corepack prepare pnpm@10.19.0 --activate
pnpm -v
```

`node -v` starts with `v22`. `pnpm -v` shows `10.19.0`. If `node -v` starts with `v20`, the Debian package is active. Whoever does not add a foreign APT repository takes the archive `linux-x64` from `https://nodejs.org/dist/latest-v22.x/` and places `node`, `corepack` and `npm` in `/usr/local/bin`. Then the same two Corepack commands.

Choose the web server individually. Installing both at the same time creates two services on port 80 and 443.

nginx:

```bash
sudo apt install --yes nginx
```

Apache:

```bash
sudo apt install --yes apache2
```

## User and directories

```bash
sudo adduser --system --group --home /var/lib/kmbhelp --shell /usr/sbin/nologin kmbhelp
sudo install -d -o root -g kmbhelp -m 0750 /etc/kmbhelp /etc/kmbhelp/tls
sudo install -d -o kmbhelp -g kmbhelp -m 0750 /var/lib/kmbhelp /var/backups/kmbhelp
sudo install -d -o kmbhelp -g kmbhelp -m 0751 /opt/kmbhelp
```

The repository lives under `/opt/kmbhelp` and belongs to `kmbhelp`. Mode `0751` lets nginx as `www-data` walk through the directory without being able to list it. `0750` delivers the nginx error 500 for the start page. Certificate and key of the firm live under `/etc/kmbhelp/tls/`, the MADC1 certificate under `/etc/kmbhelp/madc1.crt`. These files stay outside Git. `/opt/kmbhelp/.env` stays mode `0600`.

## PostgreSQL

The role `kmbhelp` is owner of the database `kmbhelp`. It is not a superuser and may not create further databases or roles. It is owner because migrations create tables and a misinterpretation briefly suspends the append-only trigger on exactly one ticket. Both need the owner.

`infra/postgres/kmbhelp-role.sql` contains the password `replace-me`. Copy the file locally, replace the password and then delete the copy. First creation of role and database is done as PostgreSQL superuser with `sudo -u postgres psql`. User `kmbhelp` may not do that, because it is not a superuser and may not create roles.

```bash
sudo -u postgres psql -f /tmp/kmbhelp-role.sql
```

`/tmp/kmbhelp-role.sql` is this copy. The same URL is only in `/etc/kmbhelp/kmbhelp.env`.

The database listens on `127.0.0.1`. Port 5432 stays closed from other machines.

## Application

The release stored on GitHub is on the branch `main`. `phase/12-haerten` remains on an older state.

```bash
sudo -u kmbhelp git clone --branch main https://github.com/WPreier/KMBHelp.git /opt/kmbhelp
cd /opt/kmbhelp
sudo -u kmbhelp cp .env.example .env
```

In `/opt/kmbhelp/.env` are the values without a secret, including `PUBLIC_ORIGIN=https://helpdesk.kmbcloud.at` and the three `VITE_PUBLIC_URL_*` addresses. Secrets are not there. Then:

```bash
sudo -u kmbhelp pnpm install --frozen-lockfile
sudo -u kmbhelp pnpm --filter @kmbhelp/web build
sudo -u kmbhelp pnpm db:migrate
sudo -u kmbhelp pnpm db:seed
```

`pnpm db:migrate` and `pnpm db:seed` first read `/opt/kmbhelp/.env` and fill empty values from `/etc/kmbhelp/kmbhelp.env`. `DATABASE_URL` is only in the second file. User `kmbhelp` may read it. If it is missing or empty, the command ends with `DATABASE_URL is not set.`

`pnpm db:seed` fills the delivered skills, categories, catalog entries, FAQ stubs, freeze times and the Syslog default. Existing rows with the same code are updated for skills and categories; the other entries remain. Staff, tickets and secrets are not touched by the command. An empty list on the server comes from this command not yet having run there:

```bash
cd /opt/kmbhelp
sudo -u kmbhelp pnpm db:seed
```

Skills and categories that were additionally created by hand on the development machine are not in the repository. They are transferred as a file. It contains only these two tables.

On the development machine:

```powershell
pnpm catalog:export -- "$env:LOCALAPPDATA\kmbhelp\catalog.json"
```

The file stays outside the repository. Copy it to the server, apply it there and then delete it:

```bash
cd /opt/kmbhelp
sudo -u kmbhelp pnpm catalog:import -- /tmp/kmbhelp-catalog.json
rm /tmp/kmbhelp-catalog.json
```

Import creates missing codes and updates labels. It deletes nothing. A category whose skill is missing aborts the process, and the previous state remains.

The Vite build reads the `VITE_` values from `.env`. After a change of these addresses, repeat the build.

The unit file sets `NODE_ENV=production`. With that the API does not read `secrets.json`. Every secret is in `/etc/kmbhelp/kmbhelp.env`. The template is `infra/kmbhelp.env.example`. The real file belongs to `root:kmbhelp`, mode `0640`. `SESSION_SECRET` is a long random value, created with `openssl rand -base64 48`. An empty value ends the API immediately with `SESSION_SECRET must be set in production`. It then does not listen, and `/api/` stays silent. `ALLOW_TEST_AUTH` stays empty. `LDAPS_CA_FILE` points to `/etc/kmbhelp/madc1.crt`. The file is PEM, with `BEGIN CERTIFICATE`, `END CERTIFICATE` and real line breaks. `LDAPS_CA_PEM` stays empty. The configuration page does not store this secret in production, because `secrets.json` is not read there. A certificate text in the environment line loses the line breaks. If `error.log` contains `certificate.missing: Das Zertifikat lässt sich nicht lesen.`, a value is set but not readable: the path is missing, or the PEM text no longer has line breaks. An empty field, by contrast, reports that no certificate is stored. After a change to the file or to `kmbhelp.env`, restart the API. A missing path no longer ends sign-in silently: the page says that the directory is unreachable.

The configuration page in production stores values without a secret in `app_setting` and in `.env`. It does not store a secret there. A new secret is entered in `/etc/kmbhelp/kmbhelp.env`, then the restart follows.

Create the local admin and then remove the values from the shell history:

```bash
sudo -u kmbhelp env LOCAL_ADMIN_USERNAME='…' LOCAL_ADMIN_PASSWORD='…' pnpm install:helpdesk
```

If a local admin already exists, the same command deletes this account and creates it again with the new username and password. Session, one-time code and passkey of the old account end. Tickets remain; an assignment to this account is cleared. Domain accounts remain. The plaintext is not stored.

`ADMIN_IP_ALLOWLIST` separates the networks with a comma. The numbers of an address are written with dots, for example `192.168.36.0/24,192.168.191.0/24`.

## API address

`API_HOST` in `/etc/kmbhelp/kmbhelp.env` is the internal address of this server, in the examples `192.0.2.10`. The same address is in the nginx or Apache file, otherwise nobody reaches the API via the website. `ADMIN_IP_ALLOWLIST` stays `192.168.36.0/24,192.168.191.0/24`. The local admin from this list enters administration with username and password; the sign-in name is shown at the top right. A domain account without a one-time code sees the QR code immediately.

If `API_HOST` is `127.0.0.1` and the proxy on the same machine forwards there, the API in production sees every visitor as loopback and answers with 403. `X-Forwarded-For` changes that only if the socket is the API or loopback and the proxy sets the header itself. The socket without PROXY shows the proxy address, not the browser address.

Port 3000 accepts only connections of this internal address. Open to the outside are TCP 443 for the page and TCP 80 for the certificate check. Port 5432 stays closed.

## Firewall

This guide sets no iptables rules. The firm sets up the firewall of every Linux host according to company rules. The application needs inbound TCP 80 and TCP 443. Port 3000 and port 5432 stay closed from other machines.

## systemd

```bash
sudo cp /opt/kmbhelp/infra/systemd/kmbhelp-api.service /etc/systemd/system/
sudo cp /opt/kmbhelp/infra/systemd/kmbhelp-worker.service /etc/systemd/system/
sudo cp /opt/kmbhelp/infra/systemd/kmbhelp-web.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now kmbhelp-api kmbhelp-worker kmbhelp-web
```

API and worker read `/etc/kmbhelp/kmbhelp.env`. `kmbhelp-web` does not need this file. The worker has no port of its own. `GET /api/health` shows whether it is running and whether Postfix answers on port 25. `smtp` `down` leaves the page reachable.

## nginx or Apache

Insert one of the two files and replace `192.0.2.10` with the internal address of this server, here `192.168.36.55`. If the placeholder remains, `/api/` waits until the browser gives up. The proxy sets `X-Real-IP` and `X-Forwarded-For` to the browser address. From that the API recognizes whether the local admin comes from `ADMIN_IP_ALLOWLIST` and the one-time code is waived. The website comes from `/opt/kmbhelp/apps/web/dist`. Paths under `/api/` go to the API. All other paths serve `index.html` so that the React routes work.

Mail review and KI-Mailtest wait for Ollama for up to five minutes. Under the proxy for `/api/` the read and send timeouts must therefore be at least 360 seconds. If they are missing, the default timeout of about 60 seconds often applies: nginx aborts, the browser shows “Die Daten konnten nicht geladen werden.”, and Ollama continues working in the background. In the nginx template are `proxy_connect_timeout 10s`, `proxy_send_timeout 360s` and `proxy_read_timeout 360s`. In the Apache template is `ProxyTimeout 360`. After inserting the site file, check:

```bash
grep -E "proxy_read_timeout|proxy_send_timeout|ProxyTimeout" /etc/nginx/sites-enabled/kmbhelp.conf /etc/apache2/sites-enabled/kmbhelp.conf
```

Both timeout lines (nginx) or `ProxyTimeout 360` (Apache) must be visible.

```bash
grep -n 192.0.2.10 /etc/nginx/sites-enabled/kmbhelp.conf /etc/apache2/sites-enabled/kmbhelp.conf
```

The command must show no line. A missing file is fine as long as the web server in use contains none.

The TLS paths in the examples are:

- Certificate `/etc/kmbhelp/tls/fullchain.pem`
- Key `/etc/kmbhelp/tls/privkey.pem`

The web server starts only when both files exist. For the first start a short self-signed pair is enough. Certbot replaces it in the next section.

```bash
sudo openssl req -x509 -nodes -newkey rsa:2048 -days 2 \
  -keyout /etc/kmbhelp/tls/privkey.pem \
  -out /etc/kmbhelp/tls/fullchain.pem \
  -subj "/CN=helpdesk.kmbcloud.at"
```

nginx:

```bash
sudo cp /opt/kmbhelp/infra/nginx/helpdesk.conf /etc/nginx/sites-available/kmbhelp.conf
sudo ln -sfn /etc/nginx/sites-available/kmbhelp.conf /etc/nginx/sites-enabled/kmbhelp.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

In `infra/nginx/helpdesk.conf`, `location ^~ /.well-known/acme-challenge/` serves the folder `/var/www/acme`. Remaining traffic on port 80 goes to HTTPS. Under `location /api/` are the three timeout lines for KI-Mailtest (see above).

Apache:

```bash
sudo a2enmod ssl proxy proxy_http rewrite
sudo a2dissite 000-default
sudo cp /opt/kmbhelp/infra/apache/helpdesk.conf /etc/apache2/sites-available/kmbhelp.conf
sudo a2ensite kmbhelp
sudo apache2ctl configtest && sudo systemctl reload apache2
```

In `infra/apache/helpdesk.conf` on port 80: `Alias` and `Directory` for `/var/www/acme/.well-known/acme-challenge/`, then a rewrite rule that serves this path and sends everything else to HTTPS. `a2enmod rewrite` is required for that.

### Certificate with Certbot

Certbot fetches and renews the certificate via HTTP-01. The checking authority loads `http://helpdesk.kmbcloud.at/.well-known/acme-challenge/…` from outside. For that, TCP port 80 is reachable from the internet, not only from `192.168.36.0/24` and `192.168.191.0/24`. The same check runs on every renewal. Port 80 therefore stays open permanently. The firewall and an upstream NAT rule let TCP 80 and TCP 443 in. Port 3000 and port 5432 stay closed from outside.

The check file lives under `/var/www/acme/.well-known/acme-challenge/`. Port 80 answers this path directly. Every other address on port 80 goes to HTTPS. Redirecting the check file to HTTPS fails on the first fetch, because the self-signed certificate is not accepted as proof by the checking authority. The web server from the previous section must already be running on port 80.

```bash
sudo apt install --yes certbot
sudo install -d -o root -g root -m 0755 /var/www/acme/.well-known/acme-challenge
```

The package `certbot` is enough. `python3-certbot-nginx` and `python3-certbot-apache` stay out: these plugins rewrite the site and can change the forwarding of `/api/` to the internal address. The fetch uses the webroot:

```bash
sudo certbot certonly --webroot -w /var/www/acme -d helpdesk.kmbcloud.at
```

Certbot places the files in `/etc/letsencrypt/live/helpdesk.kmbcloud.at/`. The site files still point to `/etc/kmbhelp/tls/`. Two symlinks replace the self-signed pair. nginx and Apache read the key at start as root.

```bash
sudo ln -sfn /etc/letsencrypt/live/helpdesk.kmbcloud.at/fullchain.pem /etc/kmbhelp/tls/fullchain.pem
sudo ln -sfn /etc/letsencrypt/live/helpdesk.kmbcloud.at/privkey.pem /etc/kmbhelp/tls/privkey.pem
sudo systemctl reload nginx
```

With Apache the last command is `sudo systemctl reload apache2`.

Debian checks renewal via `certbot.timer`, twice a day. A dry run:

```bash
systemctl list-timers certbot.timer
sudo certbot renew --dry-run
```

The dry run must be able to read the file via port 80 from outside. After a real renewal, reload the web server so that it takes the new certificate. A deploy hook can take that over, for example `/etc/letsencrypt/renewal-hooks/deploy/reload-web.sh` with `systemctl reload nginx` or `systemctl reload apache2`.

## Postfix

The error mail goes first via Microsoft Graph to `MAIL_ERROR_TO`. If that fails, Postfix on the same machine accepts it and delivers it to `MAIL_SMTP_TO`. Postfix listens only on `127.0.0.1` port 25. It is not an open relay. The application signs in with `MAIL_SMTP_LOGIN=none`, that is without user and without password.

```bash
echo 'postfix postfix/mailname string helpdesk.kmbcloud.at' | sudo debconf-set-selections
echo 'postfix postfix/main_mailer_type select Internet Site' | sudo debconf-set-selections
sudo apt install --yes postfix
sudo cp /opt/kmbhelp/infra/postfix/main.cf /etc/postfix/main.cf
sudo newaliases
sudo systemctl enable --now postfix
sudo systemctl restart postfix
```

The file `infra/postfix/main.cf` replaces the `main.cf` generated by the package. `inet_interfaces = loopback-only` allows no connection from other machines. Outbound delivery uses the recipient’s mail server. For that, outbound TCP 25 must be allowed according to company rules. A relay of the firm belongs in `relayhost` in the same file. This guide does not invent the name.

Check without the application:

```bash
printf 'Subject: KMBHelp Postfix\n\nPruefung.\n' | sendmail -f helpdesk@kmbcloud.at helpdesk@ppc.at
mailq
```

`mailq` is empty if Postfix accepted the mail and passed it on. A waiting line means outbound delivery is still pending.

## Backup

`infra/cron/kmbhelp-backup` starts `scripts/backup-database.mjs` hourly as user `kmbhelp`. The script reads `DATABASE_URL` from `/etc/kmbhelp/kmbhelp.env`, writes `pg_dump` in custom format to `/var/backups/kmbhelp/kmbhelp-yyyyMMdd-HH.backup` and deletes files older than seven days. The password does not appear in the output.

```bash
sudo cp /opt/kmbhelp/infra/cron/kmbhelp-backup /etc/cron.d/kmbhelp-backup
sudo chmod 644 /etc/cron.d/kmbhelp-backup
```

There is no copy in Git.

## Upgrade

The stored release is the branch `main`. `phase/12-haerten` remains on an older state. In the directory `/opt/kmbhelp`, as user `kmbhelp` for Git and pnpm:

```bash
sudo -u kmbhelp git fetch origin
sudo -u kmbhelp git checkout main
sudo -u kmbhelp git pull --ff-only origin main
sudo -u kmbhelp pnpm install --frozen-lockfile
sudo -u kmbhelp pnpm --filter @kmbhelp/web build
sudo -u kmbhelp pnpm db:migrate && sudo systemctl restart kmbhelp-api kmbhelp-worker kmbhelp-web
```

`git pull` does not rewrite `/etc/nginx`. If the two lines `proxy_set_header X-Real-IP $remote_addr;` and `proxy_set_header X-Forwarded-For $remote_addr;` are missing in `/etc/nginx/sites-available/kmbhelp.conf` directly under `proxy_set_header Host $host;`, root sets them, checks with `sudo nginx -t` and reloads nginx. `API_HOST` in `/etc/kmbhelp/kmbhelp.env` remains the internal address of this server. Without these two points the API behind nginx sees every visitor as the server itself, and the local admin from the office would not have the one-time code waived.

If under `location /api/` the lines `proxy_send_timeout 360s;` and `proxy_read_timeout 360s;` (nginx) or `ProxyTimeout 360` (Apache) are missing, root sets them as well, checks the configuration and reloads the web server. Otherwise KI-Mailtest aborts on longer Ollama answers with “Die Daten konnten nicht geladen werden.” The template is in `infra/nginx/helpdesk.conf` or `infra/apache/helpdesk.conf`.

Live operations are in `docs/betrieb.md`.

If only the database or the API changed, this is enough:

```bash
sudo -u kmbhelp pnpm db:migrate && sudo systemctl restart kmbhelp-api kmbhelp-worker kmbhelp-web
```

## Check

```bash
curl -fsS http://192.0.2.10:3000/api/health
curl -fsS https://helpdesk.kmbcloud.at/api/health
```

Both answers contain `"database":"up"` and `"worker":"up"`. The page `https://helpdesk.kmbcloud.at` shows sign-in without a session. The ticket list and administration require sign-in. In production a connection from `127.0.0.1` does not open administration without sign-in. Health checks go to `API_HOST`, not to loopback.
