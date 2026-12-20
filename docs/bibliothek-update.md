# Plan: alle eingebundenen Bibliotheken aktualisieren

Stand: 20.12.2026, Inventur gegen npm und `pnpm outdated -r`. Ausgangslage: V 0.4.34 hat die gleiche Major-Linie bereits auf den aktuellen Patch gezogen. Dieser Plan beschreibt den **Rest** bis zum jeweils neuesten Stand und die Reihenfolge. Umsetzung erst nach Freigabe. Der Stack-Plan steht in `docs/stack-bruch.md`.

Keine Geheimnisse, keine Mandantendaten in Berichten oder Commits.

## Inventur 20.12.2026

### Schon aktuell (kein Handlungsbedarf außer Patchpflege)

| Paket | Stand | Hinweis |
|---|---|---|
| `fastify` | 5.12.10 | 6.x nur Alpha |
| `drizzle-orm` / `drizzle-kit` | 0.45.4 / 0.31.11 | npm latest |
| `argon2` | 0.45.3 | |
| `ldapts` | 9.3.6 | |
| `pg` / `@types/pg` | 8.23.1 | |
| `@simplewebauthn/server` / `browser` | 14.2.1 / 14.2.0 | |
| `react` / `react-dom` (Web) | 19.3.1 | |
| `react-router-dom` | 7.18.8 | |
| `vite` / `@vitejs/plugin-react` | 8.4.4 / 6.3.1 | |
| `vitest` | 5.1.2 | |
| `eslint` / `@eslint/js` | 10.17.0 / 10.0.1 | |
| `typescript-eslint` | 8.76.0 | Peer TypeScript `<6.1.0` |
| `prettier` | 3.10.3 | |
| `tsx` | 4.23.16 | |
| `@playwright/test` | 1.66.1 | |
| `jsdom` | 31.3.0 | |
| `supertest` | 7.3.2 | |
| `qrcode` | 1.5.4 | |
| `@testing-library/react` | 16.3.3 | |
| `zod` 3-Linie | 3.25.76 | latest der 3er-Linie |

### Zurückgehalten, weil eine Grenze greift

| Paket | Ist | Neueste | Grenze |
|---|---|---|---|
| `zod` | 3.25.76 | 4.6.7 | Schema-Migration |
| `typescript` | 5.9.3 | 7.1.2 | Lint trägt nur `<6.1.0`; sinnvolles Ziel ist 6.0.3 |
| `@types/node` | 22.20.8 | 26.6.12 | Laufzeit Node 22 |
| `expo` | 54.0.38 | 58.1.4 | SDK-Kette 55–58 |
| `expo-local-authentication` | 17.0.9 | 58.0.3 | folgt dem SDK |
| `expo-secure-store` | 15.0.8 | 58.0.4 | folgt dem SDK |
| `react` / `react-dom` (App) | 19.1.0 | 19.3.1 | Expo 54; SDK 58 pinnt 19.3.0 |
| `react-native` | 0.81.5 | 0.89.1 | Expo 58 pinnt 0.88, nicht npm latest |
| `react-native-web` | 0.21.4 | 0.22.0 | Expo 58 dokumentiert 0.21.0 |
| `pnpm` | 10.19.0 | 12.30.1 | `engines` `<11` |

Laufzeit und Datenbank, keine npm-Pakete: Node 22.23.4 auf dem Arbeitsplatz (Linie endet 30.04.2027), PostgreSQL 17 (Patches bis 17.12).

## Wellen

Gleiche Regel wie beim Stack-Plan: eine Welle, ein Branch, Typecheck + Lint + Tests + Web-Build, dann Patch in `version.md`. Produktion (`apps/api`, `apps/web`, `apps/worker`, `packages/*`) vor Mobile und Dev-Tools.

### U0 — Patchpflege (laufend)

Monatlich und vor jedem Server-Update: `pnpm security:report`, `pnpm outdated -r`, `pnpm audit`. Nur gleiche Major. `cross-spawn`-Override behalten, solange Abhängigkeiten `<7.1.2` ziehen.

### U1 — Zod 4.6.7

Umfang im Repo, ohne die verschachtelte Arbeitskopie `KMBHelp/`:

- 16 Dateien importieren `zod` (`packages/shared`, `packages/ai`, `packages/ppcseal`, `apps/api`)
- 79× `.strict()`
- mehrere `z.string().uuid()` und `z.string().datetime()`
- 2× `.email()`
- kein `z.record()`, kein `errorMap` / `required_error` gefunden

Schritte:

1. Katalog `zod` auf `^4.6.7`.
2. Offiziellen Leitfaden https://zod.dev/v4/changelog abarbeiten. Codemod nur als Hilfe, Diff vollständig lesen.
3. `.strict()` darf vorerst bleiben (deprecated, noch gültig); UUID-Strenge prüfen (`z.uuid()` vs. `z.guid()`), weil Ticket- und Staff-IDs weiter angenommen werden müssen.
4. OpenAPI bleibt handgeschrieben in `apps/api/src/openapi.ts` (3.0.3). Zod 4 ändert das Dokument nicht automatisch.
5. Shared-, API-, AI-, ppcseal-Tests. Öffentliche Ticket-Antworten weiter ohne Body, Melder, Kommentare.

Risiko: strengere UUID-Prüfung lehnt bisher gültige IDs ab. Deshalb UUID-Fälle in den Tests belassen bzw. ergänzen.

### U2 — TypeScript 6.0.3

Siehe Welle B in `docs/stack-bruch.md`. Ziel ist 6.0.3, nicht 7.1.2.

### U3 — Node 26 und `@types/node` 26

Siehe Welle A. `@types/node` folgt der Laufzeit, nicht npm latest allein.

### U4 — Expo SDK für SDK

Offizielle Tabelle SDK 58: React Native 0.88, React 19.3.0, react-native-web 0.21.0, Node mindestens 22.13. Deshalb Node 26 vor oder mit dem SDK-Sprung, nicht Node 22 bis 2027.

Pro SDK: `pnpm --filter @kmbhelp/mobile` Abhängigkeiten mit `expo install --fix`-Äquivalent über pnpm, `expo-doctor`, Typecheck, Vitest. Changelog jedes SDK lesen. SDK 58: Strict TypeScript API, entfernte RN-APIs, iOS-Scene-Lifecycle falls native Ordner entstehen.

Die App importiert aus `react-native` nur `Pressable`, `ScrollView`, StyleSheet, `Text`, `TextInput`, `View`. Keine Deep-Imports gefunden. Das senkt das Risiko der Strict-API, ersetzt aber nicht den Typecheck.

### U5 — pnpm 11/12

Nach Node 26. Lockfile- und CI-Version gemeinsam.

### U6 — PostgreSQL 18

Optional, eigener Betrieb. Treiber `pg` 8 bleibt.

## Abnahme je Welle

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm --filter @kmbhelp/web build`
- `pnpm outdated -r` zeigt nur noch bewusst gehaltene Zeilen
- `docs/sicherheitsreport.md` und `sicherheit/bewertungen.toml` nachziehen
- `pnpm cra:evidence` nach dem Server-Update
- Öffentliche Seiten weiter ohne Ticket-Body

## Was dieser Plan nicht tut

Er setzt keine Pakete um, merged nicht, deployed nicht. Fastify 6 Alpha, TypeScript 7 und npm-latest von React Native ohne Expo-Pin bleiben draußen.
