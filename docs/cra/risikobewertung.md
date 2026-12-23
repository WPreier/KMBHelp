# Cybersecurity-Risikobewertung — KMBHelp

Stand: 17.12.2026 · Verordnung (EU) 2024/2847 Art. 13 Abs. 3 · Produkt: KMBHelp

## Produkt und bestimmungsgemäße Verwendung

KMBHelp ist ein Helpdesk für eine Steuerberatungskanzlei: Tickets (Web, App, Mail), Staff-Anmeldung (AD + MFA), Wissensartikel, Dashboard, Partner-Shop-API. Betrieb hinter SeDat auf `kmbhelp`, sonst hinter nginx/Apache (`helpdesk.kmbcloud.at`), Daten in PostgreSQL.

**Zu schützende Vermögenswerte:** Ticketinhalte (können Mandantendaten enthalten), Sitzungen, AD-Anmeldedaten (nur transient), Graph-/KI-Zugänge, Shop-Partnergeheimnisse, Audit-/Aktivitätsprotokolle.

**Umgebung:** Vertrauenswürdiges Kanzlei-LAN; öffentliche Ticketliste ohne Beschreibung; Admin nur aus Freigabenetzen bzw. localhost-Socket.

## Wesentliche Risiken (Kurz)

| Risiko | Auswirkung | Gegenmaßnahmen (Stand) | Rest |
|---|---|---|---|
| Unbefugter Zugriff auf Tickettexte | Verschwiegenheit / DSGVO | Sitzung, CSRF, Rollen, Arbeitsliste erst nach Anmeldung | mittel |
| Credential-Diebstahl / Session-Hijacking | Admin-Zugriff | Argon2id, WebAuthn/TOTP, HttpOnly-Cookie, Rate-Limit | niedrig–mittel |
| Supply-Chain / bekannte CVEs in Abhängigkeiten | RCE / Datenabfluss | `pnpm security:report`, drizzle ≥ 0.45.4, CRA-Evidence | mittel |
| Manipulation von Auditnachweisen | fehlende Nachweisbarkeit | append-only Events; Seal für CRA-Artefakte | niedrig |
| KI/Mail-Abfluss | Daten an Drittanbieter | Maskierung, EU-/lokaler Ollama-Pfad, AVV-Pflicht | mittel |
| Shop-API-Missbrauch | Ticket-Spam / Statusfälschung | HMAC, Nonce, IP-Allowlist | niedrig |

## Anhang I — Anwendbarkeit

Alle Punkte Teil I Nr. 2 und Teil II gelten als **anwendbar**, weil KMBHelp vernetzt betrieben wird, Updates erhält und Komponenten Dritter einbindet. Keine Ausnahme „nicht vernetzt“.

Wie die Anforderungen umgesetzt werden, steht in [checkliste-anhang-i.md](checkliste-anhang-i.md). Die Bewertung wird bei Releases und bei wesentlichen Architekturänderungen fortgeschrieben.
