# Plan: update all included libraries

Status: 20.12.2026, inventory against npm and `pnpm outdated -r`. Starting point: V 0.4.34 has already pulled the same major line to the current patch. This plan describes the **remainder** up to the respective newest state and the order. Implementation only after approval. The stack plan is in `docs/stack-bruch.md`.

No secrets, no client data in reports or commits.

## Inventory 20.12.2026

### Already current (no action except patch care)

| Package | State | Note |
|---|---|---|
| `fastify` | 5.12.10 | 6.x only alpha |
| `drizzle-orm` / `drizzle-kit` | 0.45.4 / 0.31.11 | npm latest |
| `argon2` | 0.45.3 | |
| `ldapts` | 9.3.6 | |
| `pg` / `@types/pg` | 8.23.1 | |
| `@simplewebauthn/server` / `browser` | 14.2.1 / 14.2.0 | |
| `react` / `react-dom` (web) | 19.3.1 | |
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
| `zod` 3 line | 3.25.76 | latest of the 3 line |

### Held back because a limit applies

| Package | Current | Newest | Limit |
|---|---|---|---|
| `zod` | 3.25.76 | 4.6.7 | Schema migration |
| `typescript` | 5.9.3 | 7.1.2 | Lint carries only `<6.1.0`; sensible target is 6.0.3 |
| `@types/node` | 22.20.8 | 26.6.12 | Runtime Node 22 |
| `expo` | 54.0.38 | 58.1.4 | SDK chain 55–58 |
| `expo-local-authentication` | 17.0.9 | 58.0.3 | follows the SDK |
| `expo-secure-store` | 15.0.8 | 58.0.4 | follows the SDK |
| `react` / `react-dom` (app) | 19.1.0 | 19.3.1 | Expo 54; SDK 58 pins 19.3.0 |
| `react-native` | 0.81.5 | 0.89.1 | Expo 58 pins 0.88, not npm latest |
| `react-native-web` | 0.21.4 | 0.22.0 | Expo 58 documents 0.21.0 |
| `pnpm` | 10.19.0 | 12.30.1 | `engines` `<11` |

Runtime and database, not npm packages: Node 22.23.4 on the workstation (line ends 30.04.2027), PostgreSQL 17 (patches until 17.12).

## Waves

Same rule as for the stack plan: one wave, one branch, typecheck + lint + tests + web build, then patch in `version.md`. Production (`apps/api`, `apps/web`, `apps/worker`, `packages/*`) before mobile and dev tools.

### U0 — Patch care (ongoing)

Monthly and before every server update: `pnpm security:report`, `pnpm outdated -r`, `pnpm audit`. Same major only. Keep the `cross-spawn` override as long as dependencies pull `<7.1.2`.

### U1 — Zod 4.6.7

Scope in the repo, without the nested working copy `KMBHelp/`:

- 16 files import `zod` (`packages/shared`, `packages/ai`, `packages/ppcseal`, `apps/api`)
- 79× `.strict()`
- several `z.string().uuid()` and `z.string().datetime()`
- 2× `.email()`
- no `z.record()`, no `errorMap` / `required_error` found

Steps:

1. Catalog `zod` to `^4.6.7`.
2. Work through the official guide https://zod.dev/v4/changelog. Codemod only as help, read the diff in full.
3. `.strict()` may remain for now (deprecated, still valid); check UUID strictness (`z.uuid()` vs. `z.guid()`), because ticket and staff IDs must still be accepted.
4. OpenAPI remains handwritten in `apps/api/src/openapi.ts` (3.0.3). Zod 4 does not change the document automatically.
5. Shared, API, AI, ppcseal tests. Public ticket responses still without body, reporter, comments.

Risk: stricter UUID check rejects previously valid IDs. Therefore keep or add UUID cases in the tests.

### U2 — TypeScript 6.0.3

See wave B in `docs/stack-bruch.md`. Target is 6.0.3, not 7.1.2.

### U3 — Node 26 and `@types/node` 26

See wave A. `@types/node` follows the runtime, not npm latest alone.

### U4 — Expo SDK by SDK

Official table SDK 58: React Native 0.88, React 19.3.0, react-native-web 0.21.0, Node at least 22.13. Therefore Node 26 before or with the SDK jump, not Node 22 until 2027.

Per SDK: `pnpm --filter @kmbhelp/mobile` dependencies with an `expo install --fix` equivalent via pnpm, `expo-doctor`, typecheck, Vitest. Read the changelog of each SDK. SDK 58: Strict TypeScript API, removed RN APIs, iOS scene lifecycle if native folders arise.

The app imports from `react-native` only `Pressable`, `ScrollView`, StyleSheet, `Text`, `TextInput`, `View`. No deep imports found. That lowers the risk of the Strict API, but does not replace the typecheck.

### U5 — pnpm 11/12

After Node 26. Lockfile and CI version together.

### U6 — PostgreSQL 18

Optional, own operations. Driver `pg` 8 remains.

## Acceptance per wave

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm --filter @kmbhelp/web build`
- `pnpm outdated -r` shows only deliberately held lines
- follow up `docs/sicherheitsreport.md` and `sicherheit/bewertungen.toml`
- `pnpm cra:evidence` after the server update
- Public pages still without ticket body

## What this plan does not do

It does not implement packages, does not merge, does not deploy. Fastify 6 alpha, TypeScript 7 and npm-latest of React Native without an Expo pin remain out.
