# Plan: lift stack limits

Status: 20.12.2026, release V 0.4.34. This text is a plan, not an implementation. The architecture in `docs/stack-entscheidung.md` remains: TypeScript, Fastify, React, Vite, Expo, PostgreSQL, Drizzle, Zod, systemd, nginx or Apache. “Breaking the stack” here means lifting the **version fences** that prevent a complete library update. A product change (NestJS, Next.js, Prisma, Flutter, Caddy) is not intended.

`PROMPT.md` allows renegotiation only for a demonstrated technical blocker. The hard blocker is Node 22: Maintenance LTS, end **30.04.2027**.

## What holds the stack today

| Fence | Where it stands | Effect |
|---|---|---|
| Node 22 | `package.json` `engines`, CI `node-version: 22`, ADR, `docs/installation-linux.md`, configuration check `apps/api/src/configuration.ts` | `@types/node` remains 22. Node 22 ends on 30.04.2027. |
| TypeScript 5.9 | Catalog `pnpm-workspace.yaml` | Expo SDK 54 and the attempt with TypeScript 6 broke the mobile typecheck. `typescript-eslint` 8.76 carries `>=4.8.4 <6.1.0`. TypeScript 7.1.2 has no stable JS API for ESLint. |
| Zod 3 | Catalog | 16 source files, 79× `.strict()`, UUID and `datetime` checks. Zod 4 is a schema migration, not a patch line. |
| Expo 54 | `apps/mobile/package.json` | Holds React Native 0.81.5 and React 19.1.0 in the app. SDK 58 brings RN 0.88 and React 19.3.0. |
| pnpm 10 | `engines` `>=10 <11`, `packageManager` `pnpm@10.19.0`, CI | npm `latest` is 12.30.1. |
| PostgreSQL 17 | ADR, installation, Docker locally | 17 remains supported until 08.11.2029. 18.7 and 19.0 are available, need `pg_upgrade` or dump/reload. |

What does **not** need to be broken, because the line is already current: Fastify 5.12.10 (Fastify 6 only alpha), Drizzle ORM 0.45.4, Vite 8.4.4, Vitest 5.1.2, ESLint 10.17.0, React 19.3.1 on the website.

## Order

Each wave is its own branch and its own patch in `version.md`. The next wave starts only when typecheck, lint, tests and web build are green.

### Wave A — Node 26, without the rest of the architecture

Goal: runtime = Active LTS. Node 26.15.1 has been Active LTS since 28.10.2026 (end 30.04.2029). Node 24 is only Maintenance and does not justify the intermediate step.

1. Write ADR-002: runtime Node 26 LTS, Node 22 only as a transition until the server change.
2. Server `kmbhelp`: NodeSource `setup_26.x` or archive `latest-v26.x`, check `node -v`. Leave systemd units unchanged until Node is in place.
3. `engines` to `>=26 <27`, CI to 26, `@types/node` catalog to 26.x.
4. Configuration check: expects 26, text DE/EN.
5. `argon2` native build under Node 26, `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm typecheck`, `pnpm lint`.
6. `docs/installation-linux.md`, `ENTWICKLUNGSUMGEBUNG.md`, README, ConfigDefaults, `PROMPT.md`.

Acceptance: API and worker start under Node 26, `/verwaltung/konfiguration` shows Node 26 as ok, health remains green.

Rollback: reinstall Node 22, restart units. Database remains.

### Wave B — TypeScript 6.0.3

Goal: last line that `typescript-eslint` 8 carries (`<6.1.0`). TypeScript 7 remains locked until typescript-eslint supports TS 7 without a side installation.

1. Catalog `typescript` to `^6.0.3`.
2. Typecheck of all packages, especially `apps/mobile`. If Expo 54 again requires `^5`, place wave B **after** the first Expo step (SDK 55+).
3. Lint and tests.

No side-by-side `typescript@7` plus `@typescript/typescript6` as long as typescript-eslint does not carry 7. That would be a second compiler without benefit for lint.

### Wave C — Zod 4

The ADR requires Zod, not Zod 3. Details are in `docs/bibliothek-update.md`.

### Wave D — Expo 54 → 55 → 56 → 57 → 58

One SDK per branch. Expo itself requires that. After SDK 58: React Native 0.88, React 19.3.0 in the app, Strict TypeScript API. `react-native` 0.89 and `react-native-web` 0.22 only if the respective SDK pins them. npm `latest` alone is not enough.

Store accounts of the GmbH are still missing. The app is checked with typecheck, Vitest and `expo-doctor`, not via a store upload.

### Wave E — pnpm 11, then 12

Pull lockfile and `packageManager` along. CI `pnpm/action-setup` the same version. Only after Node 26, so that Corepack on the server has one line.

### Wave F — PostgreSQL 18, optionally 19

Not a library update. Own operations assignment: backup, `pg_upgrade` or dump/reload, trial on a copy. PostgreSQL 17 remains valid until November 2029. 19.0 has been available since 19.11.2026; for the firm first 18, 19 only after an operations trial.

## What deliberately remains

- Fastify 5, until 6 is stable.
- TypeScript 7, until lint and tooling run without a second compiler.
- Drizzle instead of Prisma, static Vite build instead of Next.js, Expo instead of two native projects.
- Public tickets without body, reporter and comments.

## Approval

Wolfgang approves every wave. Without ADR-002 Node 22 remains. Without a mobile assignment Expo 54 remains. Implementation begins only after this approval.
