# Shop interface

Status V 0.4.36, 20.12.2026. Co-author of this interface is Claude (Anthropic) via Claude Code, see `docs/hersteller.md`.

## 1. Purpose

The web shop of Penguin Power Communication (`ppcshop.online`) has no ticket management of its own. Everything that its administrator must decide becomes a ticket in KMBHelp. Examples are a supplier who rejects an order, a supplier without a reply within 24 hours, an incomplete approval or an undercut minimum stock. The decision is made in the shop. Afterwards the shop closes the ticket itself as done. The shop stores the ticket ID on every admin action and shows it as the link “IT-Ticket {ID}”.

The other side is described in the shop plan, chapter 11 (ticket interface) and chapter 48 (open points). This document and section 19 in `docs/schnittstellen.md` describe the same calls.

## 2. Overview

```
Shop  ── signierte HTTP-Anfrage ──▶  KMBHelp-API  /api/v1/partner/shop
                                        │
                                        ├─ ticket, ticket_event, ticket_history
                                        └─ partner_ticket_ref (shop_ref ↔ Ticket)

KMBHelp-Worker ── signierter Webhook ──▶  Shop  https://konto.ppcshop.online/hooks/tickets
   (liest partner_ticket_ref, schreibt partner_outbox, liefert aus)
```

| Part | File |
|---|---|
| Routes, signature, webhooks | `apps/api/src/partner-shop.ts` |
| Integration into the API | `apps/api/src/app.ts` (`registerPartnerShop`) |
| Integration into the worker | `apps/worker/src/index.ts` (`runPartnerShop` per run) |
| Tables | `packages/db/src/schema.ts`, migration `0019_partner_shop.sql` |
| Categories | `packages/db/src/catalog.ts`, group `shop` |
| Configuration | `packages/shared/src/config-fields.ts`, `.env.example`, `infra/kmbhelp.env.example` |
| Tests | `apps/api/src/partner-shop.integration.test.ts` |

## 3. Security

Every request to `/api/v1/partner/shop` goes through four checks in this order.

1. **Enabled:** The request key of the peer `shop` has at least 32 characters. As long as `/etc/kmbhelp/peers.json` is missing, that is `PARTNER_SHOP_SECRET`. Otherwise every request answers with 503 `partner_not_configured`.
2. **Address:** The sender address is in the allowlist of the same peer, previously `PARTNER_SHOP_IP_ALLOWLIST` (individual addresses or networks, comma-separated). Behind nginx `X-Real-IP` or `X-Forwarded-For` counts, but only if the connection comes from localhost or `API_HOST`. An empty list blocks everything. Otherwise the request answers with 403. The allowlist does not replace the signature.
3. **Volume:** at most 120 requests per minute per address, otherwise 429.
4. **Signature:** three headers.

| Header | Content |
|---|---|
| `X-PPC-Zeit` | Unix time in seconds. At most 300 seconds deviation. |
| `X-PPC-Nonce` | Random sequence, 16 to 128 characters from `A-Z a-z 0-9 _ -`. Every nonce is valid exactly once. |
| `X-PPC-Signatur` | HMAC-SHA-256 in lowercase hex |

The signature is formed over these five lines, separated by a line feed (`\n`) and without a line feed at the end:

```
METHODE            z. B. POST
PFAD MIT ABFRAGE   z. B. /api/v1/partner/shop/tickets?kunde=K-1001
ZEIT               der Wert aus X-PPC-Zeit
NONCE              der Wert aus X-PPC-Nonce
SHA256_HEX(KÖRPER) Hash des unveränderten Körpers; leerer Körper = Hash der leeren Zeichenfolge
```

A wrong or expired signature answers with 401. An already used nonce answers with 409. Nonces remain 24 hours in `partner_nonce` and are then deleted on the next request. Comparison of the signature runs in constant time.

Notifications to the shop are signed by the worker in the same way, but with the second key `PARTNER_SHOP_WEBHOOK_SECRET`. The path is then the path of the target address, that is `/hooks/tickets`. The two keys must be different so that an intercepted key opens only one direction.

**Data protection:** Email address and phone of the customer do not go into KMBHelp. The shop sends only the customer number and optionally a name. The reporter of the ticket is named “Shop-Kunde {nummer}”, therefore KMBHelp also sends no mail to the customer. `DELETE /kunden/{nummer}` removes the customer reference. The shop writes into `text` only what the admin needs for the decision.

## 4. Calls

Base: `https://helpdesk.kmbcloud.at/api/v1/partner/shop`. Bodies are JSON with `Content-Type: application/json`, at most 64 KB. Unknown fields are rejected with 400.

### 4.1 `GET /health`

Checks reachability and signature. Response `{ "status": "ok", "partner": "shop", "zeit": "…" }`.

### 4.2 `POST /tickets`

| Field | Required | Rule |
|---|---|---|
| `shop_ref` | yes | 1 to 64 characters `A-Z a-z 0-9 . _ : -`, unique, e.g. `OP-2026-17` |
| `kunde.nummer` | yes | 1 to 40 characters `A-Z a-z 0-9 . _ -` |
| `kunde.name` | no | at most 200 characters |
| `kategorie` | yes | `admin_entscheidung` → `shop_admin_decision`, `bestellung` → `shop_order`, `kunde` → `shop_customer` |
| `prioritaet` | yes | `P1`, `P2`, `P3`, `P4`. P1 and P2 remain, P3 and P4 become P3. |
| `betreff` | yes | 1 to 200 characters |
| `text` | yes | 1 to 20,000 characters |
| `bezug` | no | `{ art, id, url? }`, e.g. `{ "art": "bestellung", "id": "B-77" }` |
| `fristhinweis` | no | `YYYY-MM-DD`, becomes the due date of the ticket |

The ticket gets type `request`, source `api`, status `open` and responsibility `helpdesk@kmbcloud.at`. The text ends with `Bezug: …` and `Shop-Referenz: …`. The response is 201 with the ticket (section 4.8). If the same `shop_ref` comes again, including concurrently, no second ticket is created. The response is then 200 with `neu: false`. The unique index `partner_ticket_ref_shop_ref_idx` ensures that.

### 4.3 `GET /tickets/{id}`

`{id}` is the ticket ID such as `26-0091`. A ticket without a shop reference answers with 404. The shop sees no other tickets.

### 4.4 `GET /tickets?kunde={nummer}`

All shop tickets of this customer, oldest first, as `{ "tickets": [ … ] }`.

### 4.5 `POST /tickets/{id}/kommentare`

Body `{ "text": "…", "autor": "…" }`, `autor` optional. The text is appended at the bottom of the handling (`working_markdown`), with the heading “Shop, {autor}, {Datum Uhrzeit}”. The history gets an entry. A closed ticket answers with 409. The response is 201.

### 4.6 `PATCH /tickets/{id}`

Body `{ "status": "erledigt" | "hinfaellig" | "offen", "kommentar": "…" }`, `kommentar` optional, at most 2000 characters.

- `erledigt` and `hinfaellig` mark completion in advance (`close_requested_at`), exactly like the Fertig button. The comment is appended to the handling and becomes Fazit if none is there yet. Without a comment it says “Im Shop erledigt.” or “Im Shop hinfällig geworden.”. On weekdays at 23:00 the worker writes the archive and then sets the ticket to closed. A second call changes nothing.
- `offen` withdraws the marking and reopens an inactive or expired ticket. A **closed** ticket stays closed. The response is then 409, and the shop creates a new ticket.

### 4.7 `DELETE /kunden/{nummer}`

Replaces the reporter of all tickets of this customer with “Shop-Kunde (gelöscht)” and the customer number with `geloescht`. Response `{ "tickets": n }`.

### 4.8 Response form of a ticket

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

| `status` | Meaning in KMBHelp |
|---|---|
| `offen` | Status `open` |
| `in_arbeit` | `in_progress`, `waiting_approval` or `manual` |
| `inaktiv` | `inactive` |
| `abgelaufen` | `expired` (due date exceeded) |
| `erledigt` | Close marked in advance, ticket not yet archived |
| `geschlossen` | `closed` |

The `link` leads to the ticket page for staff, not for customers.

### 4.9 Errors

| Code | `error` | Meaning |
|---|---|---|
| 400 | `invalid_input` | Field missing, wrong format or unknown field |
| 401 | `invalid_signature` | Signature wrong or time outside 300 seconds |
| 403 | `forbidden` | Address not in `PARTNER_SHOP_IP_ALLOWLIST` |
| 404 | `not_found` | no shop ticket with this ID |
| 409 | `replayed` / `ticket_closed` | Nonce already used / ticket closed |
| 429 | `rate_limited` | more than 120 requests per minute |
| 503 | `partner_not_configured` / `database_down` | Key missing / database unreachable |

The body of an error is `{ "error": "…", "message": { "de": "…", "en": "…" } }`.

## 5. Notifications to the shop

The worker calls `runPartnerShop` on every run, about every minute. Without `PARTNER_SHOP_WEBHOOK_URL` or without `PARTNER_SHOP_WEBHOOK_SECRET` of at least 32 characters it does nothing, not even collect.

**Collect:** For every shop ticket that is not yet reported as closed, it compares the status with `partner_ticket_ref.last_state`. It also looks for follow-up questions of staff (event `question`, M button on the ticket page) after `last_event_at`. What has changed goes into `partner_outbox`. Then `last_state` and `last_event_at` are advanced, in the same transaction. Changes that the shop itself made (`PATCH`) set `last_state` immediately and are therefore not reported back.

| Event | When | `daten` |
|---|---|---|
| `ticket.status_geaendert` | new status except expired and closed | `ticket_id`, `shop_ref`, `status`, `vorher`, `fazit`, `zeit` |
| `ticket.frist` | status becomes `abgelaufen` | as above |
| `ticket.geschlossen` | status becomes `geschlossen` | as above, `fazit` is the Fazit |
| `ticket.antwort` | follow-up question of a staff member | `ticket_id`, `shop_ref`, `text`, `zeit` |

**Deliver:** at most 50 due notifications per run, oldest first, as `POST` to `PARTNER_SHOP_WEBHOOK_URL` with the body `{ "id", "event", "zeit", "daten" }` and the three signature headers. Timeout 10 seconds. A 2xx response counts as accepted. Otherwise the worker waits 1, 2, 4, 8 … minutes, at most 6 hours, and writes the error to `error.log`. The `id` remains the same on every retry, so the shop recognizes duplicate notifications.

## 6. Database

| Table | Content |
|---|---|
| `partner_ticket_ref` | `partner`, `shop_ref` (unique per partner), `ticket_id`, `customer_number`, `last_state`, `last_event_at` |
| `partner_nonce` | `partner`, `nonce` (primary key), `seen_at` |
| `partner_outbox` | `event`, `payload`, `attempts`, `next_attempt_at`, `delivered_at`, `last_error` |

Migration `0019_partner_shop.sql` additionally creates the categories `shop_admin_decision`, `shop_order` and `shop_customer` in the group `shop`, skill `procurement`. The group is named “Shop” in the list.

## 7. Setup on the server

1. Deploy the state, then `pnpm db:migrate` for migration 0019.
2. Enter in `/etc/kmbhelp/kmbhelp.env`:
   - `PARTNER_SHOP_SECRET`: at least 32 characters, e.g. `openssl rand -base64 36`
   - `PARTNER_SHOP_WEBHOOK_SECRET`: a second, different value
   - `PARTNER_SHOP_IP_ALLOWLIST`: the address from which the shop comes
   - `PARTNER_SHOP_WEBHOOK_URL`: `https://konto.ppcshop.online/hooks/tickets`
3. Store the same two keys in the shop. They are never in Git, never in the log and not on the configuration page.
4. Run `pnpm peers:convert` if the peers file is still missing, then restart API and worker.
5. Trial: `GET /api/v1/partner/shop/health` from the shop, signed, must return `ok`.

## 8. Tests

`apps/api/src/partner-shop.integration.test.ts` runs against a real PostgreSQL database (`DATABASE_URL`). Without a database the file is skipped. The keys are generated randomly per run. The tests call the real API via `app.inject` with real signatures. The test plays the shop itself; notifications to the shop are caught by a test double.

| Test | Checks |
|---|---|
| 1 | Create ticket, same `shop_ref` again yields the same ticket |
| 2 | wrong signature 401, old time 401, repeated nonce 409, foreign address 403 |
| 3 | Comment, `PATCH erledigt` with Fazit, second `PATCH` without effect, no report back to the shop, `PATCH offen` |
| 4 | closed ticket: `offen` and comment yield 409 |
| 5 | Customer list and deletion of the customer reference |
| 6 | unknown field (customer mail) 400, unknown ticket 404 |
| 7 | Follow-up question and marking in the helpdesk become two notifications, failed attempt with wait, delivery with a valid signature |

**What these tests are not:** They are not an acceptance test from shop to helpdesk. The shop itself is not yet built. A complete acceptance test needs the shop client and the test simulator `ticket-sim` from the shop plan (chapter 31). This flow is the acceptance test:

1. In the shop a virtual supplier rejects an order.
2. The shop creates an open item and via this interface a ticket.
3. A staff member asks a follow-up question in KMBHelp. The shop receives `ticket.antwort`.
4. The admin decides in the shop. The shop sends `PATCH erledigt`.
5. The worker archives and closes the ticket. The shop receives `ticket.geschlossen`.

This flow is possible only after the shop client.
