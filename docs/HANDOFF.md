# Handoff

Last updated: 2026-10-20

## Current status

Milestone 1 is complete in code and verified locally. The workspace now contains a working Next.js app with:

- student/tutor registration, login, logout;
- email verification (console email in dev);
- password reset with session invalidation;
- login lockout after 10 failures;
- tutor university-email enforcement;
- role-protected dashboard and admin pages;
- full Prisma schema and initial migration, including the raw partial unique index;
- admin seed script;
- unit and database integration tests;
- GitHub Actions CI.

The migration has **not** been applied to the real Supabase project yet. Local verification used a temporary PGlite Postgres-compatible server, which is **not** an app dependency.

## Last completed

- Scaffolded Next.js `14.2.35`, React `18.3.1`, TypeScript strict, Tailwind `3.4`, Prisma `5.22.0`, NextAuth `4.24.15`, Zod.
- Wrote `README.md` and `.env.example`.
- Generated and applied the initial migration against a temporary database.
- Built all M1 auth flows and UI.
- Added CI and tests.
- Ran lint, typecheck, 21 unit tests, 2 integration tests, production build, and manual smoke flows.

## Exact next step

### 1. Put the real Supabase URLs in `.env`

Open `.env` (gitignored). Replace the placeholder localhost values:

```env
DATABASE_URL="postgresql://...pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://...supabase.co:5432/postgres"
```

Use the **transaction pooler** on `6543` for runtime, and the **direct connection** (or session pooler) on `5432` for migrations. URL-encode special characters in the password.

`NEXTAUTH_SECRET` and `CRON_SECRET` are already generated in `.env`, but they were generated for local use. Regenerate both before production and keep them different.

### 2. Generate the Prisma client and apply the migration

```bash
npm run prisma:generate
npm run prisma:deploy
```

Do not use `prisma migrate dev` for the first Supabase apply; deploy the committed migration.

### 3. Create the admin

Temporarily add to `.env`:

```env
ADMIN_EMAIL="you@example.com"
ADMIN_INITIAL_PASSWORD="a-long-password"
```

Run:

```bash
npm run seed:admin
```

Then remove `ADMIN_INITIAL_PASSWORD` from `.env` after logging in and setting your own password through **Forgot password?**.

### 4. Run and smoke test

```bash
npm run dev
```

Open <http://localhost:3000> and check:

- `/api/health` returns `{"ok":true,"db":"up"}`;
- student registration prints a verification link in the terminal;
- verifying the link lets you log in and see the dashboard;
- a tutor with Gmail is rejected; `@student.sust.edu` is accepted;
- admin login opens `/admin`;
- password reset signs out the old session.

### 5. Start M2

Reply “next” and I will begin tutor profiles, courses, media upload, and admin approval.

## How to run

```bash
npm install
# fill .env first
npm run prisma:generate
npm run prisma:deploy
npm run seed:admin
npm run dev
```

Verification:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:integration   # needs TEST_DATABASE_URL
npm run build
```

On Windows, stop `npm run dev` before `npm run build`; otherwise Prisma's engine DLL is locked and `prisma generate` fails with `EPERM`.

## Files

- `README.md` — setup, scripts, troubleshooting.
- `AGENTS.md` — rules and commands.
- `docs/PROJECT_BRIEF.md` — condensed product + locked decisions.
- `docs/PLAN.md` — architecture, schema, routes, milestones.
- `docs/PAYMENTS_SPEC.md` — booking/payment/payout/refund state machines and runbook.
- `docs/DECISIONS.md` — decision log (D001–D030).
- `docs/PROGRESS.md` — checklist, verification log, deferred items.
- `docs/HANDOFF.md` — this file.
- `prisma/schema.prisma` — full schema.
- `prisma/migrations/20261020000000_init/` — initial migration + custom SQL.
- `prisma/seed-admin.ts` — admin bootstrap.
- `src/app/` — pages and API routes.
- `src/lib/` — auth, env, email, token, validation, API helpers.
- `src/server/services/auth-service.ts` — registration, verification, reset.
- `tests/unit/` and `tests/integration/` — tests.

## Environment setup still needed

| Service | Status | Used for | Fallback until ready |
|---|---|---|---|
| Supabase | Provisioned, migration not applied | Postgres | none |
| Resend | Not set up | verification/reset/reminders | console email provider |
| Cloudflare R2 | Not set up | photos/demo videos | local storage driver (M2) |
| Pusher | Not set up | realtime chat | polling fallback (M6) |
| Vercel | Not set up | hosting/cron | local dev |

Production requires `EMAIL_PROVIDER=resend`, `STORAGE_DRIVER=r2`, real `DATABASE_URL`/`DIRECT_URL`, and strong secrets. The app rejects the console email provider in production.

## Pitfalls to remember

- Supabase runtime uses pooled port `6543` with `pgbouncer=true&connection_limit=1`; migrations use `5432`.
- The active-booking partial unique index is raw SQL. Do not reset or format it away.
- Money is integer taka; percentages floor. No floats.
- Cron must be idempotent; run it twice in tests.
- Vercel Hobby does not support 5-minute cron; use Pro or an external scheduler.
- NextAuth Credentials requires JWT sessions. Bans, suspensions, and password-reset invalidation are enforced by DB checks in `getCurrentUser()`, not by deleting cookies.
- The reset invalidation check must use the top-level `session.iat`. A previous bug read `session.user.iat` and let old sessions survive.
- Verification and reset tokens are stored hashed. Never log raw tokens in production.
- Console email writes to `.emails/`; that folder is gitignored.
- Never show the Meet link before payment is confirmed.
- Keyword flags are advisory for admin review, never automatic punishment.
- No fake reviews, testimonials, tutors, or activity counts.

## Security debt

Next.js 14 is the locked stack, but `npm audit` reports critical advisories fixed only in Next 16 (React 19 migration). The app avoids `next/image`, rewrites, Server Actions, custom servers, and CSP nonces, and production is Vercel/Linux. This is still **pre-launch debt**: upgrade the framework before public traffic. See D030.

## Git

No repository is initialized and no commits have been made. Suggested first commit after reviewing the diff:

```text
feat: bootstrap itakitaa with auth, schema, and CI
```
