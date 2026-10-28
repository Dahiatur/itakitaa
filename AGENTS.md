# AGENTS.md — itakitaa

Read `/docs/HANDOFF.md` and `/docs/PROGRESS.md` first in every session.

## Stack

- Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS.
- Prisma + Supabase Postgres.
- NextAuth (Credentials, JWT sessions) with a DB user check on protected actions.
- Pusher Channels for chat (polling fallback in dev).
- Cloudflare R2 via presigned POST (local disk fallback in dev).
- Resend for email (console provider in dev).
- Vercel hosting + Vercel Cron.
- Vitest 5 for unit/integration tests on Node 22.12+.

No Express. No Redis. No second app.

## Commands (target)

```bash
npm install
npm run dev            # http://localhost:3000
npm run lint
npm run typecheck
npm run test           # unit tests
npm run test:integration  # needs TEST_DATABASE_URL
npm run prisma:generate
npm run prisma:migrate # dev migration
npm run prisma:deploy  # production migration
npm run seed:dev       # dev-only, refuses in production
npm run seed:admin     # promotes ADMIN_EMAIL to admin
```

## Conventions

- Money is integer taka. Never use floats for money. Format only at the UI edge.
- Store timestamps in UTC (`@db.Timestamptz(3)`); render in `Asia/Dhaka`. Use Luxon for conversions.
- Writes go through API route handlers and service modules. Server components read via services/Prisma directly.
- Domain logic lives in `src/server/services`. Route handlers validate with Zod and delegate.
- State transitions are explicit functions with guarded `updateMany`/transactions. Never set status from a page component.
- Catch Prisma `P2002` on the active-booking unique index and return a warm "that slot was just taken" message.
- Every admin mutation writes an `AuditLog` row.
- No fake user-visible data. Dev seeds use `@example.test` emails and are labelled.
- No secrets in code. Add every new variable to `.env.example`.
- User-facing copy is warm, plain, and human. Never expose stack traces or raw Prisma errors.
- Do not delete bookings, payments, messages, reviews, or audit logs. Use status fields.
- Keep changes scoped to the current milestone. Do not refactor unrelated working code.

## Verification gate for every milestone

1. `npm run lint`
2. `npm run typecheck`
3. `npm run test`
4. Manual smoke of the milestone's user path on a 390px-wide viewport.
5. Update `docs/PROGRESS.md` and `docs/HANDOFF.md`.
6. Report what changed, what was verified, and what to commit.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
