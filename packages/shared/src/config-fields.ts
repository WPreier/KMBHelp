// Copyright 2026 KMB Steuerberatung & Partner GmbH
// SPDX-License-Identifier: Apache-2.0

import { defaultMailcheckPrompt } from './mailcheck-prompt.js';
import { defaultMailcheckRulesText } from './mailcheck-rules.js';
import { defaultAiProvider, defaultInternalMailDomains, defaultMailPrompt } from './mail-prompt.js';
import { defaultTicketFileBytes, defaultTicketFileTypes } from './ticket-file.js';

export type ConfigField = {
  key: string;
  secret: boolean;
  textDe: string;
  textEn: string;
};

export const defaultCalendarMinutes = '30';
export const defaultCalendarDelayP1 = '0';
export const defaultCalendarDelayP2 = '60';
export const defaultCalendarDelayP3 = '240';
export const defaultFallbackCategory = 'printer';

export const defaultWorkerSchedule = '00:00-08:00=30,08:00-17:00=10,17:00-24:00=30';

const shownWhenEmpty: Record<string, string> = {
  CALENDAR_DEFAULT_MINUTES: defaultCalendarMinutes,
  CALENDAR_DELAY_P1: defaultCalendarDelayP1,
  CALENDAR_DELAY_P2: defaultCalendarDelayP2,
  CALENDAR_DELAY_P3: defaultCalendarDelayP3,
  FALLBACK_CATEGORY: defaultFallbackCategory,
  WORKER_SCHEDULE: defaultWorkerSchedule,
  ACCESS_LOG_RETENTION_DAYS: '90',
  LOG_ROTATE_DAYS: '30',
  SEARCH_AI_PROVIDER: defaultAiProvider,
  INTERNAL_MAIL_DOMAINS: defaultInternalMailDomains,
  MAIL_AI_PROMPT: defaultMailPrompt,
  MAILCHECK_AI_URL: 'http://192.168.191.131:11434',
  MAILCHECK_AI_MODEL: 'gemma4:12b',
  MAILCHECK_AI_ACTIVE: 'on',
  MAILCHECK_AI_PROMPT: defaultMailcheckPrompt,
  MAILCHECK_REGELN: defaultMailcheckRulesText,
  MAIL_ERROR_TO: 'helpdesk@ppc.at',
  MAIL_SMTP_SERVER: '127.0.0.1',
  MAIL_SMTP_PORT: '25',
  MAIL_SMTP_LOGIN: 'none',
  MAIL_SMTP_TO: 'helpdesk@ppc.at',
  MAIL_NOTICE_DIGEST_HOUR: '7',
  PPCSEAL_URL: 'https://seals.ppc.at',
  TICKET_FILE_TYPES: defaultTicketFileTypes,
  TICKET_FILE_MAX_BYTES: String(defaultTicketFileBytes),
};

export const configFields: readonly ConfigField[] = [
  {
    key: 'DATABASE_URL',
    secret: true,
    textDe:
      'Die Adresse der PostgreSQL-Datenbank. Tickets, Sitzungen und die gespeicherten Zuordnungen liegen dort. Ohne sie kann der Helpdesk nichts behalten.',
    textEn:
      'The PostgreSQL address. Tickets, sessions and the stored assignments live there. Without it the helpdesk cannot keep anything.',
  },
  {
    key: 'API_HOST',
    secret: false,
    textDe:
      'Die Netzadresse, an der die API zuhört. 127.0.0.1 heißt: nur dieser Rechner erreicht sie direkt. Ein neuer Wert gilt nach dem Neustart der API.',
    textEn:
      'The address where the API listens. 127.0.0.1 means only this computer reaches it directly. A new value applies after the API restarts.',
  },
  {
    key: 'API_PORT',
    secret: false,
    textDe:
      'Der TCP-Port der API. Die Webseite spricht darüber mit dem Server, Standard ist 3000. Ein neuer Wert gilt nach dem Neustart der API.',
    textEn:
      'The API TCP port. The website talks to the server through it. 3000 is the usual port. A new value applies after the API restarts.',
  },
  {
    key: 'SESSION_SECRET',
    secret: true,
    textDe:
      'Der Schlüssel, mit dem Sitzungen und Einmalcodes versiegelt werden. In Produktion muss er mindestens 16 Zeichen haben, sonst startet die API nicht.',
    textEn:
      'The key that seals sessions and one-time codes. In production it must be at least 16 characters, or the API refuses to start.',
  },
  {
    key: 'ALLOW_TEST_AUTH',
    secret: false,
    textDe:
      'Erlaubt den Test-Kopf für Staff-Aufrufe. Nur außerhalb der Produktion und nur mit dem Wert 1. In Produktion darf das Feld leer bleiben.',
    textEn:
      'Allows the staff test header. Only outside production, and only when the value is 1. In production the field stays empty.',
  },
  {
    key: 'EMAIL_AUTH_DOMAINS',
    secret: false,
    textDe:
      'Kommagetrennte Mail-Domänen, deren Konten sich anmelden dürfen. Auslieferung kmbcloud.at,kmb-steuerberatung.at,krottendorfer.com,ght.at. Das Passwort oder der Passkey wird immer am Active Directory geprüft. Mitglieder der Gruppe helpdesk oder HelpdeskAdmins sind Administratoren.',
    textEn:
      'Comma-separated mail domains whose accounts may sign in. The delivered value is kmbcloud.at,kmb-steuerberatung.at,krottendorfer.com,ght.at. The password or the passkey is always checked against Active Directory. Members of the helpdesk or HelpdeskAdmins group are administrators.',
  },
  {
    key: 'ADMIN_IP_ALLOWLIST',
    secret: false,
    textDe:
      'Die Netze, aus denen Produktion und die Verwaltung erreichbar sind. Kommagetrennt. Auslieferung 192.168.36.0/24,192.168.191.0/24. In Produktion ist Loopback nicht ohne Anmeldung frei. Eine weitergeleitete Adresse zählt nur, wenn der Socket die API oder Loopback ist.',
    textEn:
      'The networks that may reach production and administration. Comma-separated. Delivered value 192.168.36.0/24,192.168.191.0/24. In production, loopback is not open without sign-in. A forwarded address counts only when the socket is the API or loopback.',
  },
  {
    key: 'LDAPS_URL',
    secret: false,
    textDe:
      'Der Domänencontroller für die erste Passwortprüfung. Für diese Kanzlei ist das ldaps://MADC1.kmbcloud.at:636.',
    textEn:
      'The domain controller for the first password check. For this firm that is ldaps://MADC1.kmbcloud.at:636.',
  },
  {
    key: 'LDAPS_BIND_DN',
    secret: false,
    textDe:
      'Das Dienstkonto, mit dem KMBHelp im Verzeichnis sucht. Es ist kein Domänenadmin. Die Anmeldung der Mitarbeiter benutzt ihr eigenes Passwort.',
    textEn:
      'The service account KMBHelp uses to search the directory. It is not a domain admin. Staff sign in with their own password.',
  },
  {
    key: 'LDAPS_BIND_PASSWORD',
    secret: true,
    textDe:
      'Das Passwort des Dienstkontos. Es wird nicht angezeigt und nicht ins Protokoll geschrieben. Ein leeres Feld beim Speichern lässt den hinterlegten Wert stehen.',
    textEn:
      'The service-account password. It is not shown and not written to the log. Saving an empty field keeps the stored value.',
  },
  {
    key: 'LDAPS_BASE_DN',
    secret: false,
    textDe: 'Die Suchbasis im Verzeichnis. Die Kanzlei sucht unter DC=kmbcloud,DC=at.',
    textEn: 'The directory search base. The firm searches under DC=kmbcloud,DC=at.',
  },
  {
    key: 'LDAPS_GROUP_DN',
    secret: false,
    textDe:
      'Die Gruppe HelpdeskAdmins. Nur ihre Mitglieder werden als Helpdeskmitarbeiter geführt. Der Name im Verzeichnis ist der cn, der Schlüssel die E-Mail.',
    textEn:
      'The HelpdeskAdmins group. Only its members are kept as helpdesk staff. The directory name is cn, and the key is the email address.',
  },
  {
    key: 'LDAPS_CA_FILE',
    secret: false,
    textDe:
      'Ein Dateipfad zum Zertifikat des Domänencontrollers, falls es nicht als Text hinterlegt ist. Ein Blattzertifikat wird gepinnt, ein CA-Zertifikat wird als Vertrauensanker benutzt.',
    textEn:
      'A file path to the domain controller certificate, when it is not stored as text. A leaf certificate is pinned. A CA certificate is used as a trust anchor.',
  },
  {
    key: 'LDAPS_CA_PEM',
    secret: true,
    textDe:
      'Das Zertifikat des Domänencontrollers als PEM-Text. Der Inhalt wird nicht angezeigt. Die Prüfung vergleicht es mit dem Zertifikat, das der Server live zeigt.',
    textEn:
      'The domain controller certificate as PEM text. The contents are not shown. The check compares it with the certificate the server presents live.',
  },
  {
    key: 'SYSLOG_HOST',
    secret: false,
    textDe:
      'Der Rechner, der die Meldungen empfängt. Die Prüfung schickt ein UDP-Datagramm dorthin. UDP bestätigt nicht, dass es angekommen ist.',
    textEn:
      'The computer that receives the messages. The check sends a UDP datagram there. UDP does not confirm that it arrived.',
  },
  {
    key: 'SYSLOG_PORT',
    secret: false,
    textDe: 'Der UDP-Port des Syslog-Empfängers. Der übliche Port ist 514.',
    textEn: 'The syslog receiver UDP port. The usual port is 514.',
  },
  {
    key: 'SYSLOG_NAME',
    secret: false,
    textDe:
      'Der Name, mit dem KMBHelp die Meldung versendet. Im RFC-5424-Satz ist das der APP-NAME. Der HOSTNAME bleibt der Rechnername. Standard ist KMBHelp.',
    textEn:
      'The name KMBHelp sends the message under. In an RFC 5424 line that is the APP-NAME. The HOSTNAME stays the machine name. The default is KMBHelp.',
  },
  {
    key: 'SYSLOG_FACILITY',
    secret: false,
    textDe:
      'Das Fach beim Empfänger. Standard ist local0. Zusammen mit Informational, Warning oder Error entsteht daraus die Prioritätszahl am Anfang der Zeile.',
    textEn:
      'The receiver shelf. The default is local0. Together with Informational, Warning or Error it becomes the priority number at the start of the line.',
  },
  {
    key: 'SYSLOG_UTC_OFFSET',
    secret: false,
    textDe:
      'Die Uhrzeit in der Syslog-Zeile. +01:00 ist die Winterzeit der Kanzlei. Im Sommer trägt man +02:00 ein, dann steht in der Zeile die örtliche Uhr und nicht UTC.',
    textEn:
      'The clock in the syslog line. +01:00 is the firm’s winter time. In summer set +02:00, and the line shows the local clock instead of UTC.',
  },
  {
    key: 'GRAPH_TENANT_ID',
    secret: false,
    textDe:
      'Die Verzeichnis-ID (Tenant) aus der App-Registrierung im Microsoft-Entra-Verwaltungszentrum. Sie steht auf der Übersichtsseite der Anwendung. Zusammen mit Client und Geheimnis holt der Worker ein Token und kann damit alle Postfächer und Kalender lesen, für die der Admin-Consent erteilt wurde.',
    textEn:
      'The directory id (tenant) from the app registration in the Microsoft Entra admin center. It is on the application overview. Together with the client and the secret, the worker requests a token and can then read every mailbox and calendar covered by admin consent.',
  },
  {
    key: 'GRAPH_CLIENT_ID',
    secret: false,
    textDe:
      'Die Anwendungs-ID (Client) derselben App-Registrierung. Unter API-Berechtigungen werden als Anwendungsberechtigungen Mail.Read, Mail.ReadWrite und Calendars.ReadWrite eingetragen und der Admin-Consent erteilt. Ohne Consent bleibt der Worker bei not_configured.',
    textEn:
      'The application id (client) of the same app registration. Under API permissions, add the application permissions Mail.Read, Mail.ReadWrite and Calendars.ReadWrite and grant admin consent. Without consent the worker stays at not_configured.',
  },
  {
    key: 'GRAPH_CLIENT_SECRET',
    secret: true,
    textDe:
      'Das Client-Geheimnis aus Zertifikate und Geheimnisse der App-Registrierung. Es wird nicht angezeigt und nur in der lokalen Geheimdatei gespeichert, nie in Git. Ein neues Geheimnis gilt nach dem Speichern für den nächsten Worker-Lauf.',
    textEn:
      'The client secret from Certificates and secrets of the app registration. It is not shown and is stored only in the local secrets file, never in git. A new secret applies on the next worker run.',
  },
  {
    key: 'GRAPH_MAILBOX',
    secret: false,
    textDe:
      'Das Postfach helpdesk@kmbcloud.at. Der Worker liest es im Zeitplan. Ausgehende Mails legt er als Entwurf in den Ordner Entwürfe, er verschickt sie nicht. Termine legt er in den Kalender des zugewiesenen Mitarbeiters.',
    textEn:
      'The mailbox helpdesk@kmbcloud.at. The worker reads it on the schedule. Outgoing mail is stored as a draft in Drafts and is not sent. It creates events on the assigned employee’s calendar.',
  },
  {
    key: 'ONCALL_EMAIL',
    secret: false,
    textDe:
      'Die E-Mail-Adresse der Bereitschaft. Bei einem neuen Ticket mit Priorität P1 liegt eine kurze Mail als Entwurf im Ordner Entwürfe, sobald Microsoft 365 konfiguriert ist. Leer heißt: kein Bereitschaftsentwurf.',
    textEn:
      'The on-call email address. A new priority-P1 ticket stores a short draft once Microsoft 365 is configured. Empty means no on-call draft.',
  },
  {
    key: 'FALLBACK_CATEGORY',
    secret: false,
    textDe:
      'Der Kategorie-Code, nachdem die KI die Mail als Support bestätigt hat und selbst keinen Katalogcode nennt. Standard ist printer (Drucker). Ohne erreichbare KI entsteht kein Ticket. Der Code muss in der Tabelle category stehen. Die Liste kommt aus dem Ticketkatalog und wird mit pnpm db:seed in PostgreSQL geschrieben. Eine eigene Seite zum Anlegen von Kategorien gibt es noch nicht. Auf der Verwaltung werden Kategorien nur den Mitarbeitern zugeordnet.',
    textEn:
      'The category code after the model confirms the mail is support and names no catalog code itself. The default is printer. Without a reachable model no ticket is created. The code must exist in the category table. The list comes from the ticket catalog and is written to PostgreSQL by pnpm db:seed. There is no page yet for creating categories. Administration only assigns categories to employees.',
  },
  {
    key: 'CALENDAR_DEFAULT_MINUTES',
    secret: false,
    textDe:
      'Die Dauer eines neuen Termins in Minuten, solange kein Modell eine eigene Schätzung liefert. Standard ist 30. Sobald die KI in Phase 6 eine Dauer nennt, ersetzt diese Zahl die Vorgabe für genau dieses Ticket.',
    textEn:
      'The length of a new appointment in minutes, until a model supplies its own estimate. The default is 30. Once the phase 6 model names a duration, that number replaces the default for that ticket.',
  },
  {
    key: 'CALENDAR_DELAY_P1',
    secret: false,
    textDe:
      'Minuten nach dem Anlegen, wann ein P1-Termin beginnt. Standard ist 0: der Termin startet mit der Erstellung des Tickets.',
    textEn:
      'Minutes after creation when a P1 appointment starts. The default is 0: the appointment starts when the ticket is created.',
  },
  {
    key: 'CALENDAR_DELAY_P2',
    secret: false,
    textDe:
      'Minuten nach dem Anlegen, wann ein P2-Termin beginnt. Standard ist 60, also eine Stunde nach der Erstellung.',
    textEn:
      'Minutes after creation when a P2 appointment starts. The default is 60, one hour after creation.',
  },
  {
    key: 'CALENDAR_DELAY_P3',
    secret: false,
    textDe:
      'Minuten nach dem Anlegen, wann ein P3-Termin beginnt. Standard ist 240, also vier Stunden nach der Erstellung.',
    textEn:
      'Minutes after creation when a P3 appointment starts. The default is 240, four hours after creation.',
  },
  {
    key: 'CRA_DIR',
    secret: false,
    textDe:
      'Verzeichnis für CRA-Evidence und Siegel-Nachweise. Leer: Produktion /var/lib/kmbhelp/cra, Entwicklung %LOCALAPPDATA%\\kmbhelp\\cra. Siehe docs/cra/README.md.',
    textEn:
      'Directory for CRA evidence and seal proofs. Empty: production /var/lib/kmbhelp/cra, development %LOCALAPPDATA%\\kmbhelp\\cra. See docs/cra/README.md.',
  },
  {
    key: 'WORKER_SCHEDULE',
    secret: false,
    textDe:
      'Wann der Worker Microsoft 365 abfragt. Jeder Abschnitt ist von-bis=Minuten, getrennt durch Komma. 0 bedeutet: in diesem Abschnitt nicht abfragen. Standard: 00:00-08:00=30, 08:00-17:00=10, 17:00-24:00=30. Die Uhr ist SYSLOG_UTC_OFFSET, Winter +01:00.',
    textEn:
      'When the worker calls Microsoft 365. Each part is from-to=minutes, separated by commas. 0 means do not call during that part. Default: 00:00-08:00=30, 08:00-17:00=10, 17:00-24:00=30. The clock is SYSLOG_UTC_OFFSET, winter +01:00.',
  },
  {
    key: 'ACCESS_LOG_RETENTION_DAYS',
    secret: false,
    textDe:
      'Nach wie vielen Tagen IP-Zeilen in access_log gelöscht werden. Standard ist 90. Der Knopf Reviews auf der Vorgangsseite löscht die älteren Zeilen. Öffentliche Suchbegriffe werden nicht gespeichert.',
    textEn:
      'After how many days IP rows in access_log are deleted. The default is 90. The review button on the process page deletes older rows. Public search terms are not stored.',
  },
  {
    key: 'PARTNER_SHOP_IP_ALLOWLIST',
    secret: false,
    textDe:
      'Adressen oder Netze, die die Shop-Schnittstelle unter /api/v1/partner/shop nutzen dürfen, durch Komma getrennt. Leer sperrt die Schnittstelle.',
    textEn:
      'Addresses or networks allowed to use the shop interface under /api/v1/partner/shop, separated by commas. Empty blocks the interface.',
  },
  {
    key: 'PARTNER_SHOP_SECRET',
    secret: true,
    textDe:
      'Gemeinsamer Schlüssel für Anfragen vom Shop an KMBHelp (HMAC-SHA-256). Mindestens 32 Zeichen. Er wird nicht angezeigt und liegt nicht im Git. Leer schaltet die Schnittstelle ab.',
    textEn:
      'Shared key for requests from the shop to KMBHelp (HMAC-SHA-256). At least 32 characters. It is not shown and is not stored in git. Empty turns the interface off.',
  },
  {
    key: 'PARTNER_SHOP_WEBHOOK_SECRET',
    secret: true,
    textDe:
      'Gemeinsamer Schlüssel, mit dem der Worker Meldungen an den Shop signiert. Mindestens 32 Zeichen und ein anderer Wert als PARTNER_SHOP_SECRET. Leer sendet keine Meldungen.',
    textEn:
      'Shared key the worker uses to sign messages to the shop. At least 32 characters and different from PARTNER_SHOP_SECRET. Empty sends no messages.',
  },
  {
    key: 'PARTNER_SHOP_WEBHOOK_URL',
    secret: false,
    textDe:
      'Adresse, an die der Worker Statusänderungen, Rückfragen und Abschlüsse der Shop-Tickets sendet. Leer sendet keine Meldungen.',
    textEn:
      'Address where the worker sends status changes, questions and closures of shop tickets. Empty sends no messages.',
  },
  {
    key: 'PPCSEAL_CLIENT',
    secret: false,
    textDe:
      'Mandanten-UUID für ppc-sealservice (seals.ppc.at). Leer: kein Versiegeln. Anlegen auf dem Seal-Server; Platzhalter bis dahin leer lassen.',
    textEn:
      'Tenant UUID for ppc-sealservice (seals.ppc.at). Empty: no sealing. Create on the seal server; leave empty as placeholder until then.',
  },
  {
    key: 'PPCSEAL_SECRET',
    secret: true,
    textDe:
      'HMAC-Schlüssel (64 Hex-Zeichen, 32 Bytes) für ppc-sealservice. Nur in /etc/kmbhelp/kmbhelp.env bzw. secrets.json, nicht im Git. Leer: kein Versiegeln.',
    textEn:
      'HMAC key (64 hex chars, 32 bytes) for ppc-sealservice. Only in /etc/kmbhelp/kmbhelp.env or secrets.json, not in git. Empty: no sealing.',
  },
  {
    key: 'PPCSEAL_URL',
    secret: false,
    textDe:
      'Basisadresse von ppc-sealservice. Produktion https://seals.ppc.at, lokal/Test http://127.0.0.1:8092.',
    textEn:
      'Base URL of ppc-sealservice. Production https://seals.ppc.at, local/test http://127.0.0.1:8092.',
  },
  {
    key: 'PUBLIC_ORIGIN',
    secret: false,
    textDe:
      'Die Adresse in Antwortmail und Kalender. Lokal http://127.0.0.1:5173, in Produktion https://helpdesk.kmbcloud.at.',
    textEn:
      'The address used in the reply and the calendar entry. Locally http://127.0.0.1:5173, in production https://helpdesk.kmbcloud.at.',
  },
  {
    key: 'WEBAUTHN_RP_ID',
    secret: false,
    textDe:
      'Der Hostname, an den ein Passkey gebunden ist. Er muss zum Host der Origin passen, sonst lässt sich der Passkey nicht benutzen.',
    textEn:
      'The hostname a passkey is bound to. It must match the origin host, or the passkey cannot be used.',
  },
  {
    key: 'WEBAUTHN_ORIGIN',
    secret: false,
    textDe:
      'Die genaue Web-Adresse, für die der Passkey gilt. Lokal ist das http://127.0.0.1:5173, in Produktion die Helpdesk-Adresse.',
    textEn:
      'The exact web address the passkey is for. Locally that is http://127.0.0.1:5173. In production it is the helpdesk address.',
  },
  {
    key: 'SEARCH_AI_PROVIDER',
    secret: false,
    textDe:
      'Anzeigename für den Aufruf an SEARCH_AI_ENDPOINT. Auslieferung grok. Ein anderer Name, auch MS 365 Copilot, schaltet keine andere Schnittstelle ein. Copilot hat auf dieser Seite keinen Schalter. Der Prüfstand steht in docs/schnittstellen.md.',
    textEn:
      'Display name for the call to SEARCH_AI_ENDPOINT. The delivered name is grok. Another name, including MS 365 Copilot, does not switch the interface. Copilot has no switch on this page. The check is recorded in docs/schnittstellen.md.',
  },
  {
    key: 'INTERNAL_MAIL_DOMAINS',
    secret: false,
    textDe:
      'Frühere Liste interner Absender. Die lokale Mailprüfung fragt jeden Absender. Das Feld bleibt für die Anzeige, es sperrt keine Mail mehr.',
    textEn:
      'The earlier list of internal senders. The local mail check asks about every sender. The field stays visible and no longer blocks a mail.',
  },
  {
    key: 'MAILCHECK_AI_URL',
    secret: false,
    textDe:
      'Adresse des lokalen Ollama-Servers für die Mailprüfung. Auslieferung http://192.168.191.131:11434. Eine Abfrage dauert höchstens 5 Minuten. An das Modell gehen höchstens 5000 Zeichen der Mail.',
    textEn:
      'Address of the local Ollama server for mail review. The delivered value is http://192.168.191.131:11434. One query waits at most 5 minutes. At most 5000 characters of the mail go to the model.',
  },
  {
    key: 'MAILCHECK_AI_MODEL',
    secret: false,
    textDe:
      'Name des lokalen Ollama-Modells für die Mailprüfung. Die Liste auf KI-Mailtest kommt von MAILCHECK_AI_URL (/api/tags). Auslieferung gemma4:12b. An die KI geht immer nur eine Anfrage gleichzeitig.',
    textEn:
      'Name of the local Ollama model for mail review. The list on the model mail test comes from MAILCHECK_AI_URL (/api/tags). The delivered value is gemma4:12b. The model gets only one request at a time.',
  },
  {
    key: 'MAILCHECK_AI_ACTIVE',
    secret: false,
    textDe:
      'Automatischer Mailcheck über OpenRouter oder die lokale KI. on (Auslieferung) lässt den Worker Mails prüfen. off stoppt ihn vor der nächsten Mail und zwischen den KI-Schritten; der manuelle KI-Mailtest bleibt nutzbar. Es läuft höchstens ein KI-Job gleichzeitig.',
    textEn:
      'Automatic mail check through OpenRouter or the local model. on (default) lets the worker review mail. off stops it before the next mail and between model steps; the manual model mail test stays usable. At most one model job runs at a time.',
  },
  {
    key: 'MAILCHECK_AI_PROMPT',
    secret: false,
    textDe:
      'Abfragetext für die Mailprüfung und den KI-Mailtest. Leer nutzt den mitgelieferten SUPPORT/ANTWORT/SPAM-Auftrag. Eine Änderung auf der Seite KI-Mailtest speichert diesen Eintrag.',
    textEn:
      'Query text for mail review and the model mail test. Empty uses the built-in SUPPORT/ANTWORT/SPAM instruction. A change on the model mail test page stores this field.',
  },
  {
    key: 'MAILCHECK_REGELN',
    secret: false,
    textDe:
      'Vorregeln vor der KI-Prüfung. Eine Zeile je Regel: „Regular Expression;Zielordner“, zum Beispiel „From:.*dmarc;Dmarc“. Treffer werden in den Unterordner des Posteingangs verschoben. Fehlt der Ordner, schreibt das Protokoll einen Fehler und die Regel entfällt. Leer nutzt die mitgelieferte Liste.',
    textEn:
      'Pre-check rules before the model runs. One line per rule: “regular expression;folder”, for example “From:.*dmarc;Dmarc”. Matches move into that inbox child folder. If the folder is missing, the log records an error and the rule is skipped. Empty uses the delivered list.',
  },
  {
    key: 'OPENROUTER_API_KEY',
    secret: true,
    textDe:
      'API-Schlüssel für OpenRouter. Zusammen mit OPENROUTER_MODEL leitet die Mailprüfung Anfragen an openrouter.ai statt an den lokalen Ollama-Server. Der Schlüssel liegt nur in der lokalen Geheimdatei, nie in Git. Leer heißt: weiter Ollama.',
    textEn:
      'API key for OpenRouter. Together with OPENROUTER_MODEL, mail review sends requests to openrouter.ai instead of the local Ollama server. The key lives only in the local secrets file, never in git. Empty means keep using Ollama.',
  },
  {
    key: 'OPENROUTER_MODEL',
    secret: false,
    textDe:
      'OpenRouter-Modellname für die Mailprüfung, zum Beispiel google/gemma-3-12b-it. Nur wirksam, wenn OPENROUTER_API_KEY gesetzt ist. Dann gehen maskierte Mailausschnitte an OpenRouter (außerhalb des lokalen Netzes). Leer heißt: Ollama mit MAILCHECK_AI_*.',
    textEn:
      'OpenRouter model id for mail review, for example google/gemma-3-12b-it. Only active when OPENROUTER_API_KEY is set. Masked mail excerpts then leave the local network to OpenRouter. Empty means Ollama with MAILCHECK_AI_*.',
  },
  {
    key: 'MAIL_ERROR_TO',
    secret: false,
    textDe:
      'Empfänger der Fehlermail über Microsoft Graph, wenn eine KI-Abfrage länger als 5 Minuten dauert. Auslieferung helpdesk@ppc.at. Die Mail wird verschickt, nicht als Entwurf abgelegt. Gelingt das nicht, übernimmt der lokale SMTP-Server.',
    textEn:
      'Recipient of the error mail through Microsoft Graph when a model query takes longer than 5 minutes. The delivered value is helpdesk@ppc.at. The mail is sent, not stored as a draft. If that fails, the local SMTP server sends it.',
  },
  {
    key: 'MAIL_SMTP_SERVER',
    secret: false,
    textDe:
      'Adresse des lokalen SMTP-Servers für die Fehlermail, wenn Graph sie nicht verschicken kann. Auslieferung 127.0.0.1. Postfix hört nur dort.',
    textEn:
      'Address of the local SMTP server for the error mail when Graph cannot send it. The delivered value is 127.0.0.1. Postfix listens only there.',
  },
  {
    key: 'MAIL_SMTP_PORT',
    secret: false,
    textDe: 'TCP-Port des lokalen SMTP-Servers. Auslieferung 25.',
    textEn: 'TCP port of the local SMTP server. The delivered value is 25.',
  },
  {
    key: 'MAIL_SMTP_USER',
    secret: false,
    textDe: 'SMTP-Benutzer. Leer, solange MAIL_SMTP_LOGIN none ist.',
    textEn: 'SMTP user. Empty while MAIL_SMTP_LOGIN is none.',
  },
  {
    key: 'MAIL_SMTP_PASSWD',
    secret: true,
    textDe:
      'SMTP-Passwort. Es wird nicht angezeigt. Bei MAIL_SMTP_LOGIN none bleibt es leer und liegt nicht im Git.',
    textEn:
      'SMTP password. It is not shown. While MAIL_SMTP_LOGIN is none it stays empty and is not stored in git.',
  },
  {
    key: 'MAIL_SMTP_LOGIN',
    secret: false,
    textDe: 'Anmeldung am SMTP-Server. Auslieferung none. Erlaubt sind none, plain und login.',
    textEn:
      'Sign-in to the SMTP server. The delivered value is none. Allowed values are none, plain and login.',
  },
  {
    key: 'MAIL_SMTP_TO',
    secret: false,
    textDe:
      'Empfänger der Fehlermail über den lokalen SMTP-Server. Auslieferung helpdesk@ppc.at. Das ist der Ersatzweg, wenn Graph die Mail an MAIL_ERROR_TO nicht verschickt.',
    textEn:
      'Recipient of the error mail through the local SMTP server. The delivered value is helpdesk@ppc.at. This is the fallback when Graph does not send the mail to MAIL_ERROR_TO.',
  },
  {
    key: 'MAIL_NOTICE_DIGEST',
    secret: false,
    textDe:
      'Tägliche Mail mit den offenen Warnungen und Fehlern. Leer lässt sie in Produktion laufen und auf dem Arbeitsplatz aus. on schaltet sie überall ein, off überall aus. Der Weg ist derselbe wie bei der Fehlermail: zuerst Graph an MAIL_ERROR_TO, sonst der lokale SMTP-Server an MAIL_SMTP_TO.',
    textEn:
      'Daily mail listing open warnings and errors. Empty runs it in production and keeps a workstation quiet. on enables it everywhere, off disables it everywhere. The path is the same as the error mail: Graph to MAIL_ERROR_TO first, otherwise the local SMTP server to MAIL_SMTP_TO.',
  },
  {
    key: 'MAIL_NOTICE_DIGEST_HOUR',
    secret: false,
    textDe:
      'Stunde der täglichen Zusammenfassung in der Uhr SYSLOG_UTC_OFFSET. Auslieferung 7. Erlaubt ist 0 bis 23. Ein Versuch am Tag. Ohne offene Warnung geht keine Mail hinaus.',
    textEn:
      'Hour of the daily summary on the SYSLOG_UTC_OFFSET clock. The delivered value is 7. Allowed is 0 to 23. One attempt per day. No mail goes out when nothing is open.',
  },
  {
    key: 'MAIL_AI_PROMPT',
    secret: false,
    textDe:
      'Alter JA/NEIN-Auftrag für Suche und Kenntnisprüfung. Nicht für die Mailprüfung. Der Abfragetext der Mailprüfung steht in MAILCHECK_AI_PROMPT und auf der Seite KI-Mailtest.',
    textEn:
      'Legacy JA/NEIN instruction for search and skill review. Not used for mail review. The mail-check query text is MAILCHECK_AI_PROMPT and the model mail test page.',
  },
  {
    key: 'SEARCH_AI_ENDPOINT',
    secret: false,
    textDe:
      'Die https-Adresse eines Anbieters mit eigenem Schlüssel für Suche und Kenntnisse. Die Mailprüfung nutzt diese Adresse nicht. Sie spricht MAILCHECK_AI_URL.',
    textEn:
      'The https address of a provider that issues its own key, used for search and skills. Mail review does not use this address. It calls MAILCHECK_AI_URL.',
  },
  {
    key: 'SEARCH_AI_REGION',
    secret: false,
    textDe:
      'Die Region, in der der Anbieter verarbeiten soll. Gewünscht ist die EU, sobald ein Vertrag steht.',
    textEn:
      'The region where the provider should process data. The EU is the intended region once a contract exists.',
  },
  {
    key: 'SEARCH_AI_API_KEY',
    secret: true,
    textDe:
      'Der Schlüssel eines Anbieters mit SEARCH_AI_ENDPOINT. Er wird nicht angezeigt. Für Microsoft 365 Copilot gibt es keinen Schlüssel. Das Client-Geheimnis der Graph-App und der Anwendungs-Token gehören nicht in dieses Feld.',
    textEn:
      'The key of a provider that uses SEARCH_AI_ENDPOINT. It is not shown. Microsoft 365 Copilot has no such key. The Graph app client secret and the application token do not belong in this field.',
  },
  {
    key: 'API_TLS_CERT',
    secret: false,
    textDe:
      'Pfad zum Serverzertifikat der API. Leer lässt die API bei HTTP. Ein neuer Wert gilt nach dem Neustart. Das Zertifikat kommt von der internen Stelle, nicht aus diesem Feld als Text.',
    textEn:
      'Path to the API server certificate. Empty keeps the API on HTTP. A new value applies after a restart. The certificate comes from the internal issuer, not as text in this field.',
  },
  {
    key: 'API_TLS_CLIENT_CA',
    secret: false,
    textDe:
      'Pfad zur CA, die das Client-Zertifikat der Gegenstelle prüft. Leer verlangt kein Client-Zertifikat. Zusammen mit API_TLS_REQUIRE_CLIENT gilt der Wert nach dem Neustart.',
    textEn:
      'Path to the CA that checks the peer client certificate. Empty does not require a client certificate. Together with API_TLS_REQUIRE_CLIENT the value applies after a restart.',
  },
  {
    key: 'API_TLS_KEY',
    secret: false,
    textDe:
      'Pfad zum privaten Schlüssel der API. Die Datei bleibt außerhalb von Git. Leer lässt die API bei HTTP, solange auch API_TLS_CERT leer ist.',
    textEn:
      'Path to the API private key. The file stays out of git. Empty keeps the API on HTTP while API_TLS_CERT is also empty.',
  },
  {
    key: 'API_TLS_REQUIRE_CLIENT',
    secret: false,
    textDe:
      '1, on oder true verlangt ein Client-Zertifikat. Dafür muss API_TLS_CLIENT_CA gesetzt sein. Leer oder aus lässt die Verbindung ohne Client-Zertifikat zu, wenn die API TLS spricht.',
    textEn:
      '1, on or true requires a client certificate. API_TLS_CLIENT_CA must then be set. Empty or off accepts a TLS connection without a client certificate.',
  },
  {
    key: 'API_TLS_REQUIRED',
    secret: false,
    textDe:
      '1, on oder true lässt die API nicht starten, solange API_TLS_CERT oder API_TLS_KEY fehlt. Leer startet die API weiter mit HTTP, wenn keine TLS-Dateien gesetzt sind.',
    textEn:
      '1, on or true stops the API unless API_TLS_CERT and API_TLS_KEY are set. Empty still starts HTTP when no TLS files are set.',
  },
  {
    key: 'MCP_IP_ALLOWLIST',
    secret: false,
    textDe:
      'Adressen oder Netze für den MCP-Dienst nach der Konversion, durch Komma getrennt. Leer nimmt die Konversion ADMIN_IP_ALLOWLIST. Die API liest die Liste aus der Gegenstellen-Datei, nicht aus diesem Feld.',
    textEn:
      'Addresses or networks for the MCP service after conversion, separated by commas. Empty makes conversion use ADMIN_IP_ALLOWLIST. The API reads the list from the peers file, not from this field.',
  },
  {
    key: 'MCP_SERVICE_TOKEN',
    secret: true,
    textDe:
      'Dienst-Token für die MCP-Werkzeuge. Mindestens 16 Zeichen. Er ist kein Mitarbeiter. Er wird nicht angezeigt und liegt nicht im Git. Solange keine Gegenstellen-Datei da ist, gilt dieser Wert. Danach steht derselbe Wert in der Datei, und die Cursor-Konfiguration behält ihn.',
    textEn:
      'Service token for the MCP tools. At least 16 characters. It is not a staff account. It is not shown and is not stored in git. Until a peers file exists, this value applies. After that the same value lives in the file, and the Cursor configuration keeps it.',
  },
  {
    key: 'PEERS_FILE',
    secret: false,
    textDe:
      'Pfad zur Gegenstellen-Datei. Leer heißt lokal %LOCALAPPDATA%\\kmbhelp\\peers.json und auf dem Server /etc/kmbhelp/peers.json. Die Datei enthält die Schlüssel und liegt nicht im Git.',
    textEn:
      'Path to the peers file. Empty means %LOCALAPPDATA%\\kmbhelp\\peers.json locally and /etc/kmbhelp/peers.json on the server. The file holds the keys and stays out of git.',
  },
  {
    key: 'SEARCH_AI_AVV_REFERENCE',
    secret: false,
    textDe:
      'Ein Hinweis auf den Auftragsverarbeitungsvertrag. Ohne diesen Vertrag geht kein Tickettext an ein Modell.',
    textEn:
      'A reference to the processing agreement. Without that contract no ticket text goes to a model.',
  },
  {
    key: 'SEARCH_AI_AUTO_REPLY_CATEGORIES',
    secret: false,
    textDe:
      'Kategorie-Codes, die eine veröffentlichte FAQ automatisch beantworten darf. Leer heißt: nie automatisch schließen. Die Konfidenz muss mindestens 0,85 sein, und der Text darf keine SVNR, IBAN, Karte oder ein Geburtsdatum enthalten.',
    textEn:
      'Category codes a published FAQ may answer automatically. Empty means never close automatically. Confidence must be at least 0.85, and the text must not contain a social security number, an IBAN, a card or a birth date.',
  },
  {
    key: 'VITE_PUBLIC_URL_WWW',
    secret: false,
    textDe:
      'Das Ziel des Links www in der Kopfzeile. Die Webseite liest es beim Start ihres eigenen Prozesses.',
    textEn:
      'The target of the www link in the header. The website reads it when its own process starts.',
  },
  {
    key: 'VITE_PUBLIC_URL_HOME',
    secret: false,
    textDe: 'Das Ziel des Links Home. Externe Ziele öffnen in einem neuen Fenster.',
    textEn: 'The target of the Home link. External targets open in a new window.',
  },
  {
    key: 'VITE_PUBLIC_URL_WIKI',
    secret: false,
    textDe: 'Das Ziel des Links Wiki, rechts neben Home.',
    textEn: 'The target of the Wiki link, to the right of Home.',
  },
  {
    key: 'LOCAL_ADMIN_USERNAME',
    secret: false,
    textDe:
      'Der Benutzername des einen lokalen Admins. Angelegt wird er mit pnpm install:helpdesk, nicht durch dieses Feld allein.',
    textEn:
      'The username of the single local admin. pnpm install:helpdesk creates the account. This field alone does not.',
  },
  {
    key: 'TICKET_FILE_TYPES',
    secret: false,
    textDe:
      'Erlaubte Dateiendungen für Ticketdateien, durch Komma getrennt. Leer heißt png, jpg, jpeg, gif, webp, bmp, tif, tiff, pdf, docx, xlsx, pptx, txt, csv, md, eml. Der Inhalt muss zur Endung passen. Postfachmails speichern original.eml am Ticket.',
    textEn:
      'Allowed ticket file extensions, separated by commas. Empty means png, jpg, jpeg, gif, webp, bmp, tif, tiff, pdf, docx, xlsx, pptx, txt, csv, md, eml. The content must match the extension. Mailbox mails store original.eml on the ticket.',
  },
  {
    key: 'TICKET_FILE_MAX_BYTES',
    secret: false,
    textDe:
      'Maximale Dateigröße in Bytes. Leer heißt 10485760, also 10 Megabyte. Ein größerer Wert als 33554432 wird auf diese Obergrenze gesetzt.',
    textEn:
      'Maximum file size in bytes. Empty means 10485760, which is 10 megabytes. A larger value than 33554432 is capped there.',
  },
  {
    key: 'TICKET_ARCHIVE_DIR',
    secret: false,
    textDe:
      'Das Verzeichnis für abgeschlossene Tickets. Leer heißt auf dem Server /var/lib/kmbhelp/archiv. Jedes Ticket bekommt dort einen eigenen Ordner.',
    textEn:
      'The directory for closed tickets. Empty means /var/lib/kmbhelp/archiv on the server. Each ticket gets its own folder there.',
  },
  {
    key: 'SEARCH_MODEL_URL',
    secret: false,
    textDe:
      'Adresse des späteren Suchmodells, zum Beispiel http://192.168.191.131:11434 oder eine HTTPS-Schnittstelle. Leer heißt: die Suche bleibt die Textsuche.',
    textEn:
      'Address of the later search model, for example http://192.168.191.131:11434 or an HTTPS endpoint. Empty means search stays a text search.',
  },
  {
    key: 'SEARCH_MODEL_NAME',
    secret: false,
    textDe:
      'Name des Suchmodells. Möglich: gemma4:12b, gemma4:26b, qwen3.8:27b. Noch nicht angebunden.',
    textEn:
      'Name of the search model. Allowed: gemma4:12b, gemma4:26b, qwen3.8:27b. Not connected yet.',
  },

  {
    key: 'SEARCH_MODEL_INTERFACE',
    secret: false,
    textDe: 'Art des späteren Aufrufs: api, rest oder ssh. Leer heißt api.',
    textEn: 'How the later call is made: api, rest or ssh. Empty means api.',
  },
  {
    key: 'SEARCH_MODEL_CALL',
    secret: false,
    textDe: 'Pfad oder Befehl des späteren Aufrufs, zum Beispiel /api/chat.',
    textEn: 'Path or command of the later call, for example /api/chat.',
  },
  {
    key: 'SEARCH_MODEL_USER',
    secret: false,
    textDe: 'Benutzername für das spätere Suchmodell, falls die Schnittstelle einen verlangt.',
    textEn: 'Username for the later search model, when the endpoint requires one.',
  },
  {
    key: 'SEARCH_MODEL_PASSWORD',
    secret: true,
    textDe: 'Passwort für das spätere Suchmodell. Das Feld zeigt es nie an.',
    textEn: 'Password for the later search model. The field never shows it.',
  },
  {
    key: 'SEARCH_MODEL_API_ID',
    secret: false,
    textDe: 'API-Kennung für eine spätere Suche, zum Beispiel bei einem Anbieter wie OpenRouter.',
    textEn: 'API id for a later search, for example at a provider such as OpenRouter.',
  },
  {
    key: 'SEARCH_MODEL_API_KEY',
    secret: true,
    textDe:
      'API-Schlüssel für die spätere Suche. Das Feld zeigt ihn nie an. Noch wird er nicht verwendet.',
    textEn: 'API key for the later search. The field never shows it. It is not used yet.',
  },
  {
    key: 'LOG_ROTATE_DAYS',
    secret: false,
    textDe:
      'Nach so vielen Tagen werden activity.log, error.log, mail.log und ki.log umbenannt. Der neue Name endet auf _ddMMyyyy, zum Beispiel activity.log_07112026. Der Worker prüft das einmal am Tag, ab Mitternacht. Standard sind 30 Tage.',
    textEn:
      'After this many days activity.log, error.log, mail.log and ki.log are renamed. The new name ends in _ddMMyyyy, for example activity.log_07112026. The worker checks once a day, from midnight. 30 days is the default.',
  },
  {
    key: 'LOCAL_ADMIN_PASSWORD',
    secret: true,
    textDe:
      'Das Installationspasswort des lokalen Admins. Es liegt danach nur als Argon2id-Hash in der Datenbank. Das Feld zeigt es nie an.',
    textEn:
      'The local admin installation password. Afterwards only an Argon2id hash is stored in the database. The field never shows it.',
  },
].sort((left, right) => left.key.localeCompare(right.key, 'en'));

const secretKeys = new Set(configFields.filter((field) => field.secret).map((field) => field.key));

export function configField(key: string): ConfigField | undefined {
  return configFields.find((field) => field.key === key);
}

export function isSecretConfig(key: string): boolean {
  return secretKeys.has(key);
}

export function describeConfig(env: NodeJS.ProcessEnv): Array<{
  key: string;
  secret: boolean;
  state: 'set' | 'missing' | 'shown';
  value: string;
  textDe: string;
  textEn: string;
}> {
  return configFields.map((field) => {
    const raw = (env[field.key] ?? '').trim();
    const value = raw === '' ? (shownWhenEmpty[field.key] ?? '') : raw;
    if (field.secret) {
      return {
        ...field,
        state: value === '' ? 'missing' : 'set',
        value: '',
      };
    }
    return {
      ...field,
      state: value === '' ? 'missing' : 'shown',
      value,
    };
  });
}
