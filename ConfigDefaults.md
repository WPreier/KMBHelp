# KMBHelp — Auslieferungszustand

Diese Datei beschreibt die Werte, mit denen eine frische Installation startet. Zugangsdaten der Kanzlei stehen nicht hier. Sie liegen auf dem jeweiligen Rechner in einer Datei, die nur der Benutzer des Prozesses lesen kann.

## Anmeldung und Verzeichnis

| Wert | Auslieferung | Bedeutung |
|---|---|---|
| `LDAPS_URL` | `ldaps://MADC1.kmbcloud.at:636` | Der einzige Domänencontroller. Der Start prüft genau diesen Namen. |
| `LDAPS_BIND_DN` | leer | Dienstkonto. Ohne Bind-DN, Passwort, Basis-DN und Gruppen-DN bleibt die Verzeichnisprüfung aus und die Anmeldung antwortet 503. |
| `LDAPS_BIND_PASSWORD` | leer | Wird nie geloggt und nie in der Konfigurationsseite angezeigt. |
| `LDAPS_BASE_DN` | leer | Suchbasis, bei der Kanzlei `DC=kmbcloud,DC=at`. |
| `LDAPS_GROUP_DN` | leer | Gruppe `HelpdeskAdmins`. Bei der Kanzlei `CN=HelpdeskAdmins,OU=Sicherheitsgruppen,OU=kmb,DC=kmbcloud,DC=at`. |
| `LDAPS_CA_PEM` oder `LDAPS_CA_FILE` | leer | Zertifikat von MADC1. Ein Blattzertifikat wird gepinnt, ein CA-Zertifikat wird als Vertrauensanker benutzt. |
| `SESSION_SECRET` | leer | In Produktion startet die API nicht. In der Entwicklung gilt ein Schlüssel nur für diesen Prozess. |
| `ADMIN_IP_ALLOWLIST` | leer | Leere Liste verweigert in Produktion jede Verwaltung von außen. Die Kanzlei setzt `192.168.36.0/24,192.168.191.0/24`. Produktion nimmt nur diese beiden Netze an. In Produktion ist Loopback nicht ohne Anmeldung frei. In der Entwicklung bleibt der lokale Socket ohne Anmeldung Administrator. |
| `ALLOW_TEST_AUTH` | leer | Darf in Produktion nicht gesetzt sein. |

## Syslog

| Wert | Auslieferung | Bedeutung |
|---|---|---|
| `SYSLOG_HOST` | `192.168.191.215` | Erster Empfänger, solange die Konfigurationsseite keinen anderen Server gespeichert hat. |
| `SYSLOG_PORT` | `514` | UDP. |
| `SYSLOG_NAME` | `KMBHelp` | APP-NAME nach RFC 5424. Der HOSTNAME der Zeile bleibt der Rechnername. |
| `SYSLOG_FACILITY` | `local0` | Facility. Zulässig sind `local0` bis `local7`. |
| `SYSLOG_UTC_OFFSET` | `+01:00` | Uhrzeit in der RFC-5424-Zeile. Winterzeit der Kanzlei. Sommerzeit ist `+02:00`. |

Format ist RFC 5424. Eine Zeile beginnt mit `<PRI>1`, dann die örtliche Uhrzeit mit `SYSLOG_UTC_OFFSET` (Auslieferung `+01:00`, nicht `Z`), Hostname, APP-NAME, drei Striche für PROCID, MSGID und STRUCTURED-DATA, und die Meldung in UTF-8 mit BOM. PRI ist Facility mal 8 plus Severity. Für `local0`:

| Kategorie | Severity | PRI |
|---|---|---|
| Informational | 6 | 134 |
| Warning | 4 | 132 |
| Error | 3 | 131 |

`local1` und Error ergeben 139. Jede Meldung aus dem Katalog geht zusätzlich ins Prozesslog. Ist die Meldung auf Ignorieren gestellt, wird sie nicht ausgelöst. Der Start prüft die Server und löst die zugehörige Meldung aus, wenn die Prüfung nicht in Ordnung ist. UDP bestätigt den Empfang nicht. Schlägt das Senden fehl, bleibt eine Warnung im Prozesslog, ohne dieselbe Meldung noch einmal per Syslog zu schicken.

Der lokale Admin speichert Empfänger, Servername und Facility unter `/verwaltung/konfiguration`. Diese Werte liegen in `app_setting` unter `syslog.host`, `syslog.port`, `syslog.name` und `syslog.facility` und gelten vor den Umgebungsvariablen. Der Knopf Syslog testen übergibt ein UDP-Datagramm an die eingegebene Adresse, ohne sie zu speichern.

## Meldungen im Auslieferungszustand

Alle sind ausgelöst. Die Kategorie kann der lokale Admin ändern.

| Code | Kategorie | Wann |
|---|---|---|
| `directory.unreachable` | Error | `MADC1.kmbcloud.at` ist nicht erreichbar |
| `database.unreachable` | Error | PostgreSQL antwortet nicht |
| `directory.bind_failed` | Error | Das Dienstkonto kann nicht suchen |
| `certificate.missing` | Warning | Kein Zertifikat hinterlegt |
| `certificate.expired` | Error | Zertifikat abgelaufen |
| `certificate.expiring` | Warning | Weniger als 30 Tage Rest |
| `certificate.mismatch` | Error | Hinterlegtes Zertifikat und Server unterscheiden sich |
| `allowlist.empty` | Warning | Keine Admin-Adressliste |
| `session_secret.weak` | Warning | Sitzungsschlüssel fehlt oder ist kürzer als 16 Zeichen |
| `mail.not_configured` | Warning | Graph-Mail ist unvollständig |
| `graph.not_configured` | Warning | Microsoft 365 ist unvollständig oder der Anmeldehost ist nicht erreichbar |
| `syslog.unreachable` | Warning | Das UDP-Datagramm an den Syslog-Host wurde nicht übergeben |
| `webauthn.mismatch` | Warning | Relying-Party und Origin passen nicht |
| `local_admin.missing` | Warning | Es gibt nicht genau einen lokalen Admin |
| `ai.not_configured` | Informational | Kein externer KI-Endpunkt. Die Mailprüfung spricht Ollama. Die Suche bleibt beim Satz aus Phase 2 |

## Weitere Prüfungen auf der Konfigurationsseite

Jeder Eintrag hat eine kurze Erklärung, ein Feld zum Ändern und einen eigenen Prüfknopf. Geheimnisse erscheinen leer. Ein leeres Speichern lässt den hinterlegten Wert stehen. Werte ohne Geheimnis schreibt die Seite nach `app_setting` (`config.SCHLÜSSEL`) und in `.env`. Geheimnisse schreibt sie nur nach `secrets.json` und in den laufenden Prozess, nie nach `.env` und nie nach Git. Ein gespeicherter Wert ohne Geheimnis gilt beim nächsten Start vor der handgeschriebenen `.env`. Zusätzlich prüft die Seite Node 22, genau einen lokalen Admin, `MADC1.kmbcloud.at` Port 636, das Zertifikatsdatum, den Vergleich mit dem live vorgezeigten Zertifikat, die Graph-Werte und `login.microsoftonline.com`, den gespeicherten Syslog-Server und die Zusammengehörigkeit von WebAuthn-Host und Origin. Der Worker liest das Postfach nach `WORKER_SCHEDULE`, wenn Tenant, Client, Geheimnis und Postfach gesetzt sind. Die Prüfung auf dieser Seite holt dafür kein Token. `PUBLIC_ORIGIN` ist die Adresse in der Antwort und im Kalender. Lokal ist das `http://127.0.0.1:5173`.

## Mail, Kalender und Bereitschaft

| Wert | Auslieferung | Bedeutung |
|---|---|---|
| `GRAPH_TENANT_ID` | leer | Verzeichnis-ID der App-Registrierung in Entra. |
| `GRAPH_CLIENT_ID` | leer | Anwendungs-ID derselben Registrierung. |
| `GRAPH_CLIENT_SECRET` | leer | Client-Geheimnis. Nur in `secrets.json`, nie in Git. |
| `GRAPH_MAILBOX` | `helpdesk@kmbcloud.at` | Postfach, das der Worker liest, und Absender der Antworten. |
| `PUBLIC_ORIGIN` | `http://127.0.0.1:5173` | Adresse in Antwort und Kalender. Produktion: `https://helpdesk.kmbcloud.at`. |
| `ONCALL_EMAIL` | leer | Bereitschaft. Eine P1-Mail geht nur hin, wenn die Adresse gesetzt ist. |
| `FALLBACK_CATEGORY` | `printer` | Kategorie-Code, nachdem die KI die Mail als Support bestätigt hat und kein Katalogcode daraus folgt. Muss in der Tabelle `category` existieren. |
| `CALENDAR_DEFAULT_MINUTES` | `30` | Termindauer, bis Phase 6 eine Schätzung zwischen 5 und 480 Minuten liefert. |
| `CALENDAR_DELAY_P1` | `0` | Minuten nach dem Anlegen, wann ein P1-Termin beginnt. |
| `CALENDAR_DELAY_P2` | `60` | Minuten nach dem Anlegen, wann ein P2-Termin beginnt. |
| `CALENDAR_DELAY_P3` | `240` | Minuten nach dem Anlegen, wann ein P3-Termin beginnt. |
| `CRA_DIR` | leer / `/var/lib/kmbhelp/cra` | Ablage für CRA-Evidence und Seal-Nachweise. |
| `WORKER_SCHEDULE` | `00:00-08:00=30,08:00-17:00=10,17:00-24:00=30` | Abruf bei Microsoft 365. `0` ist eine Pause. Die Uhr ist `SYSLOG_UTC_OFFSET`. |
| `ACCESS_LOG_RETENTION_DAYS` | `90` | Danach löscht der Review-Lauf die IP-Zeilen in `access_log`. `activity_log` bleibt. |
| `SEARCH_AI_PROVIDER` | `grok` | Nur der Name. Erlaubt sind grok, gemini, deepseek, other. Die Adresse ist `SEARCH_AI_ENDPOINT`. |
| `INTERNAL_MAIL_DOMAINS` | `kmb-steuerberatung.at,ght.at,koller-rohrschach.at` | Frühere Absenderliste. Die Mailprüfung sperrt damit niemanden mehr. |
| `MAILCHECK_AI_URL` | `http://192.168.191.131:11434` | Lokaler Ollama-Server. Eine Abfrage wartet höchstens 5 Minuten. Neuer Host: `docs/ollama-debian.md`. |
| `MAILCHECK_AI_MODEL` | `gemma4:12b` | Lokales Ollama-Modell. Die Auswahlliste auf KI-Mailtest kommt von `MAILCHECK_AI_URL` (`/api/tags`). |
| `MAILCHECK_AI_PROMPT` | mitgelieferter SUPPORT/ANTWORT/SPAM-Text | Abfragetext für Mailprüfung und KI-Mailtest. Leer nutzt die Auslieferung. Nicht verwechseln mit `MAIL_AI_PROMPT`. |
| `MAILCHECK_REGELN` | mitgelieferte Liste Action1/Dmarc/… | Vorregeln vor der KI. Eine Zeile `Regular Expression;Zielordner`. Fehlt der Ordner, Fehler im Log und Regel ignorieren. |
| `MAIL_AI_PROMPT` | JA/NEIN-Auftrag | Alter Auftrag für Suche/Kenntnisse. Die Mailprüfung nutzt ihn nicht. |
| `OPENROUTER_API_KEY` | leer | Geheimnis. Zusammen mit `OPENROUTER_MODEL` leitet die Mailprüfung an OpenRouter statt Ollama. |
| `OPENROUTER_MODEL` | leer | OpenRouter-Modell-ID. Leer oder ohne Schlüssel: Ollama bleibt aktiv. |
| `MAIL_ERROR_TO` | `helpdesk@ppc.at` | Empfänger der Fehlermail über Graph, wenn eine Abfrage zu lange dauert. Die Mail wird verschickt. |
| `MAIL_SMTP_SERVER` | `127.0.0.1` | Lokaler Postfix. Nur diese Adresse. |
| `MAIL_SMTP_PORT` | `25` | TCP. |
| `MAIL_SMTP_USER` | leer | Benutzer. Leer, solange `MAIL_SMTP_LOGIN` `none` ist. |
| `MAIL_SMTP_PASSWD` | leer | Passwort. Geheimnis, nicht im Git. Bei `none` leer. |
| `MAIL_SMTP_LOGIN` | `none` | `none`, `plain` oder `login`. |
| `MAIL_SMTP_TO` | `helpdesk@ppc.at` | Empfänger, wenn Graph die Fehlermail oder die Tagesmail nicht verschickt. |
| `MAIL_NOTICE_DIGEST` | leer | Tagesmail mit offenen Warnungen. Leer gilt in Produktion. `on` überall, `off` aus. |
| `MAIL_NOTICE_DIGEST_HOUR` | `7` | Stunde in der Uhr `SYSLOG_UTC_OFFSET`. Ein Versuch am Tag. |
| `ACTIVITY_LOG_FILE` | `%LOCALAPPDATA%\kmbhelp\activity.log` | Seitenprotokoll. Im selben Verzeichnis liegen `error.log` und `mail.log`. Auf dem Server `/var/lib/kmbhelp/`. |
| `SEARCH_AI_ENDPOINT` | leer | https-Adresse für Suche und Kenntnisprüfung. Die Mailprüfung nutzt `MAILCHECK_AI_URL`. Ohne EU-Region, Schlüssel und AVV kein Aufruf. |
| `SEARCH_AI_REGION` | leer | Muss als EU-Verarbeitung erkennbar sein. Eine US-Region sperrt den Aufruf. |
| `SEARCH_AI_API_KEY` | leer | Schlüssel. Nur in `secrets.json`, nie in Git. |
| `SEARCH_AI_AVV_REFERENCE` | leer | Verweis auf den Auftragsverarbeitungsvertrag. |
| `SEARCH_AI_AUTO_REPLY_CATEGORIES` | leer | Kategorie-Codes für automatisches Schließen. Leer schließt nie automatisch. |

Die Kategorien selbst stehen nicht in dieser Datei. Sie liegen in `packages/db/src/catalog.ts`, fachlich in `docs/ticketkatalog.md`, und `pnpm db:seed` schreibt sie in die Tabelle `category`. Eine Seite zum Anlegen von Kategorien gibt es nicht. `/verwaltung` ordnet vorhandene Kategorien nur den Mitarbeitern zu.

## Helpdeskmitarbeiter

Beim Öffnen von `/verwaltung` liest die API die Gruppe `HelpdeskAdmins`. Der Schlüssel ist die E-Mail-Adresse, der angezeigte Name das LDAP-Feld `cn`. Neue Mitglieder werden angelegt. Wer in der Datenbank aktiv ist, aber nicht mehr in der Gruppe, erscheint als Fehlermeldung. Der Knopf „Einträge deaktivieren“ setzt diese Zeilen auf inaktiv. Mitarbeiter werden nie gelöscht. Der Knopf „AD Lesen“ wiederholt denselben Abgleich. Ist das Verzeichnis nicht erreichbar, bleibt die vorhandene Liste stehen.

## Dateien

Die Auslieferung enthält keine gefüllte Geheimdatei. Auf diesem Entwicklungsrechner liegen Passwort und Zertifikat unter `%LOCALAPPDATA%\kmbhelp\secrets.json`. Die übrigen Werte stehen in `.env` im Projektordner. Diese Datei ist von Git ausgeschlossen. Passwort und Zertifikat gehören nicht hinein, weil der Projektordner auf Google Drive liegt. In Produktion ist der vorgesehene Ort `/etc/kmbhelp/api.env`, Modus `0600`, Benutzer `kmbhelp`.

## Shop-Schnittstelle

| Wert | Auslieferung | Bedeutung |
|---|---|---|
| `PARTNER_SHOP_SECRET` | leer | Schlüssel für Anfragen des Shops, mindestens 32 Zeichen. Leer schaltet `/api/v1/partner/shop` ab (503). |
| `PARTNER_SHOP_IP_ALLOWLIST` | leer | Adressen des Shops. Leer sperrt die Schnittstelle (403). |
| `PARTNER_SHOP_WEBHOOK_URL` | leer | Ziel der Meldungen an den Shop. Leer sendet nichts. |
| `PPCSEAL_CLIENT` | leer | Mandanten-UUID für seals.ppc.at (Platzhalter). |
| `PPCSEAL_SECRET` | leer | HMAC-Schlüssel hex 64 Zeichen; nur Serverdatei. |
| `PPCSEAL_URL` | `https://seals.ppc.at` | Lokal/Test: `http://127.0.0.1:8092`. |
| `PARTNER_SHOP_WEBHOOK_SECRET` | leer | Schlüssel für Meldungen an den Shop, mindestens 32 Zeichen, anderer Wert als `PARTNER_SHOP_SECRET`. |
