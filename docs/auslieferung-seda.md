# Auslieferung über SeDat und Seda

Stand: 20.12.2026, Fassung V 0.4.36. Gelesen wurden die lokalen Repositories `secure-acme-dns` 0.0.19, Seda 0.2.11, SeDat 0.3.3, M-Con 0.2.8 und tannbru 0.1.0.7. Die Vorlagen liegen unter `infra/seda/kmbhelp.toml` und `infra/sedat/kmbhelp.toml`. Die Live-Dateien `/etc/seda/seda.toml` und `/etc/sedat/sedat.toml` gehören nicht ins Git und werden von einem KMBHelp-Update nicht überschrieben. Auf `kmbhelp` kein `sedat --resetconfig` und kein `seda --resetconfig`.

## Was heute auf kmbhelp läuft

Am 20.12.2026, nur gelesen:

- SeDat hält Port 80, 443 und 8080. nginx und Apache sind aus.
- Seda lauscht auf `127.0.0.1:8001`, `:8002` und `:8003`. Port 8003 liefert Tesign, nicht KMBHelp.
- M-Con lauscht auf `127.0.0.1:8687`, tannbru-contact auf `127.0.0.1:8690`.
- Die KMBHelp-API lauscht auf `192.168.36.55:3000`. `GET /api/health` antwortet dort.
- `https://helpdesk.kmbcloud.at` scheitert an der Namensprüfung des Zertifikats. SeDat antwortet für unbekannte Hosts mit 404. Die gebaute Website liegt unter `/opt/kmbhelp/apps/web/dist`.
- Das Live-Zertifikat kommt von Let’s Encrypt, CN `ppc.at`, ausgestellt am 20.12.2026. Die SAN-Liste enthält `kmbhelp.kmbcloud.at`, aber nicht `helpdesk.kmbcloud.at`.

## Rollen

SeDat beendet TLS und routet nach Host und längstem Pfad. Seda liefert nur Dateien aus dem RAM. Die Fastify-API bleibt ein eigener Upstream. Seda kann `/api/` nicht bedienen.

```
Browser
  → SeDat :443  helpdesk.kmbcloud.at
       /api/  → http://192.168.36.55:3000   Fastify
       /      → http://127.0.0.1:8004       Seda, Wurzel /opt/kmbhelp/apps/web/dist
```

`192.0.2.10` in der Vorlage durch `API_HOST` ersetzen. Die API nicht über `127.0.0.1` ansprechen: Produktion nimmt Loopback nicht an. Die Besucheradresse kommt aus dem PROXY-Vorspann.

## Warum die Umschaltung noch nicht live ist

Seda 0.2.11 kennt keinen SPA-Fallback. Ein vorhandener Pfad wie `/` oder `/assets/…` kommt aus dem Build. `/anmelden`, `/ticket/…` und `/verwaltung/…` sind keine Dateien und erhalten die eingebettete 404-Seite. nginx hat das bisher mit `try_files … /index.html` gelöst. Solange Seda das nicht kann, bleibt die öffentliche Auslieferung von `helpdesk.kmbcloud.at` ungeschaltet. Die Vorlagen sind die Verbindung, sobald der Fallback da ist und das Zertifikat den Namen trägt.

Weitere Bedingungen vor dem Reload von SeDat:

1. SAN `helpdesk.kmbcloud.at` im SeDat-Zertifikat.
2. API-Stand, der PROXY v2 liest. Das ist V 0.4.35.
3. Nach jedem Web-Build `seda` neu laden, weil Seda die Dateien beim Start und beim Reload in den RAM legt.
4. Body-Limit und Timeouts wie in der SeDat-Vorlage. 1 MiB und 30 Sekunden reichen für Anhänge und den KI-Mailtest nicht.

## Zertifikat

Die öffentliche Website behält das SeDat-Zertifikat. Die API kann ein eigenes Serverzertifikat tragen: `API_TLS_CERT` und `API_TLS_KEY`, dazu optional `API_TLS_CLIENT_CA` und `API_TLS_REQUIRE_CLIENT`. Solange diese Dateien fehlen, bleibt der interne Weg `http://192.168.36.55:3000`, damit SeDat die API weiter erreicht. Das alte Paar unter `/etc/kmbhelp/tls/` ist abgelaufen und wird nicht verwendet. Die interne Stelle `secure-acme-dns` auf `192.168.36.30:8080` verlangt für `/api/v1/ca/issue` und `/api/v1/ca/root.crt` ein Client-Zertifikat. Ohne dieses Client-Zertifikat oder den Ausgabe-Token wird kein API-Zertifikat erzeugt. Die Gegenstellen stehen in `/etc/kmbhelp/peers.json`.

Das vorhandene Zertifikat für den Servernamen `kmbhelp.kmbcloud.at` reicht für die Website nicht. Der Browsername ist `helpdesk.kmbcloud.at`, und dieser Name fehlt in der aktuellen SAN-Liste. Dasselbe SeDat-Zertifikat trägt schon `ppc.at`, `malama.at`, `kmbhelp.kmbcloud.at` und die weiteren Namen dieses Listeners. Ein neues Zertifikat nur für `helpdesk.kmbcloud.at` würde die anderen Sites auf demselben Listener ungültig machen.

Richtig ist, das bestehende SeDat-Zertifikat in secure-acme-dns um den SAN `helpdesk.kmbcloud.at` zu erweitern. Das alte Paar unter `/etc/kmbhelp/tls/` ist ein Rest der nginx-Einrichtung und nicht das Live-Zertifikat.

### Wo das Zertifikat herkommt

secure-acme-dns läuft intern, beschrieben als `acme-dns.brz.co.at`. Die Oberfläche und die API lauschen nicht öffentlich, Standard `127.0.0.1:8080`.

1. Oberfläche öffnen, zum Beispiel per Tunnel auf Port 8080.
2. Den bestehenden SeDat-Eintrag öffnen oder die SAN-Liste um `helpdesk.kmbcloud.at` ergänzen. Zusätzliche Namen stehen im Feld „Zusätzliche SANs“.
3. Für jeden neuen Namen den CNAME setzen, Muster aus der Oberfläche: `_acme-challenge.helpdesk.kmbcloud.at` zeigt auf die delegierte Zone.
4. „CNAME prüfen“, dann erneuern. Status muss `valid` sein.
5. Download in der Oberfläche: `fullchain.pem` und `privkey.pem`.
6. Oder per API, mit `Authorization: Bearer` und dem Token aus der Dienstkonfiguration, nicht aus Git:
   - `GET /api/v1/certs` listet `id` und Status
   - `GET /api/v1/certs/{id}/fullchain.pem`
   - `GET /api/v1/certs/{id}/privkey.pem`
7. Auf `kmbhelp` holt `/usr/local/sbin/sync-sedat-cert.sh` dieselben Dateien. `CERT_ID` in `/etc/sedat/acme-sync.env` muss genau der Slug im Dashboard sein. Der Endpunkt antwortet mit 404, solange der Status nicht `valid` ist. Die Schlüsseldatei ist für den Benutzer `kmbhelp` nicht lesbar; `CERT_ID` steht deshalb hier nicht.

SeDat liest das Paar über `tls.cert_path` und `tls.key_path`, auf diesem Host üblich `/etc/sedat/tls/`. Nach dem Sync SeDat neu laden. Den privaten Schlüssel nicht ins Repository und nicht in die Dokumentation schreiben.

## Einträge in seda.toml

In die bestehende Datei die Site `kmbhelp` ergänzen. Andere Sites stehen lassen. Global bleiben Trust und PROXY, wie sie für die vorhandenen Sites gelten. Seda `protocol = "auto"` oder `"v2"` passt zu SeDat `outbound = "v2"`.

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

Vorher prüfen, dass 8004 frei ist. Danach `seda --config /etc/seda/seda.toml --validate` und Reload. `/opt/kmbhelp` braucht weiter Modus `0751`, damit der Seda-Benutzer die gebaute Seite lesen kann.

## Einträge in sedat.toml

Bestehende Hosts für `ppc.at`, `malama.at` und die anderen Namen stehen lassen. Neu, Host und Pfade wie in `infra/sedat/kmbhelp.toml`:

- `helpdesk.kmbcloud.at` `/api/` → `http://192.168.36.55:3000`, Allowlist dieselbe Adresse, Body 16 MiB, Timeout 360 Sekunden
- `helpdesk.kmbcloud.at` `/` → `http://127.0.0.1:8004`

`kmbhelp.kmbcloud.at` steht schon im Zertifikat, hat aber keine Route und antwortet mit 404. Die Anwendung bleibt `helpdesk.kmbcloud.at`. Einen zweiten Host nur eintragen, wenn dieser Name dieselbe Site zeigen soll.

`[proxy_protocol] outbound = "v2"` ist global. Seda und tannbru lesen den Vorspann. Die KMBHelp-API liest ihn ebenfalls, wenn der Socket von `API_HOST` oder von Loopback kommt. Ohne diesen Vorspann gilt weiter `X-Real-IP` vom bisherigen Proxy. Ein mitgeschickter Client-Header darf die PROXY-Adresse nicht überschreiben.

Die Content-Security-Policy von SeDat erlaubt nur `script-src 'self'`. Deshalb liegt der Start für Sprache und Darstellung in `/theme-boot.js`, nicht mehr als Inline-Skript in `index.html`. Die Route `/` setzt dieselbe Richtlinie noch einmal, ergänzt um `font-src` und `connect-src`.

## API

Öffentlich bleibt `https://helpdesk.kmbcloud.at/api/v1`. Gesundheit: `/api/health`. Die öffentliche Ticketliste bleibt ohne Beschreibung, Absender und Kommentare.

V 0.4.36 legt die Gegenstellen-Datei an und lässt die API bei HTTP, solange `API_TLS_CERT` leer ist. Nach dem Einspielen: `sudo -u kmbhelp pnpm peers:convert` und `sudo systemctl restart kmbhelp-api kmbhelp-worker`. Die Live-Dateien `/etc/sedat/sedat.toml` und `/etc/seda/seda.toml` bleiben unverändert.

Für den späteren TLS-Weg braucht die API ein Serverzertifikat der internen CA, und SeDat braucht ein Client-Zertifikat derselben CA. Der SeDat-Upstream wird dann `https://192.168.36.55:3000` mit `upstream_mtls_cert`, `upstream_mtls_key` und `upstream_mtls_ca`. SeDat 0.3.3 setzt bei einem HTTPS-Upstream keinen PROXY-Vorspann und keine Besucher-Kopfzeilen. Die API sieht dann die Adresse von SeDat. Bis SeDat die Besucheradresse weitergibt, dürfen Allowlists, die die echte Besucher-IP brauchen, nicht allein auf diesem Weg stehen. Die öffentliche Anmeldung bleibt davon getrennt: localhost-Admin gilt weiter nur für den Socket.

## M-Con und tannbru

Beide Dienste laufen schon auf `kmbhelp`, nur Loopback.

| Dienst | Adresse | Öffentlich |
|---|---|---|
| M-Con Accept | `127.0.0.1:8687` | nein |
| M-Con Admin | `127.0.0.1:8688` | nein |
| tannbru-contact | `127.0.0.1:8690` | nur über `/api/` der jeweiligen statischen Site |

tannbru spricht M-Con per HMAC. Die Ports 8687, 8688 und 8690 bleiben von außen zu. Das tannbru-Muster aus `deploy/sedat-snippet.toml` gilt für eine eigene Site, nicht für den Helpdesk: dort ist `/api/` die KMBHelp-API. `GET /api/altcha/challenge` und `POST /api/contact` dürfen deshalb nicht auf `helpdesk.kmbcloud.at` gelegt werden. KMBHelp verschickt weiter über Graph, nicht über M-Con.

## Prüfung nach der späteren Umschaltung

```bash
curl -fsS http://192.168.36.55:3000/api/health
curl -fsS https://helpdesk.kmbcloud.at/api/health
curl -fsSI https://helpdesk.kmbcloud.at/anmelden
```

Die Gesundheitsantwort enthält `"database":"up"`. `/anmelden` muss die Seite liefern, nicht die Seda-404. Ein Zertifikatsfehler zu `helpdesk.kmbcloud.at` heißt: der SAN fehlt noch.
