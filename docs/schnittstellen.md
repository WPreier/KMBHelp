# Schnittstellen

Basis-URL Produktion: `https://helpdesk.kmbcloud.at`
API: `https://helpdesk.kmbcloud.at/api/v1`
OpenAPI: `https://helpdesk.kmbcloud.at/api/docs`
Gesundheit: `https://helpdesk.kmbcloud.at/api/health`. Die öffentliche Route hinter SeDat steht in `docs/auslieferung-seda.md`. Die API spricht auf `API_HOST`. Ohne `API_TLS_CERT` und `API_TLS_KEY` bleibt dieser Weg HTTP, damit der laufende Betrieb nicht abbricht. Mit beiden Dateien spricht die API TLS. `API_TLS_REQUIRE_CLIENT` verlangt zusätzlich ein Client-Zertifikat gegen `API_TLS_CLIENT_CA`. `smtp` ist `up`, wenn `MAIL_SMTP_SERVER` auf `MAIL_SMTP_PORT` eine Verbindung annimmt, sonst `down`. Das ändert den Status der Seite nicht.

## 1. E-Mail

- Postfach `helpdesk@kmbcloud.at`.
- Abruf über Microsoft Graph (`Mail.Read`, `Mail.ReadWrite`, `Mail.Send`, `Calendars.ReadWrite` als Application-Permission mit Admin-Consent). `Mail.Send` gilt für die Fehlermail an `MAIL_ERROR_TO`, wenn eine Ollama-Abfrage länger als 5 Minuten dauert, und für die Tagesmail mit den offenen Warnungen ab `MAIL_NOTICE_DIGEST_HOUR`. Gelingt Graph nicht, schickt Postfix auf `127.0.0.1:25` dieselbe Mail an `MAIL_SMTP_TO`. `MAIL_SMTP_LOGIN` ist `none`. Antworten an Melder bleiben Entwürfe. Der Takt steht in `WORKER_SCHEDULE`. Auslieferung: 00:00–08:00 alle 30 Minuten, 08:00–17:00 alle 10 Minuten, 17:00–24:00 alle 30 Minuten. Die Uhr ist `SYSLOG_UTC_OFFSET`. Der Prozess schreibt trotzdem etwa jede Minute einen Herzschlag, damit `GET /api/health` ihn nicht als ausgefallen wertet.
- Idempotenz über `internetMessageId`. Dieselbe Mail erzeugt nie ein zweites Ticket und keine zweite Antwort.
- Vor der KI verschiebt der Worker Treffer aus `MAILCHECK_REGELN` (Zeilen `Regular Expression;Zielordner`) in die genannten Unterordner des Posteingangs. Fehlt der Ordner, schreibt `mail.log`/`error.log` den Fehler und die Regel entfällt. Danach fragt er Ollama unter `MAILCHECK_AI_URL` mit dem Modell `MAILCHECK_AI_MODEL`. Auslieferung: `http://192.168.191.131:11434` und `gemma4:12b` (auch `gemma4:26b`, `qwen3.8:27b`). Sind `OPENROUTER_API_KEY` und `OPENROUTER_MODEL` gesetzt, nutzt er OpenRouter statt Ollama. Pro Zyklus werden die verbleibenden ungelesenen Mails nacheinander geprüft; an die KI geht immer nur eine Anfrage gleichzeitig. `MAILCHECK_AI_ACTIVE` steuert den automatischen Lauf (`on` Auslieferung, `off` stoppt vor der nächsten Mail und zwischen den KI-Schritten; der manuelle KI-Mailtest bleibt nutzbar). API und Worker lassen höchstens einen KI-Job gleichzeitig laufen; weitere Anfragen warten. Der Worker reagiert nur auf SUPPORT und ANTWORT. SUPPORT legt ein Ticket an. Die genannte Kategorie wird angelegt, wenn sie fehlt, Gruppe `manual`, erste Kenntnis als Standard. Eine eindeutige Wichtigkeit setzt P1 (sehr wichtig), P2 (wichtig) oder P3 (bei Gelegenheit). P4 heißt nicht eingeordnet und setzt keine Priorität; fehlt die Zeile, fragt der Worker einmal nach. Sonst gilt die Rechnung aus der Wirkung. ANTWORT hängt den Antworttext an die TICKET-ID (`YY-NNNN`), sonst an Betreff oder `In-Reply-To`. Fehlt die ID oder ist das Ticket geschlossen, wird die Mail wie SUPPORT angelegt. SUPPORT und ANTWORT landen im Ordner Tickets, alles andere in Junk-E-Mail. Dauert eine Abfrage über 5 Minuten, geht eine Mail an `MAIL_ERROR_TO` (`helpdesk@ppc.at`) und die ursprüngliche Mail wird ein Ticket mit P3 und `FALLBACK_CATEGORY` (`printer`). Ist Ollama nicht erreichbar, bleibt die Mail ungelesen. Die Zuordnung nimmt den ersten aktiven Mitarbeiter mit passender Kenntnis, der im Kalender frei ist. Der Termin beginnt `CALENDAR_DELAY_P1` (0), `CALENDAR_DELAY_P2` (60) oder `CALENDAR_DELAY_P3` (240) Minuten nach dem Anlegen. Ist der Platz belegt, rückt er in 30-Minuten-Schritten. Ohne Microsoft-365-Freigabe bleibt der erste passende Mitarbeiter, und es wird kein Termin erfunden.
- Antwort an den Absender von `GRAPH_MAILBOX` als Entwurf: Betreff `KMBHelp Ticket "{code}"` und in Klammern die ersten höchstens 50 Zeichen des Mailbetreffs. Der Text beginnt mit Hallo, nennt helpdesk.kmbcloud.at, Grußformel, dann Ticket-ID, Link `/mitarbeit/ticket/{nummer}`, Datum, Wichtigkeit, Kategorie, Absender, Betreff und die Zusammenfassung. Angehängt ist die Originalmail als `original.eml` (MIME inkl. Anlagen, soweit Graph sie liefert und die Datei unter 3 MB bleibt). Dieselbe Datei liegt am Ticket und ist auf der Ticketseite herunterladbar. Einen Geheimlink gibt es nicht. Die Antwort wird nicht verschickt. Sie liegt im Ordner Entwürfe von `helpdesk@kmbcloud.at`. Jede Aktion des Workers schreibt eine Zeile in `activity_log` und in die Protokolldatei. Der Text der Meldung steht dort nicht.
- Kalendereintrag beim Bearbeiter: Betreff `Neues Ticket` plus Mail-Betreff. Der Körper enthält die komplette Mail, Absender und den Link `/mitarbeit/ticket/{nummer}`. Diese Seite folgt in Phase 9. Die Dauer ist `CALENDAR_DEFAULT_MINUTES`, Auslieferung 30. Sobald Phase 6 eine Dauer zwischen 5 und 480 Minuten nennt, gilt diese Zahl für genau dieses Ticket. Zu viel Text löscht der Mitarbeiter im Kalender selbst. Eine P1-Mail an `ONCALL_EMAIL` wird nur als Entwurf angelegt, wenn die Adresse gesetzt und Graph konfiguriert ist.
- Wird ein inaktives Ticket wieder geöffnet, liegt eine Mail an alle aktiven Mitarbeiter als Entwurf im Ordner Entwürfe: `Ticket {nummer} ist wieder offen`, plus der Link `/mitarbeit/ticket/{nummer}`. Ohne Graph bleibt das Ereignis stehen, der Worker legt den Entwurf an, sobald die Werte gesetzt sind.
- Der Worker ist ein eigener Prozess `kmbhelp-worker`. Ohne Tenant-Werte protokolliert er `not_configured` und stürzt nicht ab. Die Webseite funktioniert weiter, wenn er steht. `GET /api/health` zeigt `worker` als `up`, `down` oder `not_configured` und `smtp` als `up` oder `down`. Beides macht die API nicht unerreichbar.

## 2. Benutzer-Web

- Ticket erfassen.
- Öffentliche Übersicht nach Abteilung nur in der reduzierten Form aus `docs/sicherheit.md`.
- Sprache aus `Accept-Language`, umschaltbar Deutsch / Englisch, weitere Sprachen als zusätzliche JSON-Dateien ohne Codeänderung. Wahl in einem Cookie `kmbhelp_lang`.
- Helligkeit in Cookie `kmbhelp_theme` (`light` oder `dark`), zusätzlich `prefers-color-scheme` als Startwert.
- Kein Cookie-Banner. Es werden nur technisch nötige Cookies gesetzt (Sprache, Theme). Das ist eine Produktentscheidung der Kanzlei; die Software lädt keine Tracker.
- Kopfzeile: links das KMB-Logo, dann `www` nach `https://kmb-steuerberatung.at`, `Home` nach `https://home.kmbcloud.at`, `Wiki` nach `https://wiki.kmbcloud.at`. Rechts von Wiki ein kleines Suchfeld ohne Beschriftung, der Knopf ist eine Lupe. Danach kleine Flaggen für Deutsch und Englisch, dann Sonne und Mond für Hell und Dunkel, links vom Malama-Logo. Ziel von Malama ist `https://malama.at`. Hell nutzt `kmb-logo--light.png` und `malama-logo-light.svg`, Dunkel nutzt `kmb-logo-dark.png` und `malama-logo-dark.svg`. Externe Links öffnen ein neues Fenster. Dieselbe Hintergrundfarbe trägt den Balken darunter mit `KMBHelp` und dem Satz „IT Helpdesk für die KMB Steuerberatung“. Darunter, nah am Balken, liegen Dashboard, Ticket erfassen, Meine offenen Tickets, Alle offenen Tickets und Abgeschlossene Tickets. Ohne Sitzung sind diese Punkte ausgeblendet und es bleibt die Anmeldung. Links von Anmeldung steht Administrator oder Benutzer mit der E-Mail. Nach der Anmeldung heißt der Knopf Abmeldung.
- Datumseingaben im Format `dd.MM.yyyy`. Die öffentliche Liste ist eine einzeilige Tabelle. Die Spalte Mitarbeiter enthält die E-Mail-Adresse, sonst `helpdesk@kmbcloud.at`. Die Auswahlliste kommt aus `staff` und nicht aus dem Verzeichnis. `GET /api/v1/tickets/assignees` liefert Anzeigename und E-Mail der aktiven Helpdesk-Konten. Nur ein Administrator ändert die Auswahlliste, und erst nach der Rückfrage. Die Mail an den neuen Mitarbeiter geht über `sendMail` und enthält Ticketnummer, Kategorie, Betreff, Beschreibung, Melder, Daten, Priorität und den Link. Eine Änderung speichert nur diese Adresse. Die Archivseite `/archiv/{code}` mit Summary, Fazit, PDF und Dateien bleibt über die Summary-Seite erreichbar. Auf der Ticketseite steht die Checkbox ohne Beschriftung links neben PDF erstellen, der Link Index ist dort entfernt. Die übrigen Köpfe sind ID, Text, Alter und Ablauf bis. Die Zeilen wechseln hell und dunkel. Die Tabelle hat denselben leichten Rahmen und Schatten wie die Eingabefelder. Neben „Ticket anlegen“ steht „Zurücksetzen“ und leert das Formular.
- Bedienbar mit Tastatur, auf schmalen Displays eine Spalte. Touch-Ziele sind mindestens 44px, die Flaggen- und Darstellungs-Knöpfe in der Kopfzeile sind kleiner.

## 3. IT-Mitarbeiter-Web

- Alle offenen Tickets und Meine offenen Tickets. Meine offenen Tickets filtert auf die E-Mail der Sitzung.
- Höchstens 10 Tickets, die in Arbeit oder kürzlich geschlossen sind, mit Beschreibung und Dauer bis zur Lösung.
- Nur nach Staff-Anmeldung.

## 4. FAQ

- Redaktionell gepflegte kurze Anleitungen.
- Startbestand als leere Struktur plus die im Ticketkatalog genannten Stichworte (ELDA, Smartcard, VPN, Scanstau, FinanzOnline, Virenscanner), Texte schreibt die Kanzlei.

## 5. Gelöste Tickets

- Staff sieht den durchsuchbaren Bestand gelöster Tickets.
- Öffentlich nur, was als Wissensartikel freigegeben und redigiert wurde.

## 6. KI-Suche

Die Kopfzeile sucht mit `scope=verdict`, `scope=summary` oder `scope=ticket`. Ohne `scope` bleibt die bisherige Suche in FAQ und redigiertem Wissen. Fazit und Summary durchsuchen nur abgeschlossene Tickets. Der Bereich Ticket durchsucht den Text nur mit Staff-Sitzung. Ohne Sitzung sucht er den Betreff abgeschlossener Tickets.

Für ein späteres lokales Suchmodell sind die Konfigurationsfelder `SEARCH_MODEL_URL`, `SEARCH_MODEL_NAME`, `SEARCH_MODEL_INTERFACE` (`api`, `rest` oder `ssh`), `SEARCH_MODEL_CALL`, `SEARCH_MODEL_USER`, `SEARCH_MODEL_PASSWORD`, `SEARCH_MODEL_API_ID` und `SEARCH_MODEL_API_KEY` angelegt. Für `SEARCH_MODEL_NAME` und `MAILCHECK_AI_MODEL` gelten dieselben Namen: `gemma4:12b`, `gemma4:26b`, `qwen3.8:27b`. Passwort und Schlüssel bleiben Geheimnisse. Es gibt noch keinen Aufruf. Die Suche bleibt Volltext, bis ein Modell feststeht.

`POST /api/v1/staff/tickets/work/{code}` speichert den Tickettext. Die Antwort nennt `updatedAt` und `lastEditor`. Dieselben Leser wie die Wiki-Seite. Ohne Sitzung antwortet der Aufruf mit 401. Ein eingefrorenes Ticket antwortet mit 409.

`POST /api/v1/staff/tickets/work/{code}/files` speichert eine Datei. `TICKET_FILE_TYPES` und `TICKET_FILE_MAX_BYTES` legen Endungen und Größe fest. Ein fremder Typ antwortet mit „Dateitype unzulässig“, eine zu große Datei mit „Datei ist zu groß“. Passt der Inhalt nicht zur Endung, antwortet der Aufruf mit „Dateiinhalt entspricht nicht der Dateiendung, diese Datei wird nicht akzeptiert.“ und speichert nichts. `GET /api/v1/staff/tickets/work/{code}` nennt dieselben Grenzen als `fileTypes` und `maxFileBytes`.

## 6a. Bisherige Suche

- Auf allen inhaltlichen Seiten ein Suchfeld.
- Durchsucht FAQ, freigegebene Artikel und — nur für Staff — Tickettexte.
- Ergebnis: Link, Titel, kurze Begründung warum der Treffer passt. Keine freie Nacherzählung von Mandantendaten in der öffentlichen Suche.
- Die Begründung kommt vom Modell und wird mit den Treffer-Ids gespeichert, wenn ein Staff sucht. Öffentliche Suche speichert nur den Suchbegriff-Hash und die Zeit, nicht den Klartext, sofern der Begriff personenbezogen sein könnte. Einfacher und verbindlich: öffentliche Suchanfragen werden nicht dauerhaft im Klartext gespeichert.

## 7. Dashboard

- Nur Staff. `GET /api/v1/staff/dashboard?range=day|week|month|quarter|year`. Ohne Anmeldung 401. Localhost zählt als Kanzlei.
- Rolle `agent` sieht Tickets, die ihm zugewiesen sind. Rolle `lead`, `admin` und der lokale Admin sehen die Kanzlei.
- Der Zeitraum folgt `Europe/Vienna`. Die Woche beginnt am Montag. Offene P1 sind der aktuelle Bestand, nicht der Zeitraum.
- Eingänge sind Tickets mit `created_at` im Zeitraum. Erledigungen sind Tickets mit `closed_at` im Zeitraum. Der Aufwand ist die Summe von `effort_minutes` dieser Erledigungen. Eine Erledigung ohne Minuten zählt als 0. Die Minuten werden beim Schließen durch einen Mitarbeiter eingetragen. Die öffentliche Liste fragt sie nicht ab.
- Die erste Reaktion ist das erste Ereignis `assigned`, `reply`, `closed` oder `priority_changed` nach dem Anlegen. Die Lösung ist `closed_at` minus `created_at`. Beide Mediane sind in Minuten, gerundet. Fehlt ein Wert, steht `null`.
- Eine Fernwartung, deren Fenster vorbei ist und die kein `ended_at` hat, erscheint mit Nummer, Betreff, Kategorie, Priorität, Status, Lieferant, Kontoname und Fenster. Der Link führt auf `/mitarbeit/ticket/{nummer}`. Der Beschreibungstext steht dort, nicht in der Liste.
- Das Tortendiagramm teilt jede Meldung genau einmal zu. Noch nicht erledigte Mails sind „Mails“, noch nicht erledigte Web- und App-Tickets sind „Webtickets“, die übrigen nicht erledigten Meldungen stehen nach P1, P2 und P3. „Erledigt“ sind die im Zeitraum geschlossenen. Die gerundeten Anteile ergeben 100 Prozent. Die nicht erledigten Anteile sind der aktuelle Bestand.
- Die Seite ist `/mitarbeit/dashboard`. Die Ticketseite ist nur für Mitarbeiter und enthält die Beschreibung. Die öffentliche Liste bleibt ohne Text, Melder und Kommentare. Bearbeiten kommt in Phase 9.
- `GET /api/v1/staff/services` prüft Datenbank, Mail-Worker, Postfix, Verzeichnis mit Zertifikat und Dienstkonto, Helpdesk-Mailbox, Ollama und das Syslog-Ziel. `GET /api/v1/staff/services/{code}` prüft nur diesen Dienst. `code` ist `database`, `worker`, `smtp`, `directory`, `mailbox`, `ollama` oder `syslog`. Dieselben Leser wie das Dashboard. Jeder Dienst ist `ok` oder `error`, mit deutschem und englischem Satz. Die Liste steht auf `/verwaltung/tests`. Der Knopf T ruft die einzelne Prüfung auf. Die Prüfung dauert höchstens wenige Sekunden. Syslog gilt als in Ordnung, sobald ein Ziel gesetzt ist. UDP bestätigt den Empfang nicht.

## 8. Admin, nur intern und nur authentifiziert

- `GET /api/v1/admin/mail-test` liefert Abfragetext (`MAILCHECK_AI_PROMPT` bzw. Auslieferung), lokales Modell und die Modellliste von Ollama unter `MAILCHECK_AI_URL` (`/api/tags`; Fallback `gemma4:12b`, `gemma4:26b`, `qwen3.8:27b`), OpenRouter-Modelliste (textoptimiert, nach Input-Kosten sortiert, Cache einmal täglich), `provider`, `active`. Einrichtung eines Ollama-Hosts: `docs/ollama-debian.md`. `POST /api/v1/admin/mail-test` mit `{ prompt, email, model? }` prüft die E-Mail wie der Worker und speichert einen geänderten Abfragetext als `MAILCHECK_AI_PROMPT`. `POST /api/v1/admin/mail-test/prompt` speichert den Abfragetext sofort. `POST /api/v1/admin/mail-test/model` mit `{ model, provider }` speichert `MAILCHECK_AI_MODEL` oder `OPENROUTER_MODEL` (leeres OpenRouter-Modell schaltet auf Ollama zurück). `POST /api/v1/admin/mail-test/active` schreibt `MAILCHECK_AI_ACTIVE`. Hinter nginx oder Apache brauchen `/api/` Timeouts von mindestens 360 Sekunden. Siehe `docs/installation-linux.md` und `infra/nginx/helpdesk.conf`.
- Der Worker liest ungelesene Mails. Solange `NODE_ENV` nicht `production` ist, bleibt es beim Lesen: kein Ticket, kein Verschieben, kein Gelesen-Setzen. In Produktion wird nur eine als Ticket erkannte Mail verarbeitet und danach in den Unterordner `Tickets` des Posteingangs verschoben. Antwort, Abschluss, Fremd und Spam bleiben ungelesen und werden über `mail_lesson` mit `ignored` nicht noch einmal geprüft. Die Prüfung `mail_lesson_outcome` lässt `accepted`, `rejected` und `ignored` zu. `GET /api/v1/staff/tickets/work/{code}/csv` lädt dasselbe Ticket wie das PDF, inklusive Historie.
- `GET /api/v1/admin/mailbox` listet den Posteingang, gelesen und ungelesen, neueste zuerst, höchstens 500 Nachrichten. Die Seite zeigt Absender, Datum als `dd.MM HH:mm`, Betreff und höchstens 800 Zeichen maskierten Text. Die API liefert die übrigen Felder weiterhin mit. `truncated` ist wahr, wenn ältere Nachrichten im Postfach bleiben. `GET /api/v1/admin/mailbox/message?id=` liefert eine Nachricht einzeln mit vollem Text (Graph-Listen können den Body kürzen) und den Quelltext für den Mailtest. `POST /api/v1/admin/mailbox/read` mit `{ graphId, unread }` setzt gelesen oder ungelesen. Der Worker liest ungelesene Nachrichten und holt den Volltext je Mail nach.
- Diese drei Wege gelten für localhost, den lokalen Admin und ein Helpdesk-Konto. Ein angemeldetes Konto ohne Helpdesk-Gruppe erhält 401. Der Mailtext steht nicht in der öffentlichen Liste.
- Das lokale Admin-Passwort wird auf der Website nicht geändert.
- MFA eines Staff-Kontos zurücksetzen.
- Kenntnisse, Aufgaben und Kategorien je Helpdesk-Mitarbeiter.
- Diese Zuordnung ist die Eingabe für die KI-Zuteilung zusammen mit dem Kalender.
- Graph-Berechtigung `Calendars.ReadWrite` auf die Postfächer der Helpdesk-Mitarbeiter, nicht auf die ganze Firma, soweit der Tenant das hergibt (Application Access Policy).

## 9. Öffentliche Seiten ohne Benutzerkonto

Siehe Sicherheitsdokument. Anonym ist erlaubt. IP-Log ist Pflicht.

## 10. Staff-Anmeldung

Wie in `docs/sicherheit.md`. Domäne `kmbcloud.at`, Server `MADC1.kmbcloud.at`, Gruppe `HelpdeskAdmins` unter `kmb/Sicherheitsgruppen`. Das Dienstkonto und das Zertifikat von MADC1 liegen nur in der lokalen Datei außerhalb des Projektordners.

`POST /api/v1/auth/login` prüft beim ersten Mal das Passwort. Für AD-Konten ruft das die Verzeichnis-Schnittstelle auf. Fehlen `LDAPS_URL`, Bind-DN, Bind-Passwort, Basis-DN oder Gruppen-DN, antwortet die API mit 503 und speichert nichts. Ein Test-Double ersetzt das Verzeichnis in den Tests. Das Passwort steht weder in der Datenbank noch im Audit. `login_audit` ist nur anhängbar. Wird ein Konto gelöscht, bleibt die Zeile und der Verweis wird leer.

Ist MFA eingerichtet, genügen E-Mail und TOTP oder Passkey. Die Mitgliedschaft wird dabei erneut geprüft. Wer nicht mehr in HelpdeskAdmins ist, erhält dieselbe öffentliche Ablehnung wie bei einem falschen Passwort. Das Audit nennt `not_member`.

Die Sitzung heißt `kmbhelp_session`, `HttpOnly`, `SameSite=Lax`, `Secure` nur über https. Der CSRF-Wert heißt `kmbhelp_csrf` und ist für die Seite lesbar. Änderungen senden ihn als `x-kmbhelp-csrf`. Eine Sitzung mit offener MFA-Einrichtung darf keine Staff-Tickets lesen.

Nach einer fertigen Anmeldung liefert `POST /api/v1/auth/totp/setup` den gespeicherten Einmalcode der Sitzung, als `otpauth`-Adresse. Die Seite zeigt ihn als QR-Code und als Text. Ein zweiter Aufruf liefert denselben Code. `POST /api/v1/auth/totp/check` prüft die eingegebene Zahl und antwortet `{ ok: true }` oder `{ ok: false }`. Anmeldung, Prüfung, Abmeldung und der Aufruf von `/anmelden` gehen ins Aktivitätsprotokoll und per Syslog. `LOG_ROTATE_DAYS` verschiebt die vier Protokolldateien alle 30 Tage nach `name.log_ddMMyyyy`. Passkey und TOTP: `POST /api/v1/auth/totp/setup`, `POST /api/v1/auth/totp/confirm`, `POST /api/v1/auth/webauthn/register/options`, `POST /api/v1/auth/webauthn/register/verify`, `POST /api/v1/auth/webauthn/login/options`, `POST /api/v1/auth/webauthn/login/verify`. Abmelden: `POST /api/v1/auth/logout`.

`WEBAUTHN_RP_ID` und `WEBAUTHN_ORIGIN` überschreiben die Vorgaben. Sonst gilt in Produktion `helpdesk.kmbcloud.at`, lokal `127.0.0.1` und `http://127.0.0.1:5173`.

## 11. Lokaler Admin

Bei `scripts/install.ts` einmalig abgefragt oder über Umgebungsvariable, die danach aus der Shell-History entfernt wird. Es gibt genau einen solchen Account. Das Passwort liegt als Argon2id-Hash.

`GET /api/v1/admin/staff` listet die Konten aus der Datenbank, ohne das Verzeichnis zu lesen, ohne Passwort-Hash und ohne TOTP-Geheimnis. Die Seite zeigt diese Liste und ruft danach `POST /api/v1/admin/directory/read` auf. Der liest `HelpdeskAdmins` und gleicht sie über die E-Mail-Adresse ab. Der Name ist `cn`. `POST /api/v1/admin/directory/deactivate` setzt ausgewählte Konten inaktiv, wenn sie nicht mehr in der Gruppe sind. Mitarbeiter werden nie gelöscht. `POST /api/v1/admin/password` ändert nichts und antwortet 403. Das Admin-Passwort ist vorgegeben. Der Klartext steht in keiner Datei. Der Argon2id-Hash liegt in der Tabelle `staff`, Spalte `password_hash`. `POST /api/v1/admin/staff/:id/mfa/reset` löscht TOTP, Passkeys und Sitzungen und bleibt dem lokalen Admin vorbehalten. `POST /api/v1/admin/staff/:id/access` ersetzt die Zuordnung von Kenntnissen und Kategorien und bleibt ebenfalls dem lokalen Admin vorbehalten.

`POST /api/v1/admin/skills` und `DELETE /api/v1/admin/skills/:code` legen eine Kenntnis an oder löschen sie. `POST /api/v1/admin/categories` und `DELETE /api/v1/admin/categories/:code` tun dasselbe für Kategorien. Der Text darf 80 Zeichen lang sein, muss einen Buchstaben enthalten und darf nicht schon als Code oder Bezeichnung vorhanden sein. Vor dem Anlegen fragt die API den konfigurierten KI-Anbieter. Der Prompt für eine Kenntnis ist `Kann dieser Text als Kenntnis einer Person kategorisiert werden? ` plus der eingegebene Text. Für eine Kategorie lautet er `Kann dieser Text als Ticketkategorie kategorisiert werden? ` plus der Text. Die Anfrage ist `task: accept_term` und wartet höchstens 30 Sekunden. Antwort `ja` oder `accepted: true` legt den Eintrag an. Beide Bezeichnungen erhalten denselben Text. Der Code ist die kleingeschriebene Form. Eine neue Kategorie gehört zur Gruppe `manual` und verwendet die erste vorhandene Kenntnis als Standard. Fehlt der Anbieter, die Antwort oder die Zeit, wird nichts gespeichert. Ein Eintrag, den Tickets, Katalog oder Zuordnungen noch verwenden, wird nicht gelöscht.

Die Liste, der Verzeichnisabgleich und die Seiten Kenntnisse und Kategorien stehen angemeldeten Helpdesk-Mitarbeitern offen, dazu dem lokalen Admin und jeder Verbindung aus `127.0.0.0/8` oder `::1`. Änderungen senden den CSRF-Header. Aus dem Kanzleinetz gilt die Adressliste `192.168.36.0/24` und `192.168.191.0/24`. Eine leere Liste verweigert in Produktion jeden Zugriff von außen. Jede Verbindung, deren Socket in `127.0.0.0/8` oder `::1` liegt, ist ohne Anmeldung frei, auch in Produktion. `127.0.0.0/24` liegt in diesem Bereich. Eine weitergeleitete Adresse zählt dafür nicht. Steht ein Reverse-Proxy auf demselben Rechner, darf er öffentliche Besucher nicht als Verbindung von `127.0.0.1` an die API durchreichen.

`GET /api/v1/auth/session` sagt, ob die eigene Sitzung fertig ist, ob sie der lokale Admin ist, den Anzeigenamen und ob die Verbindung der interne Admin von localhost ist.

`GET /api/v1/admin/notices` und `PATCH /api/v1/admin/notices/:code` pflegen den Meldungskatalog. `GET /api/v1/admin/configuration` zeigt jeden Wert mit Erklärung und Prüfung. Geheimnisse kommen nur als gesetzt oder fehlend zurück. `POST /api/v1/admin/configuration/value` speichert einen Wert. `POST /api/v1/admin/configuration/value/check` prüft den eingegebenen Wert, ohne ihn zu speichern. `POST /api/v1/admin/configuration/check` prüft erneut und löst die fehlgeschlagenen Meldungen aus. `POST /api/v1/admin/configuration/syslog` speichert Host, Port, APP-NAME und Facility. `POST /api/v1/admin/configuration/syslog/test` übergibt ein UDP-Datagramm an die eingegebene Adresse. Der gespeicherte Wert gilt vor der Umgebungsdatei. Anfangswert ist `192.168.191.215` Port `514`, Name `KMBHelp`, Facility `local0`. Das Format ist RFC 5424. Die Auslieferung steht in `ConfigDefaults.md`.

## 12. Prozessregeln

Die Formularseite `/mitarbeit/vorgaenge` ist entfernt. Die Schnittstellen der Vorgänge bleiben. Aus `127.0.0.0/8` ohne Anmeldung, sonst mit fertiger Mitarbeitersitzung.

- `POST /api/v1/staff/changes` speichert eine Änderung. Liegt der Termin in `change_freeze`, fehlt ohne `exceptionReason` die Speicherung (422). `POST .../approve` verlangt einen Rückfalltext.
- `POST /api/v1/staff/procurement` setzt den Weg aus `procurement_policy`: unter `directBelow` direkt, bis `tokenUntil` mit Einmal-Token, darüber `manual`. Der Token gilt 7 Tage. `POST /api/v1/procurement/decision` zeigt Artikel und Betrag und nimmt nur diese Entscheidung an.
- `POST /api/v1/staff/suppliers` legt einen Lieferanten als `draft` an. Freigabe braucht AVV-Datum und Verschwiegenheitsdatum. Fernwartung ohne diese Freigabe antwortet 422.
- `POST /api/v1/staff/backup-tests/:number/close` verlangt `restored` ja oder nein und legt das Folgeticket auf 90 Tage.
- `POST /api/v1/staff/security-incidents` setzt P1 und `deadline_at` auf 72 Stunden nach `detectedAt`.
- `POST /api/v1/staff/offboarding` verlangt den letzten Arbeitstag und legt die Checkliste an.
- `POST /api/v1/staff/certificates/remind` erzeugt je Zertifikat höchstens ein Ticket für 30 Tage und eines für 7 Tage.
- `POST /api/v1/staff/reviews/run` erzeugt offene Review-Tickets je Portal (180 Tage) und je Aufbewahrungsort (365 Tage) und löscht `access_log`-Zeilen, die älter als `ACCESS_LOG_RETENTION_DAYS` sind. Standard 90.

## 13. Datenbank

PostgreSQL 17. Eine Instanz, benutzt von API und Worker. Schema nur über Migrationen.

## 14. HTTP-API

Alle fachlichen Aktionen, die Web, App, Worker oder MCP auslösen, gehen durch `/api/v1`. Keine zweite Geschäftslogik in der Oberfläche.

Ressourcen mindestens:

- `POST /api/v1/tickets` anonym, begrenzt. Ein anonymer Aufruf nennt keinen Mitarbeiter. Inaktive Mitarbeiter werden abgelehnt.
- `GET /api/v1/staff/assignable` und `GET /api/v1/staff/:id/availability` antworten nur mit fertiger Mitarbeitersitzung, auf dem Server selbst aus `127.0.0.0/8`, oder mit `Authorization: Bearer` einer Gegenstelle mit Bereich `staff`. Solange keine Gegenstellen-Datei da ist, gilt `MCP_SERVICE_TOKEN`. Liegt die Datei, muss die Adresse zusätzlich in der Allowlist dieser Gegenstelle stehen. Eine leere Liste sperrt. Ohne das ist die Antwort 401. Die Liste enthält nur aktive Mitarbeiter. Der Kalender erfindet ohne Microsoft-365-Freigabe keine Termine. Das öffentliche Formular zeigt weder Namen noch Kalender.
- `GET /api/v1/tickets/public` Arbeitsliste mit Nummer, Betreff, den ersten drei Zeichen der Mitarbeiter-E-Mail, Status, Priorität, Alter und Fälligkeit. Kein Beschreibungstext, kein Absender, keine Kommentare. Ein inaktiver Mitarbeiter bleibt an vorhandenen Tickets sichtbar.
- `POST /api/v1/tickets/public/:number` schaltet offen und inaktiv, ändert die Priorität oder schließt dauerhaft
- `POST /api/v1/tickets/public/:number/ask` legt von `GRAPH_MAILBOX` einen Entwurf an den zugeordneten Mitarbeiter: Betreff `Ticket` plus Nummer, der sichtbare Text, der Link `/mitarbeit/ticket/{nummer}` und der Satz „Benutzer fragt wann das gelöst ist“. Ohne Graph antwortet die API 503.
- `GET|PATCH /api/v1/staff/tickets`
- Der Header `X-Kmbhelp-Test-Staff` mit der E-Mail eines Staff-Kontos gilt nur, wenn `ALLOW_TEST_AUTH=1` gesetzt ist und `NODE_ENV` nicht `production` ist. In Produktion darf die Variable nicht gesetzt sein. Ohne diese Freigabe wird der Header ignoriert. Eine fertige Sitzung gilt auch ohne den Header.
- `POST /api/v1/staff/tickets/:id/comments`
- `POST /api/v1/staff/tickets/:id/close`
- Katalog, FAQ, Wissen, Dashboard-Zahlen, Admin-Zuordnung, Beschaffung, Änderungen, Backup-Tests, Sicherheitsvorfälle, Assets
- `GET /api/v1/health`

Staff-Routen: Session-Cookie, `Secure`, `HttpOnly`, `SameSite=Lax`, plus CSRF-Header.

Bearbeitung unter `/mitarbeit/ticket/{nummer}`: `PATCH /api/v1/staff/tickets/{nummer}` ändert ein offenes Ticket. `satisfaction` nimmt die Schnittstelle nicht an. `POST .../done` schließt und legt die Lösungsmail als Entwurf ab. `POST .../working` und `POST .../question` legen den Text an den Melder als Entwurf ab. Ohne Microsoft 365 antworten sie `mail_not_connected`. Antworten an den Melder bleiben Entwürfe. Nur die Übergabe an einen anderen Mitarbeiter verwendet `sendMail`. `POST .../misread` löscht nur dieses Ticket aus einer Mail und speichert den Grund. `GET /api/v1/staff/mailbox` listet ungelesene Mails ohne Ticket. `POST /api/v1/staff/mailbox/{graphId}/accept` macht daraus ein Ticket und speichert den Grund. Die Zufriedenheit setzt nur die KI aus der Antwortmail, und nur wenn Endpunkt, EU-Region, Schlüssel und AVV gesetzt sind.

## 15. MCP

`apps/mcp` spricht nur die versionierte HTTP-API. Der Dienst-Token `MCP_SERVICE_TOKEN` hat mindestens 16 Zeichen. Er ist kein Mitarbeiter, sieht die Kanzlei und wird keinem Ticket zugewiesen. Ein Vorgang über den Token hat keinen Bearbeiter. Der Token liegt nicht im Git. Nach `pnpm peers:convert` steht derselbe Wert in der Gegenstelle `mcp` mit Bereich `staff`. Cursor startet den Server aus dem Repository mit `.cursor/mcp.json`. Das Beispiel ist `.cursor/mcp.json.example`. Die echte Datei bleibt ignoriert. `KMBHELP_API_ORIGIN` zeigt auf die API. MCP spricht die API direkt an, nicht über die öffentliche Website.

Werkzeuge zum Lesen: `health`, `list_categories`, `list_staff_tickets`, `get_ticket`, `dashboard`, `list_processes`. Werkzeuge für die Staff-Aktionen spiegeln die POST-Routen der Vorgänge. Es gibt keine SQL-Konsole, kein `review_mail` und keinen Zugriff auf die Admin-Routen. Die Mailprüfung ist kein Werkzeug.

## 16. Apps

Expo-App für die Funktionen der Punkte 2, 3, 4 und 6 sowie das Dashboard (Punkt 7). Staff-Bereiche verlangen die Server-MFA und zusätzlich eine lokale Geräte-MFA (Biometrie oder Gerätecode), bevor Ticketinhalte gezeichnet werden. Öffentliches Erfassen ist ohne Konto möglich.

## 17. Installation

Linux steht in `docs/installation-linux.md`. Die App und die Stores stehen in `docs/mobile-stores.md`. Zertifikate und die Konten der GmbH werden dort nachgezogen.

## 18. KI

Der Anbieter sitzt hinter `@kmbhelp/ai`. Ein Aufruf an einen Anbieter mit eigenem Schlüssel braucht `SEARCH_AI_ENDPOINT` (https), `SEARCH_AI_REGION` (EU), `SEARCH_AI_API_KEY` und `SEARCH_AI_AVV_REFERENCE`. Fehlt eines, bleibt die Suche beim Verhalten von Phase 2: Volltext und der Satz „Treffer wegen Kategorie/Titel“. `SEARCH_AI_PROVIDER` ist nur der Anzeigename, Auslieferung `grok`. Der Name wählt keine Adresse und schaltet nicht auf Microsoft 365 Copilot um. Gemini und Deepseek verwenden denselben Aufruf mit einem anderen Namen und derselben `SEARCH_AI_ENDPOINT`.

### Microsoft 365 Copilot, geprüft am 28.10.2026

Copilot ist kein zweiter Wert von `SEARCH_AI_PROVIDER`. Die Mailprüfung ruft Copilot nicht auf. Auf `http://127.0.0.1:5173/verwaltung/konfiguration` gibt es dafür keinen Schalter. `SEARCH_AI_ENDPOINT` und `SEARCH_AI_API_KEY` bleiben für Copilot leer. Die Graph-Adresse wird dort nicht eingetragen. Das Client-Geheimnis der App wird dort nicht eingetragen.

Der Anwendungs-Token entsteht von selbst. Die API und der Worker tauschen `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID` und `GRAPH_CLIENT_SECRET` bei Microsoft gegen ein kurzlebiges Token. Dieses Token wird nirgends gespeichert und nirgends eingetippt. Dieselben drei Werte stehen schon in der Konfiguration und in der lokalen Geheimdatei. Am 28.10.2026 trug dieses Token die Anwendungsrechte `Calendars.ReadWrite`, `Calendars.ReadWrite.All`, `ChannelMessage.Read.All`, `Chat.Create`, `Chat.ManageDeletion.All`, `Chat.Read.All`, `Chat.ReadWrite.All`, `CopilotPackages.ReadWrite.All`, `CopilotPolicySettings.ReadWrite`, `ExternalItem.Read.All`, `Mail.Read`, `Mail.ReadWrite`, `Mail.Send`, `OnlineMeetingTranscript.Read.All`, `People.Read.All` und `Sites.Read.All`. `POST https://graph.microsoft.com/beta/copilot/conversations` mit diesem Token antwortete **401**. Ein weiteres Anwendungs-Token ändert das nicht. Die Chat-API nimmt keine Anwendung ohne Benutzer an.

Die funktionierende Anmeldung ist der Benutzer `Helpdesk@kmbcloud.at`. Dafür muss die App-Registrierung unter Authentifizierung, Erweiterte Einstellungen, „Öffentliche Clientflows zulassen“ auf Ja stehen. Die Geräteanmeldung über `https://login.microsoft.com/device` holt dann ein Benutzer-Token. Am 28.10.2026 antwortete derselbe Aufruf damit **201** und legte eine leere Unterhaltung an. Die Anmeldung enthielt die delegierten Rechte `Sites.Read.All`, `Mail.Read`, `People.Read.All`, `OnlineMeetingTranscript.Read.All`, `Chat.Read`, `ChannelMessage.Read.All` und `ExternalItem.Read.All`. Das Refresh-Token dieser Anmeldung liegt nur in `%LOCALAPPDATA%\kmbhelp\secrets.json` unter `GRAPH_DELEGATED_REFRESH_TOKEN`, nicht im Git und nicht auf der Konfigurationsseite. Die Mailprüfung liest diesen Eintrag noch nicht.

Eingetragen sind die Region `Europe` und der AVV-Verweis. Die Lizenzabfrage `licenseDetails` für das Postfach antwortete mit diesem Anwendungs-Token **403**. Der Posteingang antwortete **200**. Beta ist für diesen Stand akzeptiert, der Betrieb ist nicht produktiv. Unter `/v1.0` gibt es den Pfad `copilot/conversations` nicht.

Die Mailprüfung ist ein Prozess im Worker. Sie ruft `POST {MAILCHECK_AI_URL}/api/chat` auf und hat keinen Endpunkt in der API und kein MCP-Werkzeug. An das Modell gehen höchstens 5000 Zeichen der Mail (Kopfzeilen und Text); der Rest wird vorher abgeschnitten. `SEARCH_AI_ENDPOINT` bleibt für die Suche und für die Prüfung neuer Kenntnisse und Kategorien auf der Website. Eine unlesbare Mail-Antwort wird einmal wiederholt und dann gelesen markiert. Keine Verbindung lässt die Mail ungelesen.

Vor dem Modell werden SVNR, IBAN, Kreditkartenmuster und offensichtliche Geburtsdaten maskiert. Die JSON-Entscheidung mit `category`, `priority`, `skill`, `confidence`, `auto_reply_allowed` und `faq_slug` folgt nur nach einem JA und steuert Kategorie, Priorität und die automatische FAQ. Die Entscheidung eines erzeugten Tickets wird als `ticket_event` `model_decision` gespeichert: Modellname, Eingabe-Hash, Ausgabe, ob automatisch geantwortet wurde. Der Tickettext steht nicht im Ereignis.

Jeder externe Schritt schreibt Syslog: Modellprüfung, Klassifikation, Abruf und Gelesen-Markierung bei Graph. Ohne Mailtext und ohne Schlüssel. Seitenaufrufe gehen an `POST /api/v1/activity` mit dem Pfad ohne Query. `GET /api/v1/staff/activity` listet `activity_log` für localhost oder einen angemeldeten Mitarbeiter. Query `from` und `to` sind `yyyy-mm-dd` in `+01:00`, `q` sucht in Akteur, Art, Ziel und Detail, `format` ist `txt`, `csv` oder `pdf`. Ohne Datum sind es die letzten 30 Tage. Im selben Verzeichnis liegen `activity.log` für Seitenaufrufe, `error.log` für Fehler, `mail.log` für Mailvorgänge und jeden Zugriff auf `helpdesk@kmbcloud.at`, und `ki.log` für jede Anfrage an das Modell auf kmblmt1. Der Vorgabewert ist `%LOCALAPPDATA%\kmbhelp\activity.log`, auf dem Server `/var/lib/kmbhelp/activity.log`, nicht im Projektordner. Die Antwort wartet nicht auf das Schreiben. `GET /api/v1/staff/logs?file=activity|error|mail|ki` liest genau diese vier Dateien, denselben Leserkreis, denselben Zeitraum in `+01:00`. Ohne Datum sind es die letzten 7 Tage. `format` ist `csv` oder `pdf`. Die Seite `/verwaltung/protokoll` zeigt jede Datei als eigene Tabelle und setzt Von auf sieben Tage vor heute und Bis auf heute.

Automatisch geschlossen wird nur, wenn die Kategorie in `SEARCH_AI_AUTO_REPLY_CATEGORIES` steht, die Konfidenz mindestens 0,85 ist, das Modell zustimmt, der Text keine der maskierten Daten enthält und `faq_slug` eine veröffentlichte FAQ mit Text ist. Die Antwort ist dieser FAQ-Text plus die Ticketnummer. Sonst bleibt das Ticket beim Menschen. Eine Regel-Priorität wird vom Modell nicht herabgestuft.

`GET /api/v1/search` bleibt begrenzt. Öffentlich geht der Suchtext nicht an ein Modell und nicht ins Protokoll. Für einen angemeldeten Mitarbeiter kann das Modell einen Begründungssatz liefern. Treffer auf Tickets verlinken `/mitarbeit/ticket/{nummer}`. Der gespeicherte Suchsatz hängt am Hash der Anfrage, nicht am Klartext.

## 19. Shop-Schnittstelle

Der Webshop legt für jede Entscheidung, die sein Administrator treffen muss, ein Ticket an und schließt es wieder, sobald die Sache im Shop erledigt ist. Basis ist `/api/v1/partner/shop`. Der Code steht in `apps/api/src/partner-shop.ts`. Die ausführliche Beschreibung mit Einrichtung und Tests steht in `docs/shop-schnittstelle.md`.

Jede Anfrage braucht drei Kopfzeilen. `X-PPC-Zeit` ist die Unix-Zeit in Sekunden. `X-PPC-Nonce` ist eine Zufallsfolge aus 16 bis 128 Zeichen (`A-Z a-z 0-9 _ -`). `X-PPC-Signatur` ist HMAC-SHA-256 in Hex mit dem Anfrage-Schlüssel der Gegenstelle `shop` über fünf Zeilen, getrennt durch `\n`: Methode in Großbuchstaben, Pfad mit Abfrage, Zeit, Nonce und SHA-256 des Körpers in Hex (leerer Körper: SHA-256 der leeren Zeichenfolge). Solange keine Gegenstellen-Datei da ist, ist das `PARTNER_SHOP_SECRET`. Die Zeit darf höchstens 300 Sekunden abweichen. Eine Nonce gilt einmal, sie bleibt 24 Stunden in `partner_nonce`. Zusätzlich muss die Adresse in der Allowlist derselben Gegenstelle stehen, vorher `PARTNER_SHOP_IP_ALLOWLIST`. Leer sperrt die Schnittstelle. Je Adresse gelten 120 Anfragen pro Minute. Ohne Schlüssel mit mindestens 32 Zeichen antwortet jede Anfrage mit 503.

| Aufruf | Zweck |
|---|---|
| `GET /health` | Prüft Erreichbarkeit und Signatur. |
| `POST /tickets` | Legt ein Ticket an. Körper: `shop_ref` (1 bis 64 Zeichen, eindeutig je Shop), `kunde` mit `nummer` und optional `name`, `kategorie` (`admin_entscheidung`, `bestellung`, `kunde`), `prioritaet` (`P1` bis `P4`), `betreff`, `text`, optional `bezug` mit `art`, `id`, `url` und `fristhinweis` als `YYYY-MM-DD`. Unbekannte Felder werden abgelehnt. Antwort 201. Dieselbe `shop_ref` erzeugt kein zweites Ticket, die Antwort ist dann 200 mit `neu: false`. |
| `GET /tickets/{id}` | Stand eines Shop-Tickets. `{id}` ist die Ticket-ID wie `26-0091`. Tickets ohne Shop-Bezug antworten mit 404. |
| `GET /tickets?kunde={nummer}` | Alle Shop-Tickets eines Kunden. |
| `POST /tickets/{id}/kommentare` | Hängt `text` (optional `autor`) an die Bearbeitung an. Ein geschlossenes Ticket antwortet mit 409. |
| `PATCH /tickets/{id}` | `status` ist `erledigt`, `hinfaellig` oder `offen`, optional `kommentar`. `erledigt` und `hinfaellig` merken den Abschluss vor wie der Knopf Fertig, der Kommentar wird Fazit, wenn noch keines da ist. Der Worker schließt das Ticket am nächsten Werktag um 23:00 Uhr mit Archiv. Ein zweiter Aufruf ändert nichts. `offen` nimmt die Vormerkung zurück und öffnet inaktive oder abgelaufene Tickets. Ein geschlossenes Ticket bleibt geschlossen und antwortet mit 409. |
| `DELETE /kunden/{nummer}` | Löscht den Kundenbezug: Melder wird „Shop-Kunde (gelöscht)“, die Kundennummer verschwindet. |

Jede Antwort zu einem Ticket enthält `ticket_id`, `nummer`, `shop_ref`, `status` (`offen`, `in_arbeit`, `inaktiv`, `abgelaufen`, `erledigt`, `geschlossen`), `prioritaet`, `kategorie`, `betreff`, `link` auf `/mitarbeit/ticket/{nummer}`, `erstellt`, `geaendert`, `geschlossen` und `neu`. Der Shop speichert `ticket_id` und `link` an seiner Admin-Aktion und zeigt den Link „IT-Ticket {ticket_id}“.

Shop-Tickets haben die Quelle `api`, den Typ `request` und eine der Kategorien `shop_admin_decision`, `shop_order` oder `shop_customer` in der Gruppe Shop. P1 und P2 bleiben, P3 und P4 werden P3. E-Mail und Telefon des Kunden kommen nicht ins Ticket, der Kontakt läuft über den Shop. Der Melder ist „Shop-Kunde {nummer}“, so geht auch keine Mail aus KMBHelp an den Kunden.

Meldungen an den Shop schickt der Worker in jedem Durchlauf. Er vergleicht den Stand jedes offenen Shop-Tickets mit dem zuletzt gemeldeten und schreibt Änderungen in `partner_outbox`. `ticket.status_geaendert` meldet einen neuen Status, `ticket.frist` einen abgelaufenen, `ticket.geschlossen` den Abschluss, jeweils mit `vorher` und `fazit`. `ticket.antwort` meldet eine Rückfrage eines Mitarbeiters mit Text. Was der Shop selbst geändert hat, kommt nicht zurück. Ziel ist die Webhook-Adresse der Gegenstelle `shop`, vorher `PARTNER_SHOP_WEBHOOK_URL`, Körper `{ id, event, zeit, daten }`, signiert wie oben mit dem eigenen Webhook-Schlüssel, vorher `PARTNER_SHOP_WEBHOOK_SECRET`, über den Pfad der Zieladresse. Antwortet der Shop nicht mit 2xx, versucht es der Worker nach 1, 2, 4 Minuten und so weiter, höchstens alle 6 Stunden, und schreibt den Fehler in `error.log`. Die `id` bleibt bei Wiederholungen gleich, damit der Shop doppelte Meldungen erkennt. Ohne Adresse oder Schlüssel sendet der Worker nichts und sammelt auch nichts.

Anhänge nimmt die Schnittstelle noch nicht an.

## 20. Gegenstellen

Die Datei hat die Form `{ "peers": [ … ] }`. Ein Eintrag nennt `id`, `auth` (`bearer` oder `hmac`), `secret`, `ipAllowlist` und `scopes`. Der Shop trägt zusätzlich `webhookSecret` und `webhookUrl`. `pnpm peers:convert` legt die Datei an, wenn sie fehlt: `mcp` aus `MCP_SERVICE_TOKEN`, `shop` aus den bisherigen Shop-Werten. Eine vorhandene Datei bleibt unverändert. Danach gilt die Datei, nicht mehr der einzelne Umgebungswert. Die alten Werte dürfen stehen bleiben, damit ein Entfernen der Datei den bisherigen Weg wiederherstellt. Die Datei gehört nicht ins Git.

