# Sicherheitsreport und Krypto-Migration

Diese Seite beschreibt, welche kryptografischen Verfahren KMBHelp selbst nutzt, wo RSA und ECDSA noch vorkommen, wie der Migrationspfad aussieht, und wie jederzeit ein Report über eigenen Code und Abhängigkeiten entsteht. Verbindliche Regeln bleiben in `docs/sicherheit.md`. Das laufende Sicherheitsbild steht in `docs/nachtwache.md`.

## Report erzeugen

Am Arbeitsplatz, im Projektroot:

```bash
pnpm security:report
```

Das Skript `scripts/security-report.mjs` schreibt:

1. Inventar der eigenen Algorithmen und Bibliotheken
2. `pnpm audit` (JSON und Kurzfassung)
3. `pnpm outdated -r` (Kurzfassung)
4. eine Markdown-Datei unter `%LOCALAPPDATA%\kmbhelp\security-reports\` (Windows) bzw. `/var/lib/kmbhelp/security-reports/` wenn dort schreibbar, sonst `./security-reports/`

Die Report-Dateien gehören nicht ins Git (siehe `.gitignore`). Für die Kanzlei reicht die erzeugte Markdown-Datei plus die festen Abschnitte in dieser Dokumentation.

Zusätzlich, ohne Skript:

```bash
pnpm audit
pnpm outdated -r
```

## Eigenes Krypto-Inventar (Stand der Prüfung)

| Stelle | Verfahren | Bewertung | Hinweis |
|---|---|---|---|
| Lokales Admin-Passwort `apps/api/src/passwords.ts` | Argon2id (memory 19456, time 2, parallelism 1) | aktuell | Behalten. Parameter nur nach Lasttest erhöhen. |
| TOTP `apps/api/src/totp.ts` | Neue Geheimnisse HMAC-**SHA-256**; Prüfung akzeptiert SHA-256 und SHA-1, 6 Stellen, 30 s | Übergang | Bestehende SHA-1-Einträge bleiben gültig, bis der Nutzer den QR-Code neu scannt. |
| TOTP-Geheimnis at rest | AES-256-GCM, Schlüssel = SHA-256(`SESSION_SECRET`) | gut, verbesserbar | Schlüsselableitung später auf HKDF-SHA-256 umstellen (ohne Formatbruch der Ciphertexte mit Versionsbyte). |
| Passkey WebAuthn `@simplewebauthn/*` | Authenticator wählt u. a. **ES256** (ECDSA P-256), **RS256** (RSA), **Ed25519** | gemischt | Registrierung bevorzugt Ed25519, dann ES256, dann RS256. Siehe Migrationspfad. |
| Token-/Eingabe-Hashes | SHA-256 | ok | Nur Fingerabdruck, kein Passwort-Ersatz. |
| Shop-Partner API | HMAC-SHA-256 (Anfrage + Webhook) | aktuell | Kein RSA; Schlüssel getrennt (`PARTNER_SHOP_SECRET` / `PARTNER_SHOP_WEBHOOK_SECRET`). |
| CRA-Versiegelung | HMAC-SHA-256 an `ppc-sealservice` (`@kmbhelp/ppcseal`) | aktuell | Nur Hashes; siehe `docs/cra/versiegelung.md`. |
| Zufall | `node:crypto` `randomBytes` | ok | |
| LDAPS | TLS des Node-/OpenSSL-Stacks + CA-Datei `madc1.crt` | abhängig vom Host | Zertifikat des Domänencontrollers kann noch RSA sein; das steuert die Domäne, nicht KMBHelp-Code. |
| HTTPS vor der App | Auf `kmbhelp` SeDat mit dem Zertifikat aus secure-acme-dns; sonst nginx/Apache + `/etc/kmbhelp/tls/` | abhängig vom Host | SeDat-Zertifikat braucht SAN `helpdesk.kmbcloud.at`. Die API terminiert kein TLS. Vorlagen nginx/Apache: TLS 1.2/1.3. |
| SSH-Deploy | Ed25519-Schlüssel (Betrieb) | aktuell | Kein RSA-SSH-Key für den Helpdesk-Betrieb vorsehen. |

**Nicht im Anwendungscode:** eigene RSA-Verschlüsselung, eigene ECDSA-Signaturen, MD5, DES, 3DES, RC4.

## RSA und ECDSA — Migrationspfad

### 1. WebAuthn / Passkeys (RSA RS256, ECDSA ES256)

Heute akzeptiert die Bibliothek übliche Authenticator-Algorithmen. Viele Platform-Authenticatoren liefern ES256; ältere und einige Security-Keys liefern RS256 (RSA). Ed25519 ist der bevorzugte klassische Nachfolger ohne RSA.

**Pfad:**

1. **Sofort (Code):** Bei der Registrierung `supportedAlgorithmIDs` in der Reihenfolge **-8 (Ed25519), -7 (ES256), -257 (RS256)** setzen. Neue Passkeys bevorzugen Ed25519/ES256; bestehende RS256-Credentials bleiben gültig.
2. **Betrieb:** Neue Geräte mit Windows Hello / aktuelle Authenticatoren anlegen; alte Passkeys nach und nach neu registrieren (MFA-Reset durch lokalen Admin).
3. **Später (Post-Quantum):** Sobald WebAuthn/CTAP und `@simplewebauthn` standardisierte PQ-Algorithmen (z. B. ML-DSA) anbieten, diese **vor** ES256/RS256 einreihen, Dual-Stack eine Übergangsphase, dann RS256 und schwache ECDSA-Kurven aus der Allowlist streichen. Bis dahin kein selbstgebautes PQ-Protokoll.

### 2. TOTP mit HMAC-SHA-1

Authenticator-Apps und `otpauth://`-URLs erwarten standardmäßig SHA-1. Das ist nicht dasselbe wie RSA-Signaturen, aber langfristig unerwünscht.

**Pfad:**

1. Bestehende Geheimnisse bleiben prüfbar: die API testet SHA-256 und SHA-1.
2. Neue Secrets tragen `algorithm=SHA256` in der `otpauth`-URI und HMAC-SHA-256 auf dem Server.
3. Wer noch SHA-1 nutzt, scannt den QR-Code nach einem MFA-Reset neu. SHA-1 wird abgeschaltet, wenn keine alten Einträge mehr da sind.

### 3. TLS-Zertifikate (oft noch RSA)

Serverzertifikate von Let's Encrypt können RSA oder ECDSA sein. Der Anwendungscode signiert nicht mit RSA; der Webserver schon bei der TLS-Handshake-Zertifikatskette.

**Pfad:**

1. nginx/Apache-Vorlage: nur TLS 1.2 und 1.3, moderne Cipher (ECDHE, AEAD); siehe `infra/nginx/helpdesk.conf`.
2. Bei Certbot/Intern-CA ECDSA P-256 oder Ed25519-Zertifikat bevorzugen, sobald alle Clients das können.
3. RSA-Zertifikate nur noch als Übergang, Dokumentation im Betrieb.

### 4. Domänencontroller-Zertifikat (LDAPS)

Bleibt Sache der Domäne. KMBHelp prüft nur Gültigkeit und Kette. Migration auf modernere Zertifikate dort, nicht in dieser App.

## Abhängigkeiten — Pflege und Report

Produktionsnahe Direktabhängigkeiten (Auszug):

| Paket | Rolle | Pflege / Richtung |
|---|---|---|
| `argon2` | Passwort-Hash | 0.45.3 (aktuell) |
| `@simplewebauthn/server` / `browser` | Passkeys | 14.2.x |
| `fastify` | API | 5.12.10 |
| `drizzle-orm` | SQL | ≥ 0.45.4 (Identifier-Injection behoben) |
| `zod` | Validierung | 3.25.76 bewusst; Zod 4 ist Major-Migration |
| `ldapts` | LDAPS | 9.3.6 |
| `pg` | PostgreSQL-Treiber | 8.23.1 |
| `expo` / React Native | Mobile | SDK 54 mit 54.0.38 / RN 0.81.5; SDK 55–58 getrennt planen |
| `vite` / `vitest` / `eslint` | Web-Build und Entwicklung | Vite 8.4.4, Vitest 5.1.2, ESLint 10.17.0 |

Viele `pnpm audit`-Treffer hängen an **Expo-Toolchain** (`tar`, `ws`, `postcss`, `node-forge`). Für den Sicherheitsreport der **Produktion** zuerst Direktabhängigkeiten von `apps/api`, `apps/web`, `apps/worker`, `packages/*` bewerten; Mobile und Dev gesondert ausweisen.

### Bibliotheksstand 20.12.2026

Direktabhängigkeiten sind auf den neuesten Stand derselben Major-Linie gezogen, soweit Typcheck, Tests und der festgelegte Stack das zulassen. Der Plan für die gehaltenen Majors steht in `docs/bibliothek-update.md`, die zu lösenden Versionszäune in `docs/stack-bruch.md`.

| Linie | Stand | Grund |
|---|---|---|
| Zod 3 | 3.25.76 | Zod 4 ändert Schema-APIs; Migration eigener Auftrag |
| TypeScript | 5.9.3 | Expo SDK 54 verlangt `^5`; typescript-eslint 8 trägt TypeScript 7 noch nicht |
| `@types/node` | 22.20.8 | Laufzeit ist Node 22 |
| Expo / React Native | 54 / 0.81.5 | SDK-Sprung 55–58 ist ein eigener Mobile-Auftrag |
| React in der App | 19.1.0 | von Expo SDK 54 festgehalten; die Website nutzt 19.3.1 |

`pnpm.overrides` in der Root-`package.json` hebt `cross-spawn` auf mindestens 7.1.2 (Advisory GHSA-ghv9-86vm-4v8m). ESLint 10 verlangt `tsconfigRootDir` und meldet nutzlose Vorbelegungen (`no-useless-assignment`).

## Empfohlene Sofortmaßnahmen (nach diesem Prüfstand)

1. ~~`drizzle-orm` auf eine freigegebene Version ≥ 0.45.2 anheben und Tests laufen lassen.~~ Erledigt: `drizzle-orm` ^0.45.4 in `apps/api` und `packages/db`.
2. ~~`@simplewebauthn/*` auf den aktuellen 14.x-Patch.~~ Erledigt: Server 14.2.1, Browser 14.2.0.
3. ~~WebAuthn-Algorithmusreihenfolge Ed25519 → ES256 → RS256 im Code setzen.~~ Erledigt in `apps/api/src/phase3.ts`.
4. ~~nginx/Apache-Vorlage um TLS 1.2/1.3 und moderne Cipher ergänzen.~~ Erledigt in `infra/nginx/helpdesk.conf` und `infra/apache/helpdesk.conf` (Server-Reload nach Deploy).
5. `pnpm security:report` in den Betriebskalender (z. B. monatlich) und vor jedem Server-Update.

## Was der Report nicht ersetzt

Kein Ersatz für Penetrationstest, AVV der KI-Anbieter oder die organisatorischen Punkte in `docs/sicherheit.md`. Keine Mandantendaten und keine Geheimnisse in den Report-Dateien.
