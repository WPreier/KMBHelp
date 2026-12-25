# ADR-001 — Stack

Status: decided. The implementing agent changes this only with a new ADR and rationale.

The architecture remains. The plan to lift the held versions (Node 22, TypeScript 5, Zod 3, Expo 54) is in [`docs/stack-bruch.md`](stack-bruch.md). Node 22 ends on 30.04.2027.

## Decision

| Layer | Choice | Not |
|---|---|---|
| Language | TypeScript, strict, ESM | PHP, C#, Java, mixed languages |
| Runtime | Node.js 22 LTS | |
| API and mail worker | Fastify 5 | NestJS (too much scaffold for this SME), Django |
| Web | React 19, Vite, React Router, static build | Next.js as a requirement (Node-only hosting makes Apache/nginx files harder) |
| Mobile | Expo (React Native), one codebase | two native projects, Flutter |
| Database | PostgreSQL 17 | MySQL, SQL Server, MongoDB, SQLite in production |
| SQL access | Drizzle ORM + SQL migrations in Git | Prisma |
| Validation | Zod, OpenAPI from that | handwritten DTOs |
| Staff auth | LDAPS against `MADC1.kmbcloud.at`, group `HelpdeskAdmins`, then passkey (WebAuthn) or TOTP | store passwords in the app, “trust the email” |
| Break-glass | one local admin, Argon2id, installation secret only | AD account as the only admin |
| Mail and calendar | Microsoft Graph, separate app registration | IMAP polling if the mailbox lives in M365 |
| AI | replaceable provider behind `packages/ai`, EU processing, no training on tickets | ticket text unfiltered to a US model |
| MCP | own package `apps/mcp`, speaks only the versioned HTTP API | direct access of MCP to the database |
| Reverse proxy | nginx or Apache, both configurations delivered. On `kmbhelp` SeDat stands in front; the built page is served by `kmbhelp-web`, because Seda 0.2.11 has no SPA fallback | Caddy as the only option |
| Process control | systemd on Linux | Docker as a production requirement |
| Packages | pnpm workspaces | npm nesting, Yarn |
| Tests | Vitest, Supertest, Playwright for the web UI | |

## Why TypeScript for Grok and Cursor

Grok and Cursor produce the most reliable diffs in TypeScript: one language for API, web, worker, MCP and the app, shared Zod types, no silent contract breaks between mail worker and web. Python would also be viable for AI evaluation, but would force a second ecosystem, second migrations and second reviews. That is the more expensive path for a firm SME.

## Why PostgreSQL

Required are relational data, a widely used system, Linux or Windows, and up to 100 accesses per second. Production and workstation use major version 17.

100 accesses per second are no special load for PostgreSQL. A single instance with a pool (on the order of 20 connections) and normal indexes lies above that, as long as no full-text search over attachments happens in the same transaction. PostgreSQL runs on Linux (production, server `kmbhelp.kmbcloud.at`) and on Windows (if an admin checks locally). JSONB holds raw AI decisions without a second database. German full text (`german`) is enough for FAQ and resolved tickets until a search service is really needed. That does not exist in Phase 1.

MariaDB would be possible. PostgreSQL is the more usual choice for new TypeScript projects, better documented by both agents.

## Why the web UI sits statically behind nginx and Apache

The domain pages are document-like and must sit on both web servers. Vite builds files to `apps/web/dist`. nginx and Apache serve them and proxy `/api/` to Fastify (`127.0.0.1:3000`). On `kmbhelp` SeDat terminates TLS. Seda 0.2.11 delivers unknown paths as 404 and has no SPA fallback, therefore `kmbhelp-web` serves the built page and returns `index.html` for `/anmelden` and the other React paths. SeDat sends the PROXY preamble; `kmbhelp-web` reads it and listens on `127.0.0.1:8005`. Port 8004 stays with Seda. Seda remains for the other sites. The same Node app serves API, OpenAPI and the worker entry. Apache is the alternative, not a second code path.

## Why Expo

One codebase for iOS and Android, camera access is not needed, local MFA via `expo-local-authentication` and secure storage via `expo-secure-store`. The app speaks only HTTPS against `https://helpdesk.kmbcloud.at`. Store builds run via EAS, not via a Linux server of the firm.

## What is deliberately not built

No problem-management board, no change advisory board with five roles, no CMDB suite. Devices, licenses, certificates and portals are simple tables with owner and expiry date.
