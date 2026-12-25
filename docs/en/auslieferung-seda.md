# Delivery via SeDat and Seda

As of 25.12.2026, version V 0.4.42. The local repositories `secure-acme-dns` 0.0.19, Seda 0.2.11, SeDat 0.3.3, M-Con 0.2.8 and tannbru 0.1.0.7 were read. The templates are under `infra/seda/kmbhelp.toml` and `infra/sedat/kmbhelp.toml`. The live files `/etc/seda/seda.toml` and `/etc/sedat/sedat.toml` do not belong in Git and are not overwritten by a KMBHelp update. On `kmbhelp` do not run `sedat --resetconfig` and do not run `seda --resetconfig`.

## What was visible from outside on 24.12.2026

- `https://helpdesk.kmbcloud.at/api/health` answers.
- The unsigned ticket list answers with 401.
- `/anmelden` returns the sign-in page.
- Seda occupies `127.0.0.1:8004` on `kmbhelp`. `kmbhelp-web` listens on `127.0.0.1:8005`.
- The certificate of 20.12.2026 contains `helpdesk.kmbcloud.at`.
- The server is `kmbhelp.kmbcloud.at`. The application is `helpdesk.kmbcloud.at`.

## Roles

SeDat terminates TLS and routes by host and longest path. The Fastify API stays a separate upstream. The built website is served by `kmbhelp-web` from `apps/web/serve-web.mjs`. The service returns existing files and `index.html` for client paths. Seda stays for the other sites. Seda cannot serve `/api/`.

```
Browser
  → SeDat :443  helpdesk.kmbcloud.at
       /api/  → http://192.168.36.55:3000   Fastify
       /      → http://127.0.0.1:8005       kmbhelp-web, Wurzel /opt/kmbhelp/apps/web/dist
```

Replace `192.0.2.10` in the template with `API_HOST`. Do not address the API via `127.0.0.1`: production does not accept loopback. The visitor address comes from the PROXY preface.

## What is still missing on the server

1. Install V 0.4.42, enable `kmbhelp-web` on `127.0.0.1:8005`, point SeDat `/` at `127.0.0.1:8005`. Port 8004 stays with Seda. `kmbhelp-web` must read the PROXY preface and then pass the HTTP request through unchanged, even when the first packet is longer than 512 bytes.
2. Restart `kmbhelp-web` after every web build. Seda does not need to reload for the helpdesk, because `kmbhelp-web` reads the files on every request.
3. Body limit and timeouts as in the SeDat template. 1 MiB and 30 seconds are not enough for attachments and the model mail test.
4. API TLS only when the internal CA issues a server certificate and a SeDat client certificate.

## Certificate

The public website keeps the SeDat certificate. The API can carry its own server certificate: `API_TLS_CERT` and `API_TLS_KEY`, plus optionally `API_TLS_CLIENT_CA` and `API_TLS_REQUIRE_CLIENT`. While these files are missing, the internal path stays `http://192.168.36.55:3000` so that SeDat can still reach the API. The old pair under `/etc/kmbhelp/tls/` has expired and is not used. The internal service `secure-acme-dns` on `192.168.36.30:8080` requires a client certificate for `/api/v1/ca/issue` and `/api/v1/ca/root.crt`. Without this client certificate or the issue token, no API certificate is created. The peers are in `/etc/kmbhelp/peers.json`.

The SeDat certificate has carried `helpdesk.kmbcloud.at` since 20.12.2026. If the name is missing again, the same certificate in secure-acme-dns is extended by the SAN. A new certificate only for the helpdesk would invalidate the other sites on the same listener. The old pair under `/etc/kmbhelp/tls/` is a remainder of the nginx setup and is not the live certificate.

### Where the certificate comes from

secure-acme-dns runs internally, described as `acme-dns.brz.co.at`. The UI and the API do not listen publicly, default `127.0.0.1:8080`.

1. Open the UI, for example through a tunnel on port 8080.
2. Open the existing SeDat entry or add `helpdesk.kmbcloud.at` to the SAN list. Additional names are in the field “Zusätzliche SANs”.
3. Set the CNAME for each new name, pattern from the UI: `_acme-challenge.helpdesk.kmbcloud.at` points to the delegated zone.
4. “CNAME prüfen”, then renew. Status must be `valid`.
5. Download in the UI: `fullchain.pem` and `privkey.pem`.
6. Or via the API, with `Authorization: Bearer` and the token from the service configuration, not from Git:
   - `GET /api/v1/certs` lists `id` and status
   - `GET /api/v1/certs/{id}/fullchain.pem`
   - `GET /api/v1/certs/{id}/privkey.pem`
7. On `kmbhelp`, `/usr/local/sbin/sync-sedat-cert.sh` fetches the same files. `CERT_ID` in `/etc/sedat/acme-sync.env` must be exactly the slug in the dashboard. The endpoint answers with 404 while the status is not `valid`. The key file is not readable by the user `kmbhelp`; `CERT_ID` is therefore not written here.

SeDat reads the pair via `tls.cert_path` and `tls.key_path`, usually `/etc/sedat/tls/` on this host. After the sync, restart SeDat. Do not write the private key into the repository or the documentation.

## Entries in seda.toml

The helpdesk site comes from `kmbhelp-web`, not from Seda. The template `infra/seda/kmbhelp.toml` remains only as a note. Leave other sites in `/etc/seda/seda.toml`. Trust and PROXY stay global, as they apply to the existing sites.

```toml
[sites.kmbhelp]
listen = "127.0.0.1:8004"

[sites.kmbhelp.embedded_docs]
enabled = false
sedat_path = "/sedat"
seda_path = "/seda"

[[sites.kmbhelp.roots]]
path = "/"
root = "/opt/kmbhelp/apps/web/dist"
```

Port 8004 stays with Seda. `kmbhelp-web` listens on `127.0.0.1:8005`. Check with `ss -lnt` first that 8005 is free. `/opt/kmbhelp` still needs mode `0751` so the service user can read the built site.

## Entries in sedat.toml

Leave existing hosts for `ppc.at`, `malama.at` and the other names. New, host and paths as in `infra/sedat/kmbhelp.toml`:

- `helpdesk.kmbcloud.at` `/api/` → `http://192.168.36.55:3000`, allowlist the same address, body 16 MiB, timeout 360 seconds
- `helpdesk.kmbcloud.at` `/` → `http://127.0.0.1:8005` (`kmbhelp-web`)

The server is `kmbhelp.kmbcloud.at`. The application is `helpdesk.kmbcloud.at`.

`[proxy_protocol] outbound = "v2"` is global. Seda, tannbru, the KMBHelp API and `kmbhelp-web` read the preface. The API accepts it when the socket comes from `API_HOST` or from loopback. Without this preface, `X-Real-IP` from the previous proxy still applies. A client header sent along must not override the PROXY address. `sedat` has no `reload`; after a change run `systemctl restart sedat`.

The Content-Security-Policy of SeDat allows only `script-src 'self'`. Therefore the start for language and appearance is in `/theme-boot.js`, no longer as an inline script in `index.html`. The route `/` sets the same policy again, extended by `font-src` and `connect-src`.

## API

Public remains `https://helpdesk.kmbcloud.at/api/v1`. Health: `/api/health`. The ticket list exists only after sign-in and stays without description, sender and comments.

V 0.4.36 creates the peers file and leaves the API on HTTP while `API_TLS_CERT` is empty. After install: `sudo -u kmbhelp pnpm peers:convert` and `sudo systemctl restart kmbhelp-api kmbhelp-worker kmbhelp-web`. The live files `/etc/sedat/sedat.toml` and `/etc/seda/seda.toml` stay unchanged until the operator points SeDat `/` at `kmbhelp-web`.

For the later TLS path the API needs a server certificate from the internal CA, and SeDat needs a client certificate from the same CA. The SeDat upstream then becomes `https://192.168.36.55:3000` with `upstream_mtls_cert`, `upstream_mtls_key` and `upstream_mtls_ca`. SeDat 0.3.3 sets neither a PROXY preface nor visitor headers on an HTTPS upstream. The API then sees the address of SeDat. Until SeDat forwards the visitor address, allowlists that need the real visitor IP must not rely on this path alone. In production, loopback does not open administration without sign-in.

## M-Con and tannbru

Both services already run on `kmbhelp`, loopback only.

| Service | Address | Public |
|---|---|---|
| M-Con Accept | `127.0.0.1:8687` | no |
| M-Con Admin | `127.0.0.1:8688` | no |
| tannbru-contact | `127.0.0.1:8690` | only via `/api/` of the respective static site |

tannbru talks to M-Con via HMAC. Ports 8687, 8688 and 8690 stay closed from outside. The tannbru pattern from `deploy/sedat-snippet.toml` applies to its own site, not to the helpdesk: there `/api/` is the KMBHelp API. `GET /api/altcha/challenge` and `POST /api/contact` must therefore not be placed on `helpdesk.kmbcloud.at`. KMBHelp still sends via Graph, not via M-Con.

## Check after the later switch

```bash
curl -fsS http://192.168.36.55:3000/api/health
curl -fsS https://helpdesk.kmbcloud.at/api/health
curl -fsSI https://helpdesk.kmbcloud.at/anmelden
```

The health answer contains `"database":"up"`. `/anmelden` must return the page, not the Seda 404. A certificate error for `helpdesk.kmbcloud.at` means the SAN is still missing.
