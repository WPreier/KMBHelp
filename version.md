# Version

Aktueller Stand: **V 0.4.43**

| | |
|---|---|
| Datum | 25.12.2026 |
| Commit | dieser Stand, Branch `main` |
| Branch | `main` |
| Datei auf dem Server | `/opt/kmbhelp/version.md` |

## Zählung

Die Fassung wird `V 0.1.1` geschrieben. Die drei Stellen sind Major, Minor und Patch.

| Stelle | Name | Wann sie steigt |
|---|---|---|
| 0 | Major | Erst wenn der Kunde tatsächlich mit KMBHelp arbeitet. |
| 4 | Minor | Nur wenn Wolfgang das ausdrücklich sagt. Am 07.11.2026 Minor 2, am 26.11.2026 Minor 3, am 08.12.2026 Minor 4. |
| 41 | Patch | Bei jedem Update, das auf den Server `kmbhelp` kommt. Der Patchstand läuft weiter und beginnt nicht wieder bei 0. |

Ein Update ist ein Commit, der auf `kmbhelp` eingespielt wird. Im selben Commit steht der neue Abschnitt in dieser Datei. Die nächste Änderung wird **V 0.4.44**. Die Minor-Stelle bleibt 4, bis Wolfgang eine weitere Minor freigibt. Die Major-Stelle bleibt 0, bis der Kunde damit arbeitet. Die erste Major danach heißt **V 1.0.0**.

Gezählt wird nur diese Datei. Die `version` in `package.json` bleibt `0.0.0` und ist keine Kundenfassung.

## Änderungen

### V 0.4.43 — 25.12.2026

Die Oberfläche spricht die lebenden EU-Sprachen mit mehr als einer Million Muttersprachlern, ohne Griechisch und Bulgarisch. Die Kopfzeile hat eine Auswahlliste. Ohne Wahl gilt die Clientsprache, sonst Englisch. Deutsche Dokumente bleiben, englische Fassungen liegen daneben. Die API liefert dieselben Fehlertexte in diesen Sprachen, mit Englisch als Rückfall. Die Schritte stehen in `docs/i18n.md`.

### V 0.4.42 — 25.12.2026

`kmbhelp-web` und die API lesen den PROXY-Vorspann und danach die HTTP-Anfrage, auch wenn beide im ersten Paket zusammen länger als 512 Byte sind. Ein Browser mit den üblichen Kopfzeilen bekam sonst von SeDat 502, während ein kurzes `curl` 200 lieferte.

### V 0.4.41 — 24.12.2026

`kmbhelp-web` hört auf `127.0.0.1:8005`. Port 8004 bleibt bei Seda. Der Server heißt `kmbhelp.kmbcloud.at`, die Anwendung `helpdesk.kmbcloud.at`.

### V 0.4.40 — 24.12.2026

`kmbhelp-web` liest den PROXY-Vorspann v1 und v2 von SeDat und liefert danach die gebaute Seite. Ohne diese Auswertung antwortet Node auf den Vorspann mit 400. Auf `kmbhelp` belegt Seda `127.0.0.1:8004` und `127.0.0.1:8005`. `kmbhelp-web` braucht einen freien Loopback-Port; SeDat `/` zeigt auf denselben Port.

### V 0.4.39 — 24.12.2026

`kmbhelp-web` hört auf `127.0.0.1:8005`. Port 8004 bleibt bei Seda. SeDat `/` für `helpdesk.kmbcloud.at` zeigt auf `kmbhelp-web`.

### V 0.4.38 — 24.12.2026

`kmbhelp-web` liefert die gebaute Seite auf `127.0.0.1:8004` und gibt für `/anmelden`, `/ticket/…` und die übrigen React-Pfade `index.html` zurück. Neue TOTP-Geheimnisse nutzen SHA-256; die Prüfung akzeptiert weiter SHA-1. Das Notfallblatt steht in `docs/notfallblatt.md`. Die Texte zu öffentlicher Liste und localhost ohne Anmeldung in Produktion sind nachgezogen. Der öffentliche Name ist `helpdesk.kmbcloud.at`. Seal-Mandant und API-TLS bleiben offen, bis die Zugänge da sind.

### V 0.4.37 — 23.12.2026

Die Ticketliste und die Liste der abgeschlossenen Tickets gibt es nur nach einer echten Anmeldung. Der lokale Socket zählt dafür nicht. Ohne Sitzung antworten `GET /api/v1/tickets/public` und `GET /api/v1/tickets/closed` mit 401. Ein Ticket anlegen bleibt ohne Anmeldung möglich. Produktion nimmt nur Besucher aus `192.168.36.0/24` und `192.168.191.0/24` an. Andere Adressen erhalten 403. In Produktion öffnet Loopback die Verwaltung nicht ohne Anmeldung. Die Besucheradresse bleibt PROXY, sonst der vertraute Proxy-Kopf. SeDat und Seda auf dem Server werden von diesem Stand nicht umgeschrieben.

### V 0.4.36 — 20.12.2026

MCP und Shop werden Gegenstellen in einer Datei. Produktion `/etc/kmbhelp/peers.json`, Arbeitsplatz `%LOCALAPPDATA%\kmbhelp\peers.json`. Jede Gegenstelle hat einen eigenen Schlüssel, eine Allowlist und einen Bereich. `pnpm peers:convert` übernimmt `MCP_SERVICE_TOKEN` und die Shop-Werte, überschreibt eine vorhandene Datei nicht und gibt keine Geheimnisse aus. Solange die Datei fehlt, gelten die bisherigen Einzelwerte. Die API kann TLS und ein Client-Zertifikat laden. Ohne Zertifikatsdateien bleibt der interne Weg HTTP. Die interne CA verlangt ein Client-Zertifikat; dieses Zertifikat liegt hier nicht vor. SeDat und Seda auf dem Server werden von diesem Stand nicht umgeschrieben.

### V 0.4.35 — 20.12.2026

Vorlagen für die Auslieferung von `helpdesk.kmbcloud.at` über SeDat und Seda, beschrieben in `docs/auslieferung-seda.md`. Die API liest PROXY v1 und v2 vom eigenen Proxy und nimmt die Besucheradresse daraus. Sprache und Darstellung starten aus `/theme-boot.js`, damit die SeDat-Richtlinie `script-src 'self'` greift. Das Live-Zertifikat enthielt damals noch nicht `helpdesk.kmbcloud.at`. Die API braucht kein eigenes Zertifikat. Die öffentliche Umschaltung wartet auf den SAN und auf einen SPA-Fallback in Seda. nginx und Apache bleiben die Vorlagen für eine eigene Installation. Die Pläne `docs/stack-bruch.md` und `docs/bibliothek-update.md` sind mitgesichert.

### V 0.4.34 — 20.12.2026

Bibliotheken auf den aktuellen Stand derselben Major-Linie. Produktion: Fastify 5.12.10, Argon2 0.45.3, `@simplewebauthn/*` 14.2.x, ldapts 9.3.6, pg 8.23.1, React 19.3.1 (Web), React Router 7.18.8. Entwicklung: Vite 8.4.4, Vitest 5.1.2, ESLint 10.17.0, jsdom 31.3.0, Playwright 1.66.1. Expo bleibt SDK 54 mit den neuesten 54-Patches. Bewusst gehalten: Zod 3.25.76 (Zod 4 wäre eine Schema-Migration), TypeScript 5.9.3 (Expo 54 und typescript-eslint), `@types/node` 22 (Laufzeit Node 22), Expo 55–58. `pnpm.overrides` setzt `cross-spawn` auf ≥ 7.1.2. ESLint 10 prüft nutzlose Zuweisungen; betroffene Stellen sind angepasst. Die API-Tests laufen nacheinander, weil sie dieselbe Datenbank teilen.

### V 0.4.33 — 17.12.2026

CRA für KMBHelp als Produkt mit digitalen Elementen: `docs/cra/`, `SECURITY.md`, `@kmbhelp/ppcseal`, `pnpm cra:evidence` (Ablage `/var/lib/kmbhelp/cra/`). Versiegelung über ppc-sealservice mit Platzhaltern `PPCSEAL_*`.

### V 0.4.32 — 09.12.2026

Sicherheitsreport und Krypto-Migration: `docs/sicherheitsreport.md`, `pnpm security:report`. WebAuthn bevorzugt Ed25519, dann ES256, dann RS256. nginx/Apache-Vorlagen nur TLS 1.2/1.3. `drizzle-orm` auf ^0.45.4.

### V 0.4.31 — 09.12.2026

Shop-Schnittstelle `/api/v1/partner/shop` (Abschnitt 19 in `docs/schnittstellen.md`): Tickets aus dem Shop mit Signatur und Idempotenz, automatischer Abschluss per `PATCH` als erledigt, Meldungen an den Shop über den Worker. Neue Tabellen `partner_ticket_ref`, `partner_nonce`, `partner_outbox` (Migration 0019), Kategorien der Gruppe Shop, Konfiguration `PARTNER_SHOP_*`. Ausführlich in `docs/shop-schnittstelle.md`. Co-Autor der Schnittstelle: Claude (Anthropic). Der Mail-Worker hat keine Mittagspause, der Test folgt jetzt `WORKER_SCHEDULE`. Fünf Lint-Fehler (ungenutzter Code) entfernt.

### V 0.4.30 — 08.12.2026

Hersteller und Autoren: Ing. Wolfgang Preier (Penguin Power Communication, Sportplatzgasse 3, 7441 Pilgersdorf, https://ppc.at, preier@ppc.at, +43 664 8585826) und Co-Autor Auto (Cursor Composer). Steht in `NOTICE`, `docs/hersteller.md`, `docs/lizenz.md`, README und den `package.json`.

### V 0.4.29 — 08.12.2026

Minor 4: KMBHelp steht unter der Apache License 2.0. `LICENSE`, `NOTICE`, `docs/lizenz.md`, `license` in den `package.json` und SPDX-Köpfe in den Quelldateien.

### V 0.3.28 — 26.11.2026

Minor 3: Vorregeln `MAILCHECK_REGELN` verschieben Mails vor der KI in Unterordner. Neuer MAILCHECK-Prompt. SUPPORT und ANTWORT gehen nach Tickets, alles andere nach Junk-E-Mail. ANTWORT hängt an die TICKET-ID; fehlt sie oder ist das Ticket geschlossen, wird ein neues Ticket angelegt. Jede Mailverschiebung steht in `mail.log`.

### V 0.2.27 — 20.11.2026

Auf der Ticketseite bleibt die ursprüngliche Meldung unveränderbar; die Bearbeitung und Mail-Antworten liegen in `working_markdown`. Bestätigungsboxen stehen am Auslöser, mit dem Text oben und Ja/Nein nebeneinander.

### V 0.2.26 — 16.11.2026

`mail.log`: Graph-/Message-ID entfernt. Nach der Antwortzeit steht `http=200` bzw. `http=fehler` oder der Statuscode; bei Einzelmails Absender, Datum/Zeit und Betreff.

### V 0.2.25 — 15.11.2026

Anleitung `docs/ollama-debian.md`: Debian-Host mit Ollama, Modelle `gemma4:12b` und `qwen3.8:27b`, LAN-Bindung und Anbindung über `MAILCHECK_AI_URL` / `MAILCHECK_AI_MODEL` in der KMBHelp-Konfiguration.

### V 0.2.24 — 15.11.2026

KI-Mailtest holt die lokalen Modelle von Ollama unter `MAILCHECK_AI_URL` (`/api/tags`). Der Abfragetext bleibt `MAILCHECK_AI_PROMPT`; `MAIL_AI_PROMPT` ist nur der alte JA/NEIN-Auftrag für Suche. Doppelter Konfigurationseintrag in `ConfigDefaults.md` entfernt. Beliebige installierte Ollama-Namen sind speicherbar.

### V 0.2.23 — 15.11.2026

KI-Mailtest: Checkbox rechts neben dem Text, lokales Modell und OpenRouter-Dropdown (textoptimiert, Kosten pro Million Input-Tokens, Cache einmal täglich). Abfragetext als `MAILCHECK_AI_PROMPT` speicherbar, neuer SUPPORT/ANTWORT/SPAM-Standardtext. OpenRouter HTTP 429 wird als Rate-Limit gemeldet statt als „Ollama nicht erreichbar“.

### V 0.2.22 — 14.11.2026

Helpdesk-Mailbox: Absender schmaler, Datum `dd.MM HH:mm`, Textspalte breiter mit bis zu 800 Zeichen Vorschau. OpenRouter als Alternative zu Ollama über `OPENROUTER_API_KEY` und `OPENROUTER_MODEL`. Ungelesene Mails holt der Worker einzeln nach, damit Graph den Text nicht in der Listenantwort kürzt; an die KI gehen weiterhin höchstens 5000 Zeichen.

### V 0.2.21 — 13.11.2026

`WORKER_SCHEDULE` Auslieferung ohne Mittagspause: 00:00–08:00 alle 30 Minuten, 08:00–17:00 alle 10 Minuten, 17:00–24:00 alle 30 Minuten. Der Antwortentwurf an den Melder trägt den Betreff KMBHelp Ticket mit Code und Kurzbetreff, den festgelegten Text und die Originalmail als `original.eml`. Dieselbe Datei liegt am Ticket und ist herunterladbar. KI-Mailtest aus der Mailbox öffnet in derselben Seite.

### V 0.2.20 — 13.11.2026

Die KI-Schnittstelle führt höchstens einen Job gleichzeitig aus; API und Worker warten in einer gemeinsamen Warteschlange. `MAILCHECK_AI_ACTIVE` schaltet den automatischen Mailcheck ein und aus; die Checkbox auf KI-Mailtest speichert den Wert sofort. Freigegebene Modelle sind `gemma4:12b` (Auslieferung), `gemma4:26b` und `qwen3.8:27b`. Ungelesene Mails eines Zyklus werden nacheinander geprüft. nginx/Apache brauchen unter `/api/` Timeouts von mindestens 360 Sekunden für den KI-Mailtest.
### V 0.2.19 — 13.11.2026

Helpdesk-Mailbox zeigt ausführliche Graph-Fehler, Wartecursor und Neu einlesen. Die Mailprüfung antwortet nur noch mit SUPPORT, ANTWORT oder SPAM; Wichtigkeit ist P1 sehr wichtig, P2 wichtig, P3 bei Gelegenheit, P4 nicht eingeordnet. An die KI gehen höchstens 5000 Zeichen der Mail. KI-Mailtest hat Modellauswahl mit Prüfung am Ollama-Server und speichert `MAILCHECK_AI_MODEL`. Mögliche Modelle: `qwen2.5:7b`, `gemma3:4b`, `gemma4:12b`, `gemma4:26b`, `qwen3.8:27b`. Outlook-Drag-and-Drop übernimmt den Mailtext. Prioritätsbezeichnung P2 heißt wichtig. Dokumentation und Betriebsskizze sind angepasst.
### V 0.2.18 — 13.11.2026

Die Oberfläche folgt fest der Designsprache Leitstand. Die Seitenleiste zeigt das Helpdesk-Zeichen, die aktive Seite und den Hover. Ticket erfassen ist die Startseite und steht zuerst im Menü. Die offenen Tickets haben feste Spalten ohne Alter, die Checkbox heißt offen. Datum ist `dd.MM.yyyy`. IBM Plex Sans liegt lokal unter `apps/web/public/fonts/`. Der große Titel und der Untertitel unter der Kopfzeile entfallen.

### V 0.2.17 — 11.11.2026

`mail_lesson` darf den Ausgang `ignored` speichern. Mails, die kein Ticket werden, werden dadurch nicht bei jedem Durchlauf erneut geprüft und schreiben keinen Fehler mehr. `mail.log` nennt Absender, Empfänger, Betreff und das Ergebnis auf Deutsch, ohne Message-ID. `activity.log` nennt die Seite auf Deutsch und lässt die Adresse am Zeilenende weg.

### V 0.2.16 — 10.11.2026

Der Knopf M steht links zwischen Mitarbeiter und der Auswahlliste. Nur ein Administrator ändert diese Liste, und erst nach der Rückfrage. Die Mail an den neuen Mitarbeiter wird verschickt und nennt Ticketnummer, Kategorie, Betreff, Beschreibung, Melder, Daten, Priorität und den Link. Die Priorität ist eine Auswahlliste für Administratoren und angemeldete Mitarbeiter, mit einer Rückfrage und sofortigem Speichern. Der Verlauf steht unter der Dateiliste. Die Formatleiste zeigt Strichsymbole.

### V 0.2.15 — 10.11.2026

Der Worker auf dem Entwicklungsrechner liest die Helpdesk-Mailbox und lässt die Mails liegen. Auf kmbhelp wird eine als Ticket erkannte Mail nach der Verarbeitung in den Unterordner Tickets verschoben. Andere Mails bleiben ungelesen. Auf der Ticketseite heißt das Feld Beschreibung, zeigt drei Zeilen, und darunter steht die Historie aus Datum, Bearbeiter und Text. PDF und CSV enthalten das komplette Ticket. Die Historie liegt in `ticket_history` und ist nur anhängbar.

### V 0.2.14 — 08.11.2026

In der Helpdesk-Mailbox steht bei einer ungelesenen Nachricht G auf dunklem Grund und bei einer gelesenen U auf hellem Grund. Der Knopf setzt den Zustand weiter um. Auf KI-Mailtest wird der Mauszeiger während der Prüfung zum Wartecursor und danach wieder normal.

### V 0.2.13 — 08.11.2026

Die Helpdesk-Mailbox zeigt den ganzen Posteingang, gelesen und ungelesen. Ungelesene Zeilen sind fett. Mehr als 500 Nachrichten zeigen die neuesten 500. Der unmaskierte Mailtext steht nur noch in der einzelnen Prüfung, nicht in der Liste. `docs/nachtwache.md` beschreibt, was die App verriegelt und wo noch nachgebessert werden soll. `docs/handlauf.md` beschreibt, wo die Arbeit flüssiger werden kann, einschließlich Teams, Slack, Wiki, Obsidian und einer Suche im Web. Beides ist noch nicht als Funktion eingebaut. Der Worker liest weiterhin nur ungelesene Nachrichten.

### V 0.2.12 — 07.11.2026

Phase 11 ist abgeschlossen. Phase 12 härtet die App und prüft sie im Betrieb. Die Dienste stehen auf der Seite Tests. KI-Mailtest prüft eine E-Mail mit derselben Ollama-Schnittstelle wie der Worker und nennt die Dauer in Sekunden. Die Helpdesk-Mailbox zeigt ungelesene Nachrichten mit den Feldern der KI-Prüfung. T öffnet den Mailtest, U/G setzt gelesen oder ungelesen. Beides ist nur für Administratoren.

### V 0.1.11 — 07.11.2026

`.env.example` und `infra/kmbhelp.env.example` nennen jeden aktuellen Konfigurationsschlüssel. Geheimnisse bleiben leer. Die Arbeitsplatzvorlage benutzt `127.0.0.1` und `http://127.0.0.1:5173`. Die Servervorlage benutzt die interne Adresse und `https://helpdesk.kmbcloud.at`. Die echten Dateien `.env` und `/etc/kmbhelp/kmbhelp.env` werden nicht ersetzt.

### V 0.1.10 — 07.11.2026

Die Dienste stehen am Anfang der Konfiguration. Der Knopf T prüft den jeweiligen Dienst sofort. Die Blöcke Syslog-Server und Lokaler SMTP sind dort entfernt. Nach der Anmeldung nennt die Seite Rolle und E-Mail, darunter steht Abmelden. Der QR-Code und der lesbare Code gehören zum angemeldeten Konto. Das Passkey-Feld nutzt die E-Mail darüber. Teste Passkey jetzt prüft die Zahl. Anmeldung, Prüfung und Abmeldung gehen ins Protokoll und per Syslog. `LOG_ROTATE_DAYS` benennt die Protokolldateien alle 30 Tage um.

### V 0.1.9 — 07.11.2026

Die Anmeldeseite nennt den langen Hinweis zu Domänen und Ticketrechten nicht mehr. Der Passkey-Satz sagt Windows Konto. Der QR-Code steht unter dem Knopf Mit Passkey anmelden.

### V 0.1.8 — 07.11.2026

Jedes Konto aus `EMAIL_AUTH_DOMAINS` meldet sich mit dem Active-Directory-Passwort an. Die Gruppe helpdesk oder HelpdeskAdmins ist Administrator und sieht alle Tickets. Andere Konten sind Benutzer, sehen nur eigene Tickets und können sie nicht schließen. Mails an den Mitarbeiter nennen „Ausgelöst durch“ und den Namen. Das Cookie gilt 30 Tage und wird erneuert, wenn es älter als einen Tag ist. Abmelden löscht Cookie und Sitzung. Ohne Anmeldung bleibt nur die Anmeldeseite. Ein QR-Code öffnet die Passkey-Anmeldung, nachdem das Konto einmal angemeldet war.

### V 0.1.7 — 07.11.2026

Auf der Ticketseite steht die Checkbox ohne Beschriftung und in normaler Größe links neben PDF erstellen. Ist sie gesetzt, lautet der Hinweis „Setze Ticket inaktiv“, sonst „Aktiviere Ticket“. Der Link Index ist von dieser Seite entfernt.

### V 0.1.6 — 07.11.2026

Das Menü heißt Dashboard, Ticket erfassen, Meine offenen Tickets, Alle offenen Tickets, Abgeschlossene Tickets. Meine offenen Tickets zeigt nur die offenen Tickets des angemeldeten Helpdesk-Kontos. Ticket abschließen speichert zuerst und fragt, ob das Ticket geschlossen werden soll. Die Checkbox Ticket offen setzt aktiv oder inaktiv sofort in der Datenbank.

### V 0.1.5 — 06.11.2026

Die Mitarbeiterauswahl liest die aktiven Helpdesk-Konten aus der Datenbank und nicht aus dem Active Directory. Auf der Ticketseite speichert eine Änderung nur diese Adresse und schickt dem neuen Mitarbeiter die Übertragungsmail. Der Knopf M sendet dieselbe Rückfrage wie die Liste. PDF erstellen lädt dasselbe PDF wie der Abschluss herunter, ohne das Ticket zu schließen. Verwerfen lädt den Text neu. Die Wiki-Knöpfe erklären sich beim Darüberfahren. Der Link Index öffnet die Archivseite.

### V 0.1.4 — 06.11.2026

Jedes Ticket speichert die E-Mail-Adresse des Mitarbeiters. Sie steht in den offenen und abgeschlossenen Listen, beim Erfassen und beim Ändern. Fehlt eine Zuordnung, steht `helpdesk@kmbcloud.at`.

### V 0.1.3 — 06.11.2026

Anhänge werden vor dem Hochladen auf Typ und Größe geprüft und danach auf den Inhalt. Die Grenzen stehen in `TICKET_FILE_TYPES` und `TICKET_FILE_MAX_BYTES`. Die Konfiguration ist alphabetisch sortiert. `OLLAMA_` heißt `MAILCHECK_KI_`, `SMTP_` heißt `MAIL_SMTP_`, `NOTICE_` heißt `MAIL_NOTICE_DIGEST`, `AI_MAIL_` heißt `MAIL_AI_` und die übrigen `AI_` heißen `SEARCH_AI_`. Ein alter Name gilt weiter, solange der neue Name leer ist. Offene Tickets ist der erste Menüpunkt. Das KI-Protokoll zeigt Auftrag und Antwort getrennt und die Antwortzeit in Sekunden.

### V 0.1.2 — 06.11.2026

Die sichtbare Ticketnummer ist die zweistellige Jahreszahl, ein Bindestrich und vier Stellen, zum Beispiel `26-0091`. Fertig merkt den Abschluss vor. An Werktagen um 23:00 Uhr schreibt der Worker das Archiv nach `/var/lib/kmbhelp/archiv/{code}/`, inklusive `index.html`. Die Ticketseite zeigt den Text formatiert, speichert ihn, und nennt Änderungszeit und letzten Bearbeiter. Die Liste Abgeschlossene Tickets zeigt Fazit und Summary. Die Suche hat die Bereiche Fazit, Summary und Ticket.

### V 0.1.1 — 06.11.2026

Erste geführte Fassung. Der Server läuft auf Commit `e2cad45`.

Am 06.11.2026 schreibt jeder Graph-Zugriff auf `helpdesk@kmbcloud.at` eine Zeile nach `mail.log`: Posteingang, Gelesen, Entwurf, Versand und die Kalenderabfrage, mit Postfach, Dauer und Ergebnis. Betreff und Empfänger stehen bei Entwurf und Versand dabei. Jede Anfrage an das Modell schreibt nach `ki.log`: Host, Modell, Dauer, HTTP-Status, Antwort und den maskierten Auftrag. Die Protokollseite zeigt die vier Dateien Aktivität, Fehler, Mail und KI, jede mit CSV und PDF.

Darin enthalten ist die bisherige Arbeit seit dem 26.10.2026:

| Datum | Commit | Was dazukam |
|---|---|---|
| 26.10.2026 | `fbb170c` | Ticket-Schema, Katalog und Prioritätsregel |
| 26.10.2026 | `783c0a5` | Öffentliche Ticketseiten und die Arbeitsliste |
| 26.10.2026 | `0e005fb` | Öffentliche Seite an die Firmenliste angepasst |
| 26.10.2026 | `1e3956b` | Sprache, Darstellung und Zurücksetzen in der Kopfzeile |
| 26.10.2026 | `4ca2d99` | Mitarbeiter-Anmeldung, Startprüfung und Hinweise |
| 27.10.2026 | `418879c` | Syslog in Ortszeit, inaktive Mitarbeiter bekommen keine neuen Tickets |
| 27.10.2026 | `38291b0` | Geplanter Mailabruf und Kalendertermin |
| 27.10.2026 | `7baeda2` | Regeln für Freeze, Beschaffung und Prüfungen |
| 27.10.2026 | `4205f6c` | Prüfung der Support-Mail und Zugriffsprotokoll |
| 27.10.2026 | `15d74c1` | Dashboard zeigt jedes Ticket einmal |
| 28.10.2026 | `6cff376` | MCP-Dienst, Testreste entfernt |
| 28.10.2026 | `21929c8` | Bearbeitung durch Mitarbeiter, Ausgang bleibt Entwurf |
| 28.10.2026 | `d2fafe3` | Linux-Installation und Betriebsskizze |
| 28.10.2026 | `44b6d9a` | Linux-Anleitung abgenommen |
| 28.10.2026 | `a8d03c2` | Expo-App mit Gerätesperre vor dem Mitarbeiterdetail |
| 28.10.2026 | `8396afc` | App wird aus dem App-Ordner geladen |
| 28.10.2026 | `7db4a99` | App-Formular entspricht der Website |
| 28.10.2026 | `9aece10` | Büro bearbeitet Kenntnisse und Kategorien |
| 29.10.2026 | `3553512` | Mailprüfung über den lokalen Ollama-Server, Modell `qwen2.5:7b` |
| 03.11.2026 | `ee26129` | Tagesmail der offenen Warnungen, Postfix in der Gesundheitsprüfung |
| 03.11.2026 | `28e79fa` | Migration liest die Server-Umgebung |
| 03.11.2026 | `a6eaec3` | Grund einer fehlgeschlagenen Anmeldung, API-Fehler im Protokoll |
| 03.11.2026 | `936740e` | QR-Code für den Einmalcode, lokaler Admin im Büro ohne Einmalcode |
| 03.11.2026 | `4631a93` | Neuer Domänencode sofort, lokaler Admin in der Verwaltung |
| 03.11.2026 | `dedc119` | `install:helpdesk` ersetzt den vorhandenen lokalen Admin |
| 03.11.2026 | `da0a5a1` | `activity.log`, `error.log` und `mail.log`, die Antwort wartet nicht |
| 03.11.2026 | `5f7d4f3` | Dienststatus im Dashboard, Protokolltabellen, Katalogübertragung |
| 03.11.2026 | `e8f4354` | Katalogimport nimmt den Dateipfad nach `--` an |
| 04.11.2026 | `3ed5890` | Mitarbeiterliste nur noch mit Anmeldung, localhost oder Diensttoken |
| 06.11.2026 | `e2cad45` | Postfachzugriff in `mail.log`, Modellanfrage ausführlich in `ki.log` |