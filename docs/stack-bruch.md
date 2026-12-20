# Plan: Stack-Grenzen lösen

Stand: 20.12.2026, Fassung V 0.4.34. Dieser Text ist ein Plan, keine Umsetzung. Die Architektur in `docs/stack-entscheidung.md` bleibt: TypeScript, Fastify, React, Vite, Expo, PostgreSQL, Drizzle, Zod, systemd, nginx oder Apache. „Stack brechen“ heißt hier, die **Versionszäune** zu lösen, die ein vollständiges Bibliotheksupdate verhindern. Ein Produktwechsel (NestJS, Next.js, Prisma, Flutter, Caddy) ist nicht vorgesehen.

`PROMPT.md` erlaubt eine Neuverhandlung nur bei einem nachgewiesenen technischen Blocker. Der harte Blocker ist Node 22: Maintenance-LTS, Ende **30.04.2027**.

## Was den Stack heute festhält

| Zaun | Wo er steht | Wirkung |
|---|---|---|
| Node 22 | `package.json` `engines`, CI `node-version: 22`, ADR, `docs/installation-linux.md`, Konfigurationsprüfung `apps/api/src/configuration.ts` | `@types/node` bleibt 22. Node 22 endet am 30.04.2027. |
| TypeScript 5.9 | Katalog `pnpm-workspace.yaml` | Expo SDK 54 und der Versuch mit TypeScript 6 haben den Mobile-Typecheck gebrochen. `typescript-eslint` 8.76 trägt `>=4.8.4 <6.1.0`. TypeScript 7.1.2 hat keine stabile JS-API für ESLint. |
| Zod 3 | Katalog | 16 Quell-Dateien, 79× `.strict()`, UUID- und `datetime`-Prüfungen. Zod 4 ist eine Schema-Migration, keine Patchzeile. |
| Expo 54 | `apps/mobile/package.json` | Hält React Native 0.81.5 und React 19.1.0 in der App. SDK 58 bringt RN 0.88 und React 19.3.0. |
| pnpm 10 | `engines` `>=10 <11`, `packageManager` `pnpm@10.19.0`, CI | npm `latest` ist 12.30.1. |
| PostgreSQL 17 | ADR, Installation, Docker lokal | 17 bleibt bis 08.11.2029 unterstützt. 18.7 und 19.0 sind verfügbar, brauchen `pg_upgrade` oder Dump/Reload. |

Was **nicht** gebrochen werden muss, weil die Linie schon aktuell ist: Fastify 5.12.10 (Fastify 6 nur Alpha), Drizzle ORM 0.45.4, Vite 8.4.4, Vitest 5.1.2, ESLint 10.17.0, React 19.3.1 auf der Website.

## Reihenfolge

Jede Welle ist ein eigener Branch und ein eigener Patch in `version.md`. Die nächste Welle startet erst, wenn Typecheck, Lint, Tests und Web-Build grün sind.

### Welle A — Node 26, ohne die übrige Architektur

Ziel: Laufzeit = Active LTS. Node 26.15.1 ist seit 28.10.2026 Active LTS (Ende 30.04.2029). Node 24 ist nur Maintenance und lohnt den Zwischenschritt nicht.

1. ADR-002 schreiben: Laufzeit Node 26 LTS, Node 22 nur noch Übergang bis zum Serverwechsel.
2. Server `kmbhelp`: NodeSource `setup_26.x` bzw. Archiv `latest-v26.x`, `node -v` prüfen. systemd-Units unverändert lassen, bis Node steht.
3. `engines` auf `>=26 <27`, CI auf 26, `@types/node` Katalog auf 26.x.
4. Konfigurationsprüfung: erwartet 26, Text DE/EN.
5. `argon2` Native-Build unter Node 26, `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm typecheck`, `pnpm lint`.
6. `docs/installation-linux.md`, `ENTWICKLUNGSUMGEBUNG.md`, README, ConfigDefaults, `PROMPT.md`.

Abnahme: API und Worker starten unter Node 26, `/verwaltung/konfiguration` zeigt Node 26 als ok, Health bleibt grün.

Rückfall: Node 22 wieder installieren, Units neu starten. Datenbank bleibt.

### Welle B — TypeScript 6.0.3

Ziel: letzte Linie, die `typescript-eslint` 8 trägt (`<6.1.0`). TypeScript 7 bleibt gesperrt, bis typescript-eslint TS 7 ohne Nebeninstallation unterstützt.

1. Katalog `typescript` auf `^6.0.3`.
2. Typecheck aller Pakete, besonders `apps/mobile`. Wenn Expo 54 wieder `^5` verlangt, Welle B **nach** dem ersten Expo-Schritt (SDK 55+) legen.
3. Lint und Tests.

Kein Side-by-side `typescript@7` plus `@typescript/typescript6`, solange typescript-eslint 7 nicht trägt. Das wäre ein zweiter Compiler ohne Nutzen für den Lint.

### Welle C — Zod 4

Die ADR verlangt Zod, nicht Zod 3. Details stehen in `docs/bibliothek-update.md`.

### Welle D — Expo 54 → 55 → 56 → 57 → 58

Ein SDK pro Branch. Expo selbst verlangt das. Nach SDK 58: React Native 0.88, React 19.3.0 in der App, Strict TypeScript API. `react-native` 0.89 und `react-native-web` 0.22 nur, wenn das jeweilige SDK sie pinnt. npm `latest` allein reicht nicht.

Store-Konten der GmbH fehlen weiter. Die App wird mit Typecheck, Vitest und `expo-doctor` geprüft, nicht über einen Store-Upload.

### Welle E — pnpm 11, danach 12

Lockfile und `packageManager` mitziehen. CI `pnpm/action-setup` dieselbe Version. Erst nach Node 26, damit Corepack auf dem Server eine Linie hat.

### Welle F — PostgreSQL 18, optional 19

Kein Bibliotheksupdate. Eigener Betriebsauftrag: Backup, `pg_upgrade` oder Dump/Reload, Probe auf einer Kopie. PostgreSQL 17 bleibt gültig bis November 2029. 19.0 ist seit 19.11.2026 da; für die Kanzlei zuerst 18, 19 erst nach Betriebsprobe.

## Was bewusst bleibt

- Fastify 5, bis 6 stabil ist.
- TypeScript 7, bis Lint und Tooling ohne Zweitcompiler laufen.
- Drizzle statt Prisma, statischer Vite-Build statt Next.js, Expo statt zwei native Projekte.
- Öffentliche Tickets ohne Body, Melder und Kommentare.

## Freigabe

Wolfgang gibt jede Welle frei. Ohne ADR-002 bleibt Node 22. Ohne Mobile-Auftrag bleibt Expo 54. Die Umsetzung beginnt erst nach dieser Freigabe.
