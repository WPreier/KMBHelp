# Shop-Schnittstelle

Stand V 0.4.36, 20.12.2026. Co-Autor dieser Schnittstelle ist Claude (Anthropic) über Claude Code, siehe `docs/hersteller.md`.

## 1. Zweck

Der Webshop von Penguin Power Communication (`ppcshop.online`) führt keine eigene Ticketverwaltung. Alles, was sein Administrator entscheiden muss, wird ein Ticket in KMBHelp. Beispiele sind ein Lieferant, der eine Bestellung ablehnt, ein Lieferant ohne Antwort binnen 24 Stunden, eine nicht abgeschlossene Freigabe oder ein unterschrittener Mindestlagerstand. Entschieden wird im Shop. Danach schließt der Shop das Ticket selbst als erledigt. Der Shop speichert die Ticket-ID an jeder Admin-Aktion und zeigt sie als Link „IT-Ticket {ID}“.

Die Gegenseite ist im Shop-Plan beschrieben, Kapitel 11 (Ticketschnittstelle) und Kapitel 48 (Offene Punkte). Dieses Dokument und Abschnitt 19 in `docs/schnittstellen.md` beschreiben dieselben Aufrufe.

## 2. Überblick

```
Shop  ── signierte HTTP-Anfrage ──▶  KMBHelp-API  /api/v1/partner/shop
                                        │
                                        ├─ ticket, ticket_event, ticket_history
                                        └─ partner_ticket_ref (shop_ref ↔ Ticket)

KMBHelp-Worker ── signierter Webhook ──▶  Shop  https://konto.ppcshop.online/hooks/tickets
   (liest partner_ticket_ref, schreibt partner_outbox, liefert aus)
```

| Teil | Datei |
|---|---|
| Routen, Signatur, Webhooks | `apps/api/src/partner-shop.ts` |
| Einbindung in die API | `apps/api/src/app.ts` (`registerPartnerShop`) |
| Einbindung in den Worker | `apps/worker/src/index.ts` (`runPartnerShop` je Durchlauf) |
| Tabellen | `packages/db/src/schema.ts`, Migration `0019_partner_shop.sql` |
| Kategorien | `packages/db/src/catalog.ts`, Gruppe `shop` |
| Konfiguration | `packages/shared/src/config-fields.ts`, `.env.example`, `infra/kmbhelp.env.example` |
| Tests | `apps/api/src/partner-shop.integration.test.ts` |

## 3. Sicherheit

Jede Anfrage an `/api/v1/partner/shop` durchläuft vier Prüfungen in dieser Reihenfolge.

1. **Eingeschaltet:** Der Anfrage-Schlüssel der Gegenstelle `shop` hat mindestens 32 Zeichen. Solange `/etc/kmbhelp/peers.json` fehlt, ist das `PARTNER_SHOP_SECRET`. Sonst antwortet jede Anfrage mit 503 `partner_not_configured`.
2. **Adresse:** Die Absenderadresse steht in der Allowlist derselben Gegenstelle, vorher `PARTNER_SHOP_IP_ALLOWLIST` (einzelne Adressen oder Netze, durch Komma getrennt). Hinter nginx zählt `X-Real-IP` bzw. `X-Forwarded-For`, aber nur wenn die Verbindung von localhost oder `API_HOST` kommt. Eine leere Liste sperrt alles. Sonst antwortet die Anfrage mit 403. Die Allowlist ersetzt die Signatur nicht.
3. **Menge:** höchstens 120 Anfragen pro Minute je Adresse, sonst 429.
4. **Signatur:** drei Kopfzeilen.

| Kopfzeile | Inhalt |
|---|---|
| `X-PPC-Zeit` | Unix-Zeit in Sekunden. Höchstens 300 Sekunden Abweichung. |
| `X-PPC-Nonce` | Zufallsfolge, 16 bis 128 Zeichen aus `A-Z a-z 0-9 _ -`. Jede Nonce gilt genau einmal. |
| `X-PPC-Signatur` | HMAC-SHA-256 in Kleinbuchstaben-Hex |

Die Signatur wird über diese fünf Zeilen gebildet, getrennt durch einen Zeilenvorschub (`\n`) und ohne Zeilenvorschub am Ende:

```
METHODE            z. B. POST
PFAD MIT ABFRAGE   z. B. /api/v1/partner/shop/tickets?kunde=K-1001
ZEIT               der Wert aus X-PPC-Zeit
NONCE              der Wert aus X-PPC-Nonce
SHA256_HEX(KÖRPER) Hash des unveränderten Körpers; leerer Körper = Hash der leeren Zeichenfolge
```

Eine falsche oder abgelaufene Signatur antwortet mit 401. Eine schon benutzte Nonce antwortet mit 409. Nonces bleiben 24 Stunden in `partner_nonce` und werden danach bei der nächsten Anfrage gelöscht. Der Vergleich der Signatur läuft in konstanter Zeit.

Meldungen an den Shop signiert der Worker genauso, aber mit dem zweiten Schlüssel `PARTNER_SHOP_WEBHOOK_SECRET`. Der Pfad ist dann der Pfad der Zieladresse, also `/hooks/tickets`. Die beiden Schlüssel müssen verschieden sein, damit ein abgefangener Schlüssel nur eine Richtung öffnet.

**Datenschutz:** E-Mail-Adresse und Telefon des Kunden gehen nicht in KMBHelp. Der Shop schickt nur Kundennummer und auf Wunsch einen Namen. Der Melder des Tickets heißt „Shop-Kunde {nummer}“, daher schickt KMBHelp auch keine Mail an den Kunden. `DELETE /kunden/{nummer}` entfernt den Kundenbezug. Der Shop schreibt in `text` nur, was der Admin zur Entscheidung braucht.

## 4. Aufrufe

Basis: `https://helpdesk.kmbcloud.at/api/v1/partner/shop`. Körper sind JSON mit `Content-Type: application/json`, höchstens 64 KB. Unbekannte Felder werden mit 400 abgelehnt.

### 4.1 `GET /health`

Prüft Erreichbarkeit und Signatur. Antwort `{ "status": "ok", "partner": "shop", "zeit": "…" }`.

### 4.2 `POST /tickets`

| Feld | Pflicht | Regel |
|---|---|---|
| `shop_ref` | ja | 1 bis 64 Zeichen `A-Z a-z 0-9 . _ : -`, eindeutig, z. B. `OP-2026-17` |
| `kunde.nummer` | ja | 1 bis 40 Zeichen `A-Z a-z 0-9 . _ -` |
| `kunde.name` | nein | höchstens 200 Zeichen |
| `kategorie` | ja | `admin_entscheidung` → `shop_admin_decision`, `bestellung` → `shop_order`, `kunde` → `shop_customer` |
| `prioritaet` | ja | `P1`, `P2`, `P3`, `P4`. P1 und P2 bleiben, P3 und P4 werden P3. |
| `betreff` | ja | 1 bis 200 Zeichen |
| `text` | ja | 1 bis 20 000 Zeichen |
| `bezug` | nein | `{ art, id, url? }`, z. B. `{ "art": "bestellung", "id": "B-77" }` |
| `fristhinweis` | nein | `YYYY-MM-DD`, wird Fälligkeit des Tickets |

Das Ticket bekommt Typ `request`, Quelle `api`, Status `open` und die Zuständigkeit `helpdesk@kmbcloud.at`. Der Text endet mit `Bezug: …` und `Shop-Referenz: …`. Die Antwort ist 201 mit dem Ticket (Abschnitt 4.8). Kommt dieselbe `shop_ref` noch einmal, auch gleichzeitig, entsteht kein zweites Ticket. Die Antwort ist dann 200 mit `neu: false`. Dafür sorgt der eindeutige Index `partner_ticket_ref_shop_ref_idx`.

### 4.3 `GET /tickets/{id}`

`{id}` ist die Ticket-ID wie `26-0091`. Ein Ticket ohne Shop-Bezug antwortet mit 404. Der Shop sieht keine anderen Tickets.

### 4.4 `GET /tickets?kunde={nummer}`

Alle Shop-Tickets dieses Kunden, älteste zuerst, als `{ "tickets": [ … ] }`.

### 4.5 `POST /tickets/{id}/kommentare`

Körper `{ "text": "…", "autor": "…" }`, `autor` optional. Der Text wird unten an die Bearbeitung (`working_markdown`) angehängt, mit der Überschrift „Shop, {autor}, {Datum Uhrzeit}“. Die Historie bekommt einen Eintrag. Ein geschlossenes Ticket antwortet mit 409. Die Antwort ist 201.

### 4.6 `PATCH /tickets/{id}`

Körper `{ "status": "erledigt" | "hinfaellig" | "offen", "kommentar": "…" }`, `kommentar` optional, höchstens 2000 Zeichen.

- `erledigt` und `hinfaellig` merken den Abschluss vor (`close_requested_at`), genau wie der Knopf Fertig. Der Kommentar wird an die Bearbeitung angehängt und wird Fazit, wenn noch keines da ist. Ohne Kommentar steht dort „Im Shop erledigt.“ bzw. „Im Shop hinfällig geworden.“. Der Worker schreibt an Werktagen um 23:00 Uhr das Archiv und setzt das Ticket dann auf geschlossen. Ein zweiter Aufruf ändert nichts.
- `offen` nimmt die Vormerkung zurück und öffnet ein inaktives oder abgelaufenes Ticket wieder. Ein **geschlossenes** Ticket bleibt geschlossen. Die Antwort ist dann 409, und der Shop legt ein neues Ticket an.

### 4.7 `DELETE /kunden/{nummer}`

Ersetzt den Melder aller Tickets dieses Kunden durch „Shop-Kunde (gelöscht)“ und die Kundennummer durch `geloescht`. Antwort `{ "tickets": n }`.

### 4.8 Antwortform eines Tickets

```json
{
  "ticket_id": "26-0091",
  "nummer": 412,
  "shop_ref": "OP-2026-17",
  "status": "offen",
  "prioritaet": "P2",
  "kategorie": "shop_admin_decision",
  "betreff": "Lieferant lehnt Bestellung B-77 ab",
  "link": "https://helpdesk.kmbcloud.at/mitarbeit/ticket/412",
  "erstellt": "2026-12-09T13:00:00.000Z",
  "geaendert": "2026-12-09T13:00:00.000Z",
  "geschlossen": null,
  "neu": true
}
```

| `status` | Bedeutung in KMBHelp |
|---|---|
| `offen` | Status `open` |
| `in_arbeit` | `in_progress`, `waiting_approval` oder `manual` |
| `inaktiv` | `inactive` |
| `abgelaufen` | `expired` (Fälligkeit überschritten) |
| `erledigt` | Abschluss vorgemerkt, Ticket noch nicht archiviert |
| `geschlossen` | `closed` |

Der `link` führt auf die Ticketseite für Mitarbeiter, nicht für Kunden.

### 4.9 Fehler

| Code | `error` | Bedeutung |
|---|---|---|
| 400 | `invalid_input` | Feld fehlt, falsches Format oder unbekanntes Feld |
| 401 | `invalid_signature` | Signatur falsch oder Zeit außerhalb von 300 Sekunden |
| 403 | `forbidden` | Adresse nicht in `PARTNER_SHOP_IP_ALLOWLIST` |
| 404 | `not_found` | kein Shop-Ticket mit dieser ID |
| 409 | `replayed` / `ticket_closed` | Nonce schon benutzt / Ticket geschlossen |
| 429 | `rate_limited` | mehr als 120 Anfragen pro Minute |
| 503 | `partner_not_configured` / `database_down` | Schlüssel fehlt / Datenbank nicht erreichbar |

Der Körper eines Fehlers ist `{ "error": "…", "message": { "de": "…", "en": "…" } }`.

## 5. Meldungen an den Shop

Der Worker ruft in jedem Durchlauf, etwa jede Minute, `runPartnerShop` auf. Ohne `PARTNER_SHOP_WEBHOOK_URL` oder ohne `PARTNER_SHOP_WEBHOOK_SECRET` mit mindestens 32 Zeichen tut er nichts, auch nicht sammeln.

**Sammeln:** Für jedes Shop-Ticket, das noch nicht als geschlossen gemeldet ist, vergleicht er den Status mit `partner_ticket_ref.last_state`. Außerdem sucht er Rückfragen der Mitarbeiter (Ereignis `question`, Knopf M auf der Ticketseite) nach `last_event_at`. Was sich geändert hat, kommt in `partner_outbox`. Danach werden `last_state` und `last_event_at` fortgeschrieben, in derselben Transaktion. Änderungen, die der Shop selbst gemacht hat (`PATCH`), setzen `last_state` sofort und werden daher nicht zurückgemeldet.

| Ereignis | Wann | `daten` |
|---|---|---|
| `ticket.status_geaendert` | neuer Status außer abgelaufen und geschlossen | `ticket_id`, `shop_ref`, `status`, `vorher`, `fazit`, `zeit` |
| `ticket.frist` | Status wird `abgelaufen` | wie oben |
| `ticket.geschlossen` | Status wird `geschlossen` | wie oben, `fazit` ist das Fazit |
| `ticket.antwort` | Rückfrage eines Mitarbeiters | `ticket_id`, `shop_ref`, `text`, `zeit` |

**Ausliefern:** höchstens 50 fällige Meldungen je Durchlauf, älteste zuerst, als `POST` an `PARTNER_SHOP_WEBHOOK_URL` mit dem Körper `{ "id", "event", "zeit", "daten" }` und den drei Signatur-Kopfzeilen. Zeitlimit 10 Sekunden. Eine Antwort 2xx gilt als angenommen. Sonst wartet der Worker 1, 2, 4, 8 … Minuten, höchstens 6 Stunden, und schreibt den Fehler in `error.log`. Die `id` bleibt bei jeder Wiederholung gleich, so erkennt der Shop doppelte Meldungen.

## 6. Datenbank

| Tabelle | Inhalt |
|---|---|
| `partner_ticket_ref` | `partner`, `shop_ref` (eindeutig je Partner), `ticket_id`, `customer_number`, `last_state`, `last_event_at` |
| `partner_nonce` | `partner`, `nonce` (Primärschlüssel), `seen_at` |
| `partner_outbox` | `event`, `payload`, `attempts`, `next_attempt_at`, `delivered_at`, `last_error` |

Die Migration `0019_partner_shop.sql` legt außerdem die Kategorien `shop_admin_decision`, `shop_order` und `shop_customer` in der Gruppe `shop` an, Kenntnis `procurement`. Die Gruppe heißt in der Liste „Shop“.

## 7. Einrichtung auf dem Server

1. Stand einspielen, dann `pnpm db:migrate` für Migration 0019.
2. In `/etc/kmbhelp/kmbhelp.env` eintragen:
   - `PARTNER_SHOP_SECRET`: mindestens 32 Zeichen, z. B. `openssl rand -base64 36`
   - `PARTNER_SHOP_WEBHOOK_SECRET`: ein zweiter, anderer Wert
   - `PARTNER_SHOP_IP_ALLOWLIST`: die Adresse, von der der Shop kommt
   - `PARTNER_SHOP_WEBHOOK_URL`: `https://konto.ppcshop.online/hooks/tickets`
3. Dieselben beiden Schlüssel im Shop hinterlegen. Sie stehen nie im Git, nie im Protokoll und nicht auf der Konfigurationsseite.
4. `pnpm peers:convert` ausführen, falls die Gegenstellen-Datei noch fehlt, dann API und Worker neu starten.
5. Probe: `GET /api/v1/partner/shop/health` vom Shop aus, signiert, muss `ok` liefern.

## 8. Tests

`apps/api/src/partner-shop.integration.test.ts` läuft gegen eine echte PostgreSQL-Datenbank (`DATABASE_URL`). Ohne Datenbank wird die Datei übersprungen. Die Schlüssel werden je Lauf zufällig erzeugt. Die Tests rufen die echte API über `app.inject` mit echten Signaturen auf. Den Shop spielt der Test selbst, die Meldungen an den Shop fängt ein Test-Double ab.

| Test | Prüft |
|---|---|
| 1 | Ticket anlegen, gleiche `shop_ref` noch einmal ergibt dasselbe Ticket |
| 2 | falsche Signatur 401, alte Zeit 401, wiederholte Nonce 409, fremde Adresse 403 |
| 3 | Kommentar, `PATCH erledigt` mit Fazit, zweiter `PATCH` ohne Wirkung, keine Rückmeldung an den Shop, `PATCH offen` |
| 4 | geschlossenes Ticket: `offen` und Kommentar ergeben 409 |
| 5 | Kundenliste und Löschen des Kundenbezugs |
| 6 | unbekanntes Feld (Mail des Kunden) 400, unbekanntes Ticket 404 |
| 7 | Rückfrage und Vormerkung im Helpdesk werden zu zwei Meldungen, Fehlversuch mit Wartezeit, Auslieferung mit gültiger Signatur |

**Was diese Tests nicht sind:** Sie sind kein Abnahmetest von Shop zu Helpdesk. Der Shop selbst ist noch nicht gebaut. Ein vollständiger Abnahmetest braucht den Shop-Client und den Testsimulator `ticket-sim` aus dem Shop-Plan (Kapitel 31). Dieser Ablauf ist der Abnahmetest:

1. Im Shop lehnt ein virtueller Lieferant eine Bestellung ab.
2. Der Shop legt einen offenen Punkt und über diese Schnittstelle ein Ticket an.
3. Ein Mitarbeiter stellt in KMBHelp eine Rückfrage. Der Shop erhält `ticket.antwort`.
4. Der Admin entscheidet im Shop. Der Shop sendet `PATCH erledigt`.
5. Der Worker archiviert und schließt das Ticket. Der Shop erhält `ticket.geschlossen`.

Dieser Ablauf ist erst nach dem Shop-Client möglich.
