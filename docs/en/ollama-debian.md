# Ollama on Debian for mail review

This guide sets up a dedicated Debian machine with Ollama and connects it to KMBHelp. Mail review and KI-Mailtest then talk to `MAILCHECK_AI_URL` and `MAILCHECK_AI_MODEL`. OpenRouter stays off as long as `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` are not both set.

The firm sets the firewall according to company rules. This page contains no iptables rules. Port `11434` may be reachable only from the internal network, primarily from the helpdesk server `kmbhelp` (`192.168.36.55`) and from the workstation that uses KI-Mailtest. Ollama has no sign-in of its own.

Delivery points to `http://192.168.191.131:11434` (kmblmt1) and model `gemma4:12b`. The steps below apply to a new machine; replace the placeholder address `192.0.2.20` with the real internal IP.

## Size

Both models should live on the machine: `gemma4:12b` and `qwen3.8:27b`. Architecture x86-64. An NVIDIA GPU is strongly recommended; without a GPU the models run on the CPU and often take longer than the 5-minute limit of mail review allows.

| Resource | Target | Why |
|---|---|---|
| CPU | 8 cores or more | Download, quantization and CPU fallback. |
| RAM | 64 GB | Both models and operating system. `qwen3.8:27b` alone needs about 18 GB model file plus context. |
| GPU | NVIDIA, 24 GB VRAM | `gemma4:12b` about 8 GB, `qwen3.8:27b` about 18 GB (4-bit). With 24 GB both run one after another; at the same time needs more. |
| Disk | 200 GB SSD | Debian, Ollama, models and free space. Both models together about 26 GB download. |

With only 16 GB VRAM, `gemma4:12b` remains usable; `qwen3.8:27b` is then partly offloaded to RAM and is slower. With 12 GB VRAM plan only `gemma4:12b`.

## Debian

Debian 13 “trixie”, 64-bit, without a graphical interface. During installation SSH server and standard system tools. Time zone `Europe/Vienna`. Locale `de_DE.UTF-8`. A fixed hostname helps in the documentation, for example `kmblmt2`.

After the first start:

```bash
sudo apt update
sudo apt full-upgrade
sudo timedatectl set-timezone Europe/Vienna
sudo reboot
```

Then check:

```bash
hostname -I
timedatectl
```

Note the internal IPv4. It later becomes `MAILCHECK_AI_URL`.

## NVIDIA (optional, recommended)

If an NVIDIA card is present, install the current drivers of the firm and reboot. Then:

```bash
nvidia-smi
```

The output must show the card and the free memory. If that is missing, Ollama runs on the CPU.

## Install Ollama

Official installation:

```bash
curl -fsSL https://ollama.com/install.sh | sh
```

Check:

```bash
ollama --version
sudo systemctl enable --now ollama
systemctl status ollama
curl -fsS http://127.0.0.1:11434/
```

The answer is essentially `Ollama is running`. The service initially listens only on localhost.

## Make reachable on the LAN

KMBHelp on `kmbhelp` and the browser on the workstation need the address on the LAN, not `127.0.0.1` on the Ollama machine.

```bash
sudo systemctl edit ollama.service
```

In the editor under `[Service]` set:

```ini
[Service]
Environment="OLLAMA_HOST=0.0.0.0:11434"
```

Save, then:

```bash
sudo systemctl daemon-reload
sudo systemctl restart ollama
ss -ltnp | grep 11434
curl -fsS http://127.0.0.1:11434/
```

`ss` must show `0.0.0.0:11434` or `*:11434`. From the helpdesk server (run there, replace `192.0.2.20`):

```bash
curl -fsS http://192.0.2.20:11434/
curl -fsS http://192.0.2.20:11434/api/tags
```

If that fails, first check routing and the firm firewall before changing anything in KMBHelp.

## Load models

On the Ollama machine:

```bash
ollama pull gemma4:12b
ollama pull qwen3.8:27b
ollama list
```

`ollama list` must show both names. Short test:

```bash
ollama run gemma4:12b "Antworte mit einem Wort: ping"
```

End with `Ctrl+D`. Then optionally the same sentence with `qwen3.8:27b`. The first call after the pull loads the model into memory and can take longer.

Check the list from outside (replace `192.0.2.20`):

```bash
curl -fsS http://192.0.2.20:11434/api/tags
```

In the JSON response the names are under `models[].name`. Exactly these names later appear in the dropdown on KI-Mailtest.

## Connect KMBHelp

KMBHelp stores the address and the model under the keys `MAILCHECK_AI_*`. `MAIL_AI_PROMPT` and `SEARCH_AI_*` do not belong to mail review.

| Key | Example | Where to set | Effect |
|---|---|---|---|
| `MAILCHECK_AI_URL` | `http://192.0.2.20:11434` | `/verwaltung/konfiguration` or `/etc/kmbhelp/kmbhelp.env` | Base address without a trailing slash. API and worker call `{URL}/api/chat` and `{URL}/api/tags`. |
| `MAILCHECK_AI_MODEL` | `gemma4:12b` or `qwen3.8:27b` | Configuration or KI-Mailtest page | Name as in `ollama list`. |
| `MAILCHECK_AI_ACTIVE` | `on` | Configuration or checkbox on KI-Mailtest | `off` stops the automatic worker run; the manual test remains. |
| `MAILCHECK_AI_PROMPT` | delivered text or own | Configuration or query text on KI-Mailtest | Request to the model. Empty uses the delivery SUPPORT/ANTWORT/SPAM. |
| `OPENROUTER_MODEL` | empty | Configuration or KI-Mailtest | Leave empty, otherwise and with a key the check goes to OpenRouter. |
| `OPENROUTER_API_KEY` | empty | only `/etc/kmbhelp/kmbhelp.env` (secret) | For local Ollama leave empty or do not set the key. |

### On the production server

1. As administrator open `https://helpdesk.kmbcloud.at/verwaltung/konfiguration` (from `192.168.36.0/24` or `192.168.191.0/24`).
2. Set `MAILCHECK_AI_URL` to `http://NEUE_IP:11434` and save. No trailing slash, no user, no password in the URL.
3. Set `MAILCHECK_AI_MODEL` to `gemma4:12b` or `qwen3.8:27b` and save.
4. Clear `OPENROUTER_MODEL` if a value still stands there.
5. Restart API and worker so that both processes load the new address reliably:

```bash
sudo systemctl restart kmbhelp-api kmbhelp-worker
systemctl is-active kmbhelp-api kmbhelp-worker
```

A value without a secret that is stored on the configuration page lives in the table `app_setting` and applies at the next start before `/etc/kmbhelp/kmbhelp.env`. Whoever maintains the central file directly sets the same keys there and likewise restarts afterwards. Do not overwrite the file during a Git update.

### Via KI-Mailtest

1. Open `https://helpdesk.kmbcloud.at/verwaltung/ki-mailtest`.
2. After the restart the local model list should show the names from `/api/tags`.
3. Choose the local model; the page stores `MAILCHECK_AI_MODEL` and checks the model at the server.
4. Leave the OpenRouter model empty so that the provider remains local.
5. Check a test mail. Under `/verwaltung/tests` query the Ollama service with T: green means reachable.

### On the development machine

In the project `.env` (do not commit):

```env
MAILCHECK_AI_URL=http://192.0.2.20:11434
MAILCHECK_AI_MODEL=gemma4:12b
MAILCHECK_AI_ACTIVE=on
```

Restart `pnpm dev` and `pnpm dev:worker`. Stored values from the local database apply before the `.env`.

## What not to change

- `SEARCH_AI_ENDPOINT`, `SEARCH_AI_API_KEY`, `SEARCH_AI_REGION`, `SEARCH_AI_AVV_REFERENCE` — search and skill check, not mail review.
- `MAIL_AI_PROMPT` — old JA/NEIN task for search; the query text of mail review is `MAILCHECK_AI_PROMPT`.
- `SEARCH_MODEL_*` — placeholders for a later search model, still without a call.
- nginx on `kmbhelp` — the timeouts under `/api/` remain at least `360s`, independent of the Ollama host. Template: `infra/nginx/helpdesk.conf`.

## Check after the change

On the Ollama machine:

```bash
systemctl is-active ollama
ollama list
```

From the helpdesk server:

```bash
curl -fsS http://NEUE_IP:11434/api/tags
```

In KMBHelp:

1. `/verwaltung/tests` → Ollama → T → green.
2. `/verwaltung/ki-mailtest` → local models visible → short check.
3. `/verwaltung/protokoll` → `ki.log` shows the new address or the model and the duration.

If Ollama is unreachable, unread helpdesk mails stay unread and create no ticket. The manual path via the mailbox remains.

## Back to the previous host

Restore delivery:

- `MAILCHECK_AI_URL=http://192.168.191.131:11434`
- `MAILCHECK_AI_MODEL=gemma4:12b`

Save, restart API and worker, check KI-Mailtest.

## Short sequence

1. Set up Debian, set the clock, note the IP.
2. Install Ollama, `OLLAMA_HOST=0.0.0.0:11434`, restart the service.
3. Pull `gemma4:12b` and `qwen3.8:27b`.
4. From `kmbhelp` `curl` to port 11434.
5. In the configuration set `MAILCHECK_AI_URL` and `MAILCHECK_AI_MODEL`, OpenRouter empty.
6. `sudo systemctl restart kmbhelp-api kmbhelp-worker`.
7. Tests and KI-Mailtest green.
