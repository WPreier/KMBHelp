# Status

V 0.4.43: Die Oberfläche hat eine Sprachliste für die lebenden EU-Sprachen mit mehr als einer Million Muttersprachlern, ohne Griechisch und Bulgarisch. Englisch ist der Rückfall. Deutsche Dokumente bleiben, englische Fassungen liegen in `docs/en/`. V 0.4.42: `kmbhelp-web` und die API lesen den PROXY-Vorspann auch dann, wenn die HTTP-Anfrage im selben Paket länger als 512 Byte ist. `kmbhelp-web` hört auf `127.0.0.1:8005`. Port 8004 bleibt bei Seda. Der Server heißt `kmbhelp.kmbcloud.at`, die Anwendung `helpdesk.kmbcloud.at`. Neue TOTP-Geheimnisse nutzen SHA-256. Das Notfallblatt steht in `docs/notfallblatt.md`. Die Ticketliste gibt es nur nach der Anmeldung. Produktion nimmt nur `192.168.36.0/24` und `192.168.191.0/24` an.

Phase 11 ist abgenommen. Die App auf `phase/11-app` ist abgeschlossen und reicht ohne Store-Konten. Die weitere Arbeit liegt auf `phase/12-haerten`. Die Apple- und Google-Konten der GmbH kommen später. Phase 12 ist offen: Härtung, Praxistest und das Notfallblatt. Die Seiten Tests, KI-Mailtest und Helpdesk-Mailbox sind nur für Administratoren. Die Mailprüfung spricht seit dem 29.10.2026 den lokalen Ollama-Server `http://192.168.191.131:11434`, Modell `gemma4:12b`, und nicht mehr `SEARCH_AI_ENDPOINT`, `POST /api/v1/mail/review` oder MCP. Der laufende Betrieb steht in `docs/betrieb.md`. Eine zu lange KI-Abfrage schreibt zuerst über Graph an `MAIL_ERROR_TO` und sonst über den lokalen Postfix an `MAIL_SMTP_TO`. Dieselbe Strecke schickt ab `MAIL_NOTICE_DIGEST_HOUR` einmal am Tag die offenen Warnungen. `GET /api/health` nennt zusätzlich `smtp` als `up` oder `down`. Auf dem Server `kmbhelp.kmbcloud.at` (`192.168.36.55`) braucht `/opt/kmbhelp` den Modus `0751`, `SESSION_SECRET` einen langen Wert und nginx dieselbe Adresse statt des Platzhalters `192.0.2.10`. Die Migration liest `DATABASE_URL` aus `/etc/kmbhelp/kmbhelp.env`. Eine fehlgeschlagene Anmeldung zeigt den Grund auf `/anmelden` und schreibt ihn ins Aktivitätsprotokoll. Ein lokaler Admin entsteht nur mit `pnpm install:helpdesk`. Ein erneuter Aufruf ersetzt dieses Konto und lässt Domänenkonten stehen. Fehler gehen nach `error.log`, Seitenaufrufe nach `activity.log`, Mailvorgänge und jeder Zugriff auf `helpdesk@kmbcloud.at` nach `mail.log`, jede Modellanfrage an kmblmt1 nach `ki.log`, alle im Verzeichnis von `activity.log`. Die Antwort wartet nicht auf die Datei. Aus `ADMIN_IP_ALLOWLIST` reicht für dieses Konto Benutzername und Passwort, die Verwaltung öffnet, und rechts oben steht der Anmeldename. Ein Domänenkonto ohne Einmalcode sieht den QR-Code sofort. Das Domänenzertifikat liegt als PEM unter `/etc/kmbhelp/madc1.crt`, `LDAPS_CA_FILE` zeigt darauf, `LDAPS_CA_PEM` bleibt leer. `pnpm db:seed` füllt den mitgelieferten Katalog. `pnpm catalog:export` und `pnpm catalog:import` übertragen nur Kenntnisse und Kategorien. Die Dienste stehen auf `/verwaltung/tests`. Der Knopf T prüft den jeweiligen Dienst sofort. Das Protokoll zeigt `activity.log`, `error.log`, `mail.log` und `ki.log` einzeln, von sieben Tage vor heute bis heute, mit CSV und PDF je Tabelle. Der Versionsstand steht in `version.md` und beginnt am 06.11.2026 bei V 0.1.1. Die Mitarbeiterliste und der Kalender eines Mitarbeiters sind ohne Sitzung oder `MCP_SERVICE_TOKEN` nicht abrufbar. Die sichtbare Ticket-ID ist die zweistellige Jahreszahl, ein Bindestrich und vier Stellen, zum Beispiel `26-0091`. Fertig merkt den Abschluss vor. Der Worker schreibt an Werktagen um 23:00 Uhr das Archiv und setzt das Ticket erst dann auf geschlossen. Die Ticketseite speichert den formatierten Text und zeigt Änderungszeit und letzten Bearbeiter. Dateitypen und maximale Größe stehen in `TICKET_FILE_TYPES` und `TICKET_FILE_MAX_BYTES`. Der Inhalt muss zur Endung passen. Die Konfiguration ist alphabetisch sortiert. Der Menüpunkt Offene Tickets zeigt dieselbe Liste wie Ticket erfassen. Das KI-Protokoll trennt Auftrag und Antwort und nennt die Antwortzeit in Sekunden. Die Mitarbeiterauswahl liest aktive Helpdesk-Konten aus `staff`. Eine Änderung dieser Adresse speichert nur dieses Feld und verschickt die Übertragungsmail. Das Menü beginnt mit Ticket erfassen, dann Meine offenen Tickets, Alle offenen Tickets, Abgeschlossene Tickets und Dashboard. Ticket abschließen speichert zuerst und fragt nach. Ticket offen schreibt den Status sofort. Der Knopf M sendet die Rückfrage der Liste. PDF erstellen lädt das Abschluss-PDF, ohne zu schließen. Auf der Ticketseite steht die Checkbox links neben PDF erstellen, der Link Index ist dort entfernt. Jedes Konto aus `EMAIL_AUTH_DOMAINS` kann sich anmelden. Die Gruppe helpdesk ist Administrator. Andere Konten sehen nur eigene Tickets und schließen sie nicht. Ein Cookie gilt 30 Tage und wird nach einem Tag erneuert. Nach der Anmeldung nennt die Seite die Rolle und die E-Mail des Kontos, darunter steht Abmelden. Der QR-Code und der lesbare Code gehören zum angemeldeten Konto. Teste Passkey jetzt prüft die Zahl. Anmeldung, Prüfung und Abmeldung gehen ins Protokoll und per Syslog. `LOG_ROTATE_DAYS` benennt die Protokolldateien alle 30 Tage in `name.log_ddMMyyyy` um. Die Vorlage aller Schlüssel ist `.env.example`, auf dem Server `/opt/kmbhelp/.env.example`. Die Servervorlage ist `/opt/kmbhelp/infra/kmbhelp.env.example`.

| Phase | Inhalt | Stand |
|---|---|---|
| 0 | Gerüst, Health, Platzhalterseite | erledigt |
| 1 | Schema, Katalog, Priorität | erledigt |
| 2 | Öffentliches Web, Staff-API, Test-Auth nur außerhalb Produktion | erledigt |
| 3 | AD, MFA, lokaler Admin | erledigt |
| 4 | Graph Mail und Kalender | erledigt |
| 5 | Übrige Prozessregeln | erledigt |
| 6 | KI hinter Provider | erledigt |
| 7 | Dashboard | erledigt |
| 8 | MCP | erledigt |
| 9 | Staff-Oberflächen, Playwright | erledigt |
| 10 | Installation Linux, nginx, Apache | erledigt |
| 11 | Expo, Store-Dokumentation | erledigt |
| 12 | Härtung, Betrieb, Notfallblatt, Admin-Tests | offen |

## Phase 0 — Abnahme

- [x] pnpm-Workspace, TypeScript strict, ESLint, Prettier, Vitest
- [x] Drizzle-Anbindung und leere Migration
- [x] `GET /api/health`
- [x] `.env.example` ohne Geheimnisse
- [x] Platzhalterseite mit Wortmarken, `kmbhelp_lang`, `kmbhelp_theme`
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm install`, PostgreSQL wie in `ENTWICKLUNGSUMGEBUNG.md`, `.env` aus `.env.example`, `pnpm db:migrate`, `pnpm dev`.

## Phase 1 — Abnahme

- [x] Schema für Tickets, Ereignisse, Katalog, Staff, Skills, Freeze, Lieferanten, Assets, Lizenzen, Zertifikate, Portale, Beschaffung, Wissen, FAQ, Access-Log, Sessions, WebAuthn
- [x] `ticket_event` ist nur anhängbar
- [x] `internet_message_id` ist eindeutig
- [x] Katalog, FAQ-Stubs, Freeze-Fenster und Beschaffungsgrenzen aus `docs/ticketkatalog.md`
- [x] Priorität: Lohn oder Finanzamt fällig oder überfällig ist P1, auch wenn P3 gemeldet wird
- [x] Test-Fabrik für Staff, in Produktion nicht erreichbar und von der API nicht importiert
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm db:migrate`, danach `pnpm db:seed`. Die Datenbank heißt `kmbhelp`.

## Phase 2 — Abnahme

- [x] Ticket anlegen, Priorität aus Frist und Wirkung. Kein Geheimlink und keine E-Mail dafür
- [x] Öffentliche Liste als einzeilige Tabelle mit Köpfen ID, Text, Alter, Ablauf bis, dazu Offen, Priorität, Erledigt. Zeilen hell und dunkel, Rahmen wie die Eingabefelder
- [x] Zurücksetzen leert das Formular. Sprache und Darstellung sitzen als Flagge, Sonne und Mond in der Kopfzeile
- [x] Datum `dd.MM.yyyy`. Priorität: Sehr wichtig, wichtig, bei Gelegenheit; P4 nicht eingeordnet
- [x] Offen, inaktiv, abgelaufen, geschlossen. Geschlossen bleibt geschlossen. Wiederöffnen informiert alle als Ereignis
- [x] Links www, Home, Wiki und übrige externe Links in einem neuen Fenster. Suche rechts von Wiki
- [x] FAQ-Seiten, leer bis die Kanzlei veröffentlicht
- [x] Suche über den Datenbank-Volltext, Satz „Treffer wegen Kategorie/Titel“, austauschbar
- [x] Staff-Liste: offen, plus höchstens 10 in Arbeit oder zuletzt geschlossen, mit Dauer
- [x] Test-Header nur außerhalb Produktion und nur mit `ALLOW_TEST_AUTH=1`
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`. Seite auf `http://127.0.0.1:5173`.

Die Kopfzeile zeigt die Logos aus `brand/`, hell und dunkel. Weiße Flächen und das dunkle Malama-Zeichen sind noch nicht fein ausgearbeitet. Die Kopfzeile verlinkt www, Home und Wiki.

## Phase 3 — Abnahme

- [x] Erste Anmeldung prüft das AD-Passwort über die Verzeichnis-Schnittstelle. Das Passwort wird nicht gespeichert
- [x] Danach Passkey oder TOTP. Eine wartende Sitzung erreicht keine Ticketinhalte
- [x] Spätere Anmeldung mit E-Mail plus Code oder Passkey, ohne erneutes AD-Passwort, solange das Konto aktiv und in HelpdeskAdmins ist
- [x] Genau ein lokaler Admin, Passwort Argon2id. Anlegen und Ersetzen über `pnpm install:helpdesk`
- [x] Admin-Seiten: Passwort, MFA zurücksetzen, Skills und Kategorien. Leere Adressliste verweigert jeden Zugriff
- [x] `login_audit` nur anhängbar, ohne Passwort oder Code
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`. Anmeldung auf `http://127.0.0.1:5173/anmelden`. Den lokalen Admin legt `pnpm install:helpdesk` an, wenn `LOCAL_ADMIN_USERNAME` und `LOCAL_ADMIN_PASSWORD` in der Shell stehen. Ein erneuter Aufruf löscht den vorhandenen lokalen Admin und legt ihn neu an. Domänenkonten bleiben. Danach die Werte aus der History entfernen. Die Website ändert dieses Passwort nicht. Der Klartext liegt in keiner Datei. Der Argon2id-Hash steht in der Tabelle `staff`, Spalte `password_hash`.

Die Gruppe ist `HelpdeskAdmins`. Produktion gilt nur für `192.168.36.0/24` und `192.168.191.0/24`. In Produktion öffnet `127.0.0.0/8` oder `::1` die Verwaltungsseiten nicht ohne Anmeldung. Eine weitergeleitete Adresse zählt nur, wenn der Socket die API oder Loopback ist. Dienstkonto, Passwort und das MADC1-Zertifikat liegen in `%LOCALAPPDATA%\kmbhelp\secrets.json`, nicht im Git und nicht im Projektordner. Einstellungen ohne Geheimnis stehen in `.env` im Projektordner. Ein auf der Konfigurationsseite gespeicherter Wert ohne Geheimnis liegt in `app_setting` unter `config.NAME` und gilt beim nächsten Start vor `.env`.

Der Start prüft nur `MADC1.kmbcloud.at`. Ist der Domänencontroller nicht erreichbar, geht die Meldung `directory.unreachable` ins Prozesslog und per Syslog. Der erste Empfänger ist `192.168.191.215` Port 514 UDP, der APP-NAME ist `KMBHelp`, die Facility `local0`, die Uhrzeit `+01:00` über `SYSLOG_UTC_OFFSET`, das Format RFC 5424. Der lokale Admin ändert und prüft jeden Konfigurationswert unter `/verwaltung/konfiguration`. Meldungen sieht er unter `/verwaltung/meldungen`. `/verwaltung` liest `HelpdeskAdmins`, legt neue Mitarbeiter über die E-Mail-Adresse an und kann fehlende Einträge nur deaktivieren. `staff.active` ist der Status aktiv oder inaktiv. Inaktive stehen unter „Inaktive Mitarbeiter“. Neue Tickets bieten nur Aktive an. Vorhandene Tickets zeigen das Kürzel auch bei inaktiven Mitarbeitern. Die Auslieferung steht in `ConfigDefaults.md`.

## Phase 4 — Abnahme

- [x] Worker ohne Tenant-Werte protokolliert `not_configured` und stürzt nicht ab
- [x] Graph-Client hinter einem Interface. Der Contract-Test benutzt aufgezeichnete Payloads und ruft den echten Tenant nicht auf
- [x] Dieselbe `internetMessageId` erzeugt ein Ticket und eine Antwort
- [x] Antwort mit Nummer. Kein Geheimlink. Die Ticketliste gibt es erst nach der Anmeldung
- [x] Kalendereintrag beim ersten freien Mitarbeiter mit der passenden Kenntnis. Betreff `Neues Ticket` plus Mail-Betreff, Körper mit der kompletten Mail und dem Link. Dauer `CALENDAR_DEFAULT_MINUTES` (30), Start nach P1/P2/P3
- [x] `FALLBACK_CATEGORY` (Auslieferung `printer`) gilt, wenn Ollama keine Kategorie nennt oder eine Abfrage länger als 5 Minuten dauert. Ohne erreichbaren Server entsteht aus der Mail kein Ticket
- [x] Wiederöffnen informiert alle aktiven Mitarbeiter, sobald Graph konfiguriert ist
- [x] `GET /api/health` zeigt den Worker. Die Seite bleibt erreichbar, wenn er steht
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`, zusätzlich `pnpm dev:worker`. Ohne `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID` und `GRAPH_CLIENT_SECRET` bleibt der Worker bei `not_configured`. Die Antwortadresse ist `PUBLIC_ORIGIN`. Der Abruf folgt `WORKER_SCHEDULE`. P1 beginnt nach `CALENDAR_DELAY_P1` Minuten (0), P2 nach 60, P3 nach 240. Die Bereitschaft ist `ONCALL_EMAIL` und bleibt leer, bis eine Adresse gespeichert ist. Kategorien stehen in der Tabelle `category` und kommen aus `packages/db/src/catalog.ts` über `pnpm db:seed`. Weitere Einträge legt die Seite `/verwaltung/kategorien` an. Kenntnisse liegen auf `/verwaltung/kenntnisse`.

## Phase 5 — Abnahme

- [x] Änderung im Stoppfenster ohne `exception_reason` antwortet 422. Mit Begründung wird sie gespeichert. Ohne Rückfalltext keine Genehmigung
- [x] Beschaffung: unter der ersten Grenze direkt, bis zur zweiten Grenze ein Vorgesetzten-Token, darüber `manual`. Grenzen über die Verwaltung änderbar, Voreinstellung 100 und 500
- [x] Der Token-Link zeigt nur Artikel und Betrag. Er liest das Ticket nicht
- [x] Fernwartung lehnt einen Lieferanten ohne Freigabe oder ohne AVV- und Verschwiegenheitsdatum ab
- [x] Backup-Test ohne ja/nein zu „echt zurückgespielt“ wird nicht geschlossen. Danach entsteht das Folgeticket in 90 Tagen
- [x] Sicherheitsvorfall startet als P1 mit `deadline_at` = Entdeckung plus 72 Stunden. Herabstufen nur mit Begründung
- [x] Offboarding ohne letzten Arbeitstag wird abgelehnt. Die Checkliste hängt am Ticket
- [x] Zertifikate erinnern bei 30 und bei 7 Tagen. Berechtigungen alle 180 Tage je Portal, Aufbewahrung alle 365 Tage je Datenort. IP-Zeilen älter als `ACCESS_LOG_RETENTION_DAYS` werden gelöscht
- [x] Die Regeln liegen in der API. Die Formularseite `/mitarbeit/vorgaenge` ist auf Wunsch entfernt. Die Genehmigungsseite `/beschaffung/:token` bleibt
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`. Die Vorgänge ruft die API auf. Eine eigene Formularseite gibt es nicht. Die Beschaffungsgrenzen und zusätzlichen Stoppfenster speichert der lokale Admin.

## Phase 6 — Abnahme

- [x] Suche und Kenntnisprüfung hinter `@kmbhelp/ai`. Ohne https-Endpunkt, EU-Region, Schlüssel und AVV kein Aufruf und das Verhalten von Phase 2. Die Mailprüfung spricht Ollama
- [x] SVNR, IBAN, Kreditkartenmuster und Geburtsdatum werden vor dem Modell maskiert
- [x] Entscheidung als JSON: Kategorie, Priorität, Kenntnis, Konfidenz, `auto_reply_allowed`, `is_support`
- [x] Helpdesk-Mail wird ein Ticket, wenn Ollama SUPPORT antwortet. Ohne erreichbaren Server bleibt sie ungelesen und erzeugt nichts
- [x] Die externe Prüfung über `POST /api/v1/mail/review` und MCP `review_mail` ist entfernt. Der Worker fragt Ollama unter `MAILCHECK_AI_URL`
- [x] Jeder Absender wird geprüft. `INTERNAL_MAIL_DOMAINS`, das Postfach und die Mitarbeiter sperren keine Mail mehr
- [x] Syslog für jeden externen Schritt. Zugriffsprotokoll in `activity_log` und `%LOCALAPPDATA%\kmbhelp\activity.log`, sichtbar unter `/verwaltung/protokoll`, filterbar und als Text, CSV oder PDF
- [x] Automatisch schließen nur bei Allowlist, Konfidenz ab 0,85, ohne personenbezogene Muster und mit veröffentlichter FAQ. Sonst Mensch
- [x] `model_decision` speichert Modell, Eingabe-Hash und Ausgabe, nicht den Tickettext
- [x] Staff-Suche mit Begründung und Link. Öffentliche Suche ohne Modell und ohne Klartext im Protokoll
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`, zusätzlich `pnpm dev:worker`. Die Suche bleibt auf `http://127.0.0.1:5173`. Solange die vier KI-Felder leer sind, gilt der Satz „Treffer wegen Kategorie/Titel“. Die Mailprüfung nutzt `MAILCHECK_AI_URL` und bleibt davon unabhängig. Ist dieser Server nicht erreichbar, bleibt die Mail ungelesen. `SEARCH_AI_AUTO_REPLY_CATEGORIES` bleibt leer, bis die Kanzlei Kategorien freigibt.

## Phase 7 — Abnahme

- [x] `GET /api/v1/staff/dashboard` mit Tag, Woche, Monat, Quartal und Jahr nach `Europe/Vienna`
- [x] Rolle `agent` sieht nur zugewiesene Tickets. `lead`, `admin` und der lokale Admin sehen die Kanzlei
- [x] Eingänge, Erledigungen, offene P1, Median bis zur ersten Reaktion, Median bis zur Lösung, Aufwand in Minuten
- [x] Überzogene Fernwartung mit Falldaten und Link auf `/mitarbeit/ticket/{nummer}`
- [x] Tortendiagramm: Mails, Webtickets, Erledigt, offene P1, P2 und P3, zusammen 100 Prozent
- [x] Seite `/mitarbeit/dashboard`, ohne Anmeldung keine Zahlen
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm dev`. Das Dashboard steht auf `http://127.0.0.1:5173/mitarbeit/dashboard`. Es braucht eine fertige Mitarbeitersitzung. In der Entwicklung bleibt der lokale Socket für die Verwaltung ohne Anmeldung Administrator.

Am 27.10.2026 wurden zuerst 610 fehlgeschlagene Test-Tickets entfernt und je Kategorie zwei behalten. Danach wurden auch diese Reste, die Personen mit Namen `Phase*` und die übrigen Testpersonen und Testlieferanten gelöscht. Die Append-only-Trigger an `ticket_event` und `login_audit` werden dafür nur in der Testfabrik kurz ausgeschaltet und danach wieder eingeschaltet. Jeder Integrationstest löscht seine eigenen Zeilen. Die Formularseite `/mitarbeit/vorgaenge` ist entfernt. Die stündliche Sicherung steht in `ENTWICKLUNGSUMGEBUNG.md`.

## Phase 8 — Abnahme

- [x] `apps/mcp` spricht nur die HTTP-API. Es gibt kein SQL-Werkzeug
- [x] Lesen: Gesundheit, Kategorien, Staff-Liste, ein Ticket, Dashboard, Prozessdaten, Mail-Prüfung
- [x] Staff-Aktionen spiegeln die vorhandenen POST-Routen. Admin-Routen und die öffentliche Beschaffungsentscheidung sind keine Werkzeuge
- [x] Dienst-Token `MCP_SERVICE_TOKEN`, mindestens 16 Zeichen. Er ist kein Mitarbeiter und sieht die Kanzlei. Der Token liegt nicht im Git. Nach `pnpm peers:convert` gilt die Gegenstelle `mcp` in `peers.json`
- [x] `.cursor/mcp.json.example` zeigt, wie Cursor den Server einträgt. Die echte Datei `.cursor/mcp.json` bleibt ignoriert
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm db:migrate`, denselben Token in die lokale Geheimdatei und in die Cursor-Umgebung schreiben, API neu starten. `KMBHELP_API_ORIGIN` ist `http://127.0.0.1:3000`.

## Phase 9 — Abnahme

Die Formularseite `/mitarbeit/vorgaenge` bleibt entfernt. Die Bearbeitung steht auf `/mitarbeit/ticket/{nummer}`. Verbindlich ist `docs/prozesse/14-bearbeitung.md`.

- [x] Dieselbe Ticketseite bearbeiten: jeder Mitarbeiter darf jedes offene Ticket ändern, außer die Zufriedenheit.
- [x] Erledigt setzt das Ticket auf geschlossen und legt eine Mail als Entwurf ab, Betreff `Ticket` plus Nummer. Der Text sagt, dass es gelöst ist, nennt den Link `/mitarbeit/ticket/{nummer}` und darunter die ursprüngliche Meldung.
- [x] Diese Antwort liest die KI, hängt sie an das Ticket und trägt die Zufriedenheit ein. Drei Zustände, als SVG und nicht als Emoji: zufrieden gelb, neutral grün, unzufrieden orange. Nur der Benutzer ändert das, nie der Mitarbeiter. Ohne Endpunkt, EU-Region, Schlüssel und AVV bleibt die Antwort ungelesen.
- [x] Der Mitarbeiter kann eine Erklärung am Ticket speichern.
- [x] Ein Knopf legt an den Auftraggeber einen Entwurf ab: ich arbeite jetzt an diesem Ticket, mit Link und ursprünglicher Meldung. Absender ist `GRAPH_MAILBOX`. Ohne Microsoft 365 antwortet die Aktion, dass der Entwurf nicht angelegt werden kann.
- [x] Eine Rückfrage wird am Ticket gespeichert und als Entwurf an den Benutzer abgelegt, mit Link und ursprünglicher Meldung. Jede Aktion schreibt eine Protokollzeile ohne Meldungstext.
- [x] Die Seite listet Helpdesk-Mails, die noch kein Ticket sind, und kann jede davon von Hand in ein Ticket umwandeln.
- [x] Wird ein Mail als Ticket angenommen, merkt sich die Anwendung den Grund. Wird ein Ticket als Fehlinterpretation markiert, wird genau dieses Ticket gelöscht und der Grund gespeichert, damit ein Mail künftig kein Ticket erzeugen darf. Das ist keine allgemeine Löschfunktion.
- [x] Die Mailprüfung liegt im Worker und spricht Ollama. `POST /api/v1/mail/review` und das MCP-Werkzeug `review_mail` gibt es nicht mehr
- [x] Der Agent meldet, ob ein Mail ein Ticket werden soll, dazu Kategorie, Priorität, Benutzer und einen verfügbaren Mitarbeiter. Die Verfügbarkeit kommt aus dem Microsoft-365-Kalender. Der Mitarbeiter erhält eine Mail mit Ticketnummer, allen Angaben und dem Originalmail als Anhang.
- [x] Playwright-Rauchtest: Ticket anlegen, die Beschreibung steht nicht in der öffentlichen Liste, Sprache und Darstellung wechseln.
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm dev`. Die Ticketseite steht auf `http://127.0.0.1:5173/mitarbeit/ticket/{nummer}`. Der Rauchtest ist `pnpm --filter @kmbhelp/web e2e`.

## Phase 10 — Abnahme

Verbindlich ist `docs/installation-linux.md`. Die Beispiele liegen unter `infra/`.

- [x] Unit-Dateien für API und Worker, Benutzer `kmbhelp`, `NODE_ENV=production`, Umgebungsdatei `/etc/kmbhelp/kmbhelp.env`
- [x] nginx und Apache mit TLS-Platzhaltern. `/api/` geht an die interne Adresse, die Website kommt aus `apps/web/dist`. Port 80 liefert `/.well-known/acme-challenge/` für Certbot und leitet den Rest auf HTTPS um
- [x] Debian 13, Verwaltungspakete, Node 22, PostgreSQL 17. Größe für 250 Benutzer, 5 IT-Mitarbeiter, 10 Tickets am Tag, 10 Jahre: 2 vCPU, 4 GB Hauptspeicher, 80 GB Platte
- [x] Betriebsskizze `docs/betriebsskizze.drawio`: Prozesse, Verzeichnisse, Speicher, API, MCP, Mail, Kalender, KI
- [x] `API_HOST` ist die interne Adresse des Servers. `127.0.0.1` würde jeden Besucher als localhost zeigen und die Verwaltung ohne Anmeldung öffnen
- [x] PostgreSQL-Rolle `kmbhelp`, kein Superuser, Eigentümer der Datenbank `kmbhelp`
- [x] Stündlicher Backup-Cron, Custom-Format, sieben Tage, Passwort nur in der Umgebungsdatei
- [x] Upgrade `pnpm db:migrate` und `systemctl restart kmbhelp-api kmbhelp-worker`
- [x] `pnpm test` und `pnpm typecheck`

Start: die Schritte in `docs/installation-linux.md` auf dem Linux-Rechner. Auf diesem Arbeitsplatz bleibt `pnpm dev`.

## Phase 11 — Abnahme

Die App liegt in `apps/mobile`. Verbindlich für die Stores ist `docs/mobile-stores.md`. Der erste Satz dort sagt, dass Zertifikate und Store-Richtlinien nachgezogen werden.

- [x] Öffentlich: Ticket wie die Website, Quelle `app`, ohne die Liste offener Tickets. Menü: Ticket erfassen, Anleitungen, Dashboard. Titelleiste: Suche, Sprache, Hell/Dunkel
- [x] Anmeldung und IT-Liste sind in der App nicht eingeblendet. Das Dashboard nutzt eine gespeicherte Sitzung. Das Passwort wird nicht gespeichert
- [x] Dieselbe HTTP-API. Keine zweite Geschäftslogik
- [x] `eas.json` ohne Token, ohne Team-ID und ohne Schlüssel
- [x] Start über `index.ts` im App-Ordner. `expo/AppEntry.js` findet `App.tsx` unter pnpm nicht
- [x] `pnpm test` und `pnpm typecheck`

Start: `pnpm --filter @kmbhelp/mobile start`. Produktion spricht `https://helpdesk.kmbcloud.at`.

## Phase 12 — Abnahme

Die App ist in Betrieb. Diese Phase härtet sie, prüft sie an echten Vorgängen und hält das Notfallblatt fest. Der Zweig ist `phase/12-haerten`.

- [x] `/verwaltung/tests` nur für Administratoren. Die Dienste sind von der Konfiguration dorthin gezogen. Der Knopf T prüft weiter nur den jeweiligen Dienst
- [x] `/verwaltung/ki-mailtest` zeigt den Abfragetext (`MAILCHECK_AI_PROMPT`), lokales Modell und OpenRouter-Modell (Dropdown mit Kosten, Cache einmal täglich). Die lokale Modellliste kommt von Ollama unter `MAILCHECK_AI_URL` (`/api/tags`). `MAIL_AI_PROMPT` bleibt der alte JA/NEIN-Auftrag für Suche. Die Checkbox „Automatischer Mail Check aktiv“ steht rechts neben dem Text. Geänderter Abfragetext wird gespeichert. Höchstens ein KI-Job läuft gleichzeitig; ungelesene Mails eines Zyklus werden nacheinander geprüft
- [x] `/verwaltung/mailbox` listet den ganzen Posteingang der Helpdesk-Mailbox, gelesen und ungelesen. Die Tabelle zeigt Absender schmaler, Datum als `dd.MM HH:mm`, Betreff und höchstens 800 Zeichen Text in einer breiteren Spalte; Betreff und Text sind in der Zelle scrollbar, die Tabelle hat horizontale und vertikale Rollbalken. Neu einlesen und der Erstaufruf zeigen den Wartecursor. Graph-Fehler liefern eine ausführliche Meldung statt nur „internal“. T öffnet KI-Mailtest in derselben Seite und füllt die E-Mail. Eine ungelesene Zeile trägt G auf dunklem Grund, eine gelesene U auf hellem Grund. Mehr als 500 Nachrichten zeigen die neuesten 500
- [x] Mailprüfung: mit `OPENROUTER_API_KEY` und `OPENROUTER_MODEL` geht die Abfrage an OpenRouter statt an Ollama; sonst weiter lokal über `MAILCHECK_AI_*`. Ungelesene Mails holt der Worker einzeln nach, damit Graph den Text nicht in der Liste kürzt; an die KI gehen weiter höchstens 5000 Zeichen
- [x] Mailprüfung antwortet nur mit SUPPORT, ANTWORT oder SPAM. Wichtigkeit P1 sehr wichtig, P2 wichtig, P3 bei Gelegenheit, P4 nicht eingeordnet
- [x] An die MAILCHECK-KI gehen höchstens 5000 Zeichen der Mail (Kopfzeilen und Text); der Rest wird vorher abgeschnitten
- [x] nginx/Apache: unter `/api/` Timeouts mindestens 360s (`proxy_read_timeout`/`proxy_send_timeout` bzw. `ProxyTimeout`), sonst scheitert der KI-Mailtest. Steht in `docs/installation-linux.md` und `docs/betrieb.md`
- [x] `docs/nachtwache.md` hält das Sicherheitsbild fest. `docs/handlauf.md` hält fest, wo die Arbeit flüssiger werden kann. Beides ist beschrieben und noch nicht als Änderung eingebaut
- [x] Der Worker auf dem Entwicklungsrechner liest die Helpdesk-Mailbox und lässt jede Mail liegen. Auf kmbhelp greifen vor der KI die Vorregeln `MAILCHECK_REGELN`. Danach landen SUPPORT und ANTWORT in Tickets, alles andere in Junk-E-Mail. Fehlt ein Regel-Ordner, schreibt das Protokoll den Fehler und die Regel entfällt
- [x] `MAILCHECK_REGELN` steht in der Konfiguration und auf der Konfigurationsseite, mit Prüfung der Regular Expressions. Auslieferung: Action1, Dmarc, fdnas, Info, Proxmox, Ubiquiti
- [x] Auf `/ticket/{code}` steht die ursprüngliche Meldung unveränderbar oberhalb der Bearbeitung. Die Bearbeitungsbox enthält nur spätere Texte von Anwender und Mitarbeiter. Darunter bleibt die Historie mit Datum, Person und Text. PDF und CSV enthalten das komplette Ticket
- [x] Der Knopf M steht links neben der Mitarbeiterliste. Nur ein Administrator ändert sie, nach Rückfrage. Die Übergabemail wird verschickt. Die Priorität ist eine Auswahlliste für Administratoren und angemeldete Mitarbeiter, mit Rückfrage und sofortigem Speichern. Der Verlauf steht unter der Dateiliste. Die Formatleiste zeigt Strichsymbole
- [x] `mail_lesson` speichert `ignored`. `mail.log` nennt Absender, Empfänger, Betreff und das Ergebnis auf Deutsch. `activity.log` nennt die Seite auf Deutsch und lässt die Adresse am Zeilenende weg
- [x] Designsprache Leitstand fest. Dokumentation in `docs/design/`. IBM Plex Sans lokal unter `apps/web/public/fonts/`
- [x] Konfiguration: `MAILCHECK_AI_*` statt `MAILCHECK_KI_*`, Gruppen nach Präfix mit Rahmen und Auf-/Zuklappen
- [x] Apache License 2.0: `LICENSE`, `NOTICE`, `docs/lizenz.md`, SPDX in den Quelldateien, `license` in den Paketen
- [x] Hersteller und Autoren in `docs/hersteller.md`, `NOTICE`, README und `package.json` (Ing. Wolfgang Preier / Penguin Power Communication; Co-Autor Auto / Cursor Composer)
- [x] Shop-Schnittstelle `/api/v1/partner/shop` mit HMAC-Signatur, Nonce, IP-Liste, Idempotenz über `shop_ref`, Abschluss per `PATCH` und signierten Meldungen an den Shop über `partner_outbox`. Beschrieben in `docs/schnittstellen.md` Abschnitt 19. Die Schlüssel `PARTNER_SHOP_SECRET` und `PARTNER_SHOP_WEBHOOK_SECRET` trägt Wolfgang auf dem Server ein
- [x] Sicherheitsreport: `docs/sicherheitsreport.md`, `pnpm security:report` (eigenes Krypto + `pnpm audit` / outdated)
- [x] WebAuthn-Registrierung bevorzugt Ed25519, dann ES256, dann RS256 (`supportedAlgorithmIDs`)
- [x] nginx/Apache-Vorlagen: nur TLS 1.2 und 1.3, moderne ECDHE-AEAD-Cipher
- [x] `drizzle-orm` ≥ 0.45.4 in API und DB-Paket (Audit Identifier-Injection)
- [x] CRA: `docs/cra/`, `SECURITY.md`, `@kmbhelp/ppcseal`, `pnpm cra:evidence` (Ablage `/var/lib/kmbhelp/cra/`, Seal-Platzhalter)
- [x] Bibliotheken 20.12.2026: gleiche Major, aktuelle Patches; Vite 8, Vitest 5, ESLint 10. Zurückgehalten: Zod 4, TypeScript 6/7, Expo 55–58, `@types/node` 26. Stand in `docs/sicherheitsreport.md` und `version.md` (V 0.4.34)
- [x] Pläne 20.12.2026: `docs/stack-bruch.md` (Node 26, TypeScript 6, Zod 4, Expo 58, pnpm, optional PostgreSQL) und `docs/bibliothek-update.md`. Umsetzung erst nach Freigabe
- [x] Auslieferung 20.12.2026: Vorlagen für SeDat und Seda, PROXY-Auswertung in der API, Startskript ohne Inline-Code. Öffentliche Umschaltung erst mit SAN `helpdesk.kmbcloud.at` und SPA-Fallback. Stand `docs/auslieferung-seda.md` und `version.md` (V 0.4.35)
- [x] Gegenstellen 20.12.2026: MCP und Shop in `peers.json`, Konversion `pnpm peers:convert`, API-TLS vorbereitet. Live bleibt HTTP, bis die interne CA ein Serverzertifikat und ein SeDat-Client-Zertifikat ausstellt. Stand `docs/sicherheit.md` und `version.md` (V 0.4.36)
- [x] TOTP-SHA-256: neue Geheimnisse nutzen SHA-256, die Prüfung akzeptiert weiter SHA-1
- [x] Notfallblatt: `docs/notfallblatt.md`
- [x] SPA-Fallback: `kmbhelp-web` liefert `index.html` für `/anmelden` und die übrigen React-Pfade
- [ ] Praxistest, Seal-Mandant setzen, API-TLS sobald die CA-Dateien da sind

Start: `pnpm dev`. Die Seiten stehen auf `http://127.0.0.1:5173/verwaltung/tests`. Ein Benutzer ohne Helpdesk-Gruppe erhält von der API 401.

## Offene Rückfragen

- Graph Admin-Consent und Kalender-Reichweite
- Apple- und Google-Konten der GmbH
