# Handoff

Last updated: 2026-10-20

## Current status

Milestones 1, 2, and 3 are complete in code and verified locally. The workspace contains a working Next.js app with:

- student/tutor registration, login, logout;
- email verification (console email in dev);
- password reset with session invalidation;
- login lockout after 10 failures;
- tutor university-email enforcement;
- role-protected dashboard and admin pages;
- tutor profile editor with bio, studies, photo, courses, rate, Meet link, and demo video;
- local-disk uploads in dev and R2 presigned POST uploads when configured;
- guarded draft → review → approve/reject transitions with emails and audit rows;
- owner preview and an admin verification queue;
- public search at `/search` with query, university, female-only, and price filters;
- score-based ranking, 20-per-page pagination, and honest empty states;
- server-rendered public tutor profiles at `/tutors/[slug]` with the Meet link and email kept private;
- `robots.txt`, a dynamic sitemap, and an opt-in `npm run seed:dev`;
- full Prisma schema and initial migration, including the raw partial unique index;
- admin seed script;
- unit and database integration tests;
- GitHub Actions CI.

M2 and M3 required **no schema migration**. The tutor photo reuses `User.avatarKey`.

The real Supabase project is connected and migrated. Runtime uses the **session pooler** on `5432` with `connection_limit=1&connect_timeout=15&pool_timeout=20`; this was about 5x faster than the transaction pooler. `getCurrentUser()` is cached per request, the header reads the JWT for display, and admin counts use one raw SQL query. Restart `npm run dev` after any `.env` change.

## Last completed

- Built M3: search service, quality ranking, `/search`, public `/tutors/[slug]`, robots, sitemap, and a dev seed.
- Added 23 unit tests and 7 integration tests covering score math, newcomer boost, tie-breaks, query matching, university/female/price filters, pagination, eligibility, profile visibility, and privacy.
- Ran lint, typecheck, 78 unit tests, 11 integration tests, `npx next build`, the public search/profile manual smoke, and a true 390px viewport check.
- Removed the seeded accounts, generated media, screenshots, CDP helper, and Edge profile after verification.

## Exact next step

### 1. Commit M3

M1 and M2 are already committed (`1bb8d51` and `f06f52d`). The current working tree contains M3 only, plus the documentation updates. There is **no migration** in M3, so no `prisma migrate deploy` is needed.

Suggested message:

```text
feat: add tutor search, filters, and public profiles
```

### 2. Start M4

M4 is **availability, slots, booking, and hold expiry**. Build on the approved profiles and public pages from M2/M3:

1. Weekly availability CRUD with overlap validation (Dhaka local time, 30-minute increments).
2. Pure slot generator: 60-minute sessions, on the hour, 2-hour lead, 30-day horizon, booked slots excluded.
3. Booking creation transaction with a 15-minute hold and the warm Prisma `P2002` conflict message.
4. `/api/cron/tick` skeleton with `CRON_SECRET`, starting with hold expiry.
5. Replace the disabled profile CTA with a real `/book/[slug]` flow only when slots and holds work.
6. Re-run the full verification gate and the 390px smoke.

Do not move search scoring into SQL until the eligible tutor count regularly exceeds 200 (D018/D035).

### 3. Optional: real R2 smoke

The R2 code path is built but has only been exercised against the local driver. Once `R2_*` credentials exist, switch `STORAGE_DRIVER=r2`, upload one photo and one video, and confirm the public media URLs render. Production refuses the local driver.

## How to run

```bash
npm install
# fill .env first
npm run prisma:generate
npm run prisma:deploy
npm run seed:admin
npm run dev
```

Optional local search data:

```bash
npm run seed:dev
```

`seed:dev` refuses production, uses `@example.test`, labels every tutor “(dev seed)”, and is idempotent. It can log in with the printed dev password. Remove the seeded rows (`dev-seed-*@example.test`) after manual testing if you want a clean database.

Verification:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:integration   # needs TEST_DATABASE_URL
npm run build
```

On Windows, stop `npm run dev` before `npm run build`; otherwise Prisma's engine DLL is locked and `prisma generate` fails with `EPERM`. If a stale dev server cannot be stopped, `npx next build` still validates the app as long as the generated Prisma client is current and no schema changed.

## Files

- `README.md` — setup, scripts, troubleshooting.
- `AGENTS.md` — rules and commands.
- `docs/PROJECT_BRIEF.md` — condensed product + locked decisions.
- `docs/PLAN.md` — architecture, schema, routes, milestones.
- `docs/PAYMENTS_SPEC.md` — booking/payment/payout/refund state machines and runbook.
- `docs/PROGRESS.md` — checklist, verification log, deferred items.
- `docs/HANDOFF.md` — this file.
- `prisma/schema.prisma` — full schema.
- `prisma/migrations/20261020000000_init/` — initial migration + custom SQL.
- `prisma/seed-admin.ts` — admin bootstrap.
- `prisma/seed-dev.ts` — opt-in labelled local search data.
- `src/app/` — pages and API routes.
- `src/app/(public)/search/page.tsx` — public search.
- `src/app/(public)/tutors/[slug]/page.tsx` — public tutor profile + metadata.
- `src/app/robots.ts`, `src/app/sitemap.ts` — discovery.
- `src/config/quality.ts` — ranking weights, page size, 200-row cap.
- `src/lib/` — auth, env, email, token, validation, API helpers, slug, tutor rules, upload rules, search helpers.
- `src/server/services/auth-service.ts` — registration, verification, reset.
- `src/server/services/tutor-service.ts` — tutor save/submit/list/approve/reject, slug choice, audit rows, emails.
- `src/server/services/search-service.ts` — eligible-tutor queries, ranking, pagination, public profile reads.
- `src/server/storage/` — local and R2 storage drivers, magic-byte checks, public media URLs.
- `tests/unit/` and `tests/integration/` — tests.
- `docs/DECISIONS.md` — decision log (D001–D035).

## Environment setup still needed

| Service | Status | Used for | Fallback until ready |
|---|---|---|---|
| Supabase | Connected; migration applied | Postgres | none |
| Resend | Not set up | verification/reset/reminders | console email provider |
| Cloudflare R2 | Not set up | photos/demo videos | local storage driver (dev only; production refuses it) |
| Pusher | Not set up | realtime chat | polling fallback (M6) |
| Vercel | Not set up | hosting/cron | local dev |

Production requires `EMAIL_PROVIDER=resend`, `STORAGE_DRIVER=r2`, real `DATABASE_URL`/`DIRECT_URL`, and strong secrets. The app rejects the console email provider and the local storage driver in production.

## Pitfalls to remember

- Runtime uses the session pooler on `5432` with `connection_limit=1&connect_timeout=15&pool_timeout=20`; migrations use `5432`. The transaction pooler on `6543` was about 5x slower from this network and caused prepared-statement errors. Restart `npm run dev` after changing `.env`.
- `getCurrentUser()` is wrapped in React `cache()` so the header and page share one DB lookup. The header uses the JWT for display only; protected pages still do the DB ban/suspension/session check.
- Admin queue counts are one raw SQL query, not six sequential Prisma counts.
- The Supabase project is in `ap-southeast-2` (Sydney). If latency becomes a problem later, a project in Singapore or Mumbai is much closer to Bangladesh; the app already works on the session pooler.
- A database connection error during login used to look like a wrong password. Login now retries once and shows a database message instead. Check the terminal for the real Prisma error.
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
- `getTutorApprovalBlockers()` in `src/lib/tutor-rules.ts` is the single readiness source. Use it on submit, in the owner page, and before approval rather than re-implementing checks.
- Tutor profile edits are only allowed in `DRAFT` or `REJECTED`. Submit/approve/reject use guarded status transitions.
- Media keys must stay four segments: `tutor-media/<userId>/<photo|video>/<uuid>.<ext>`. The server re-checks ownership, type, size, and magic bytes; never trust the client key.
- Photos are max 5 MB (JPG/PNG/WebP); videos are max 50 MB (MP4/WebM/MOV). HTML and other documents are rejected.
- `STORAGE_DRIVER=local` writes to `.uploads` and is dev-only. Production requires `r2` and every `R2_*` variable, including `R2_PUBLIC_BASE_URL`.
- M2 added no schema migration. The tutor photo is `User.avatarKey`; do not add a duplicate profile-photo column without a migration.
- Search eligibility is centralized in `eligibleTutorWhere()` (`src/server/services/search-service.ts`). Add future visibility rules there, not in a page.
- Public search/profile selects deliberately omit `meetLink` and `user.email`. Do not reuse `TutorProfileSummary` on a public page — it renders the owner's email and Meet state.
- Search fetches at most 200 eligible tutors, scores in TypeScript, and paginates in memory. Revisit above 200 eligible tutors.
- Female-only is a safety filter; there is no general gender filter and gender is not exposed in public results.
- Sorting is score first: never cheapest-first. Price is only a filter.
- `/tutors/[slug]` returns 404 for pending, rejected, suspended, banned, incomplete, or missing profiles. Do not soften this to a “private profile” page.
- `sitemap.ts` is `force-dynamic` so the build does not need a database. `robots.ts` bakes `NEXT_PUBLIC_APP_URL` at build time.
- The Book CTA on the public profile is intentionally disabled until M4. Do not add a `/book` link before the route exists.
- `npm run seed:dev` is local-only and labelled. Never run it against production or remove its production guard.
- For 390px checks, the in-app browser cannot force a mobile viewport. Use headless Edge/Chrome with `Emulation.setDeviceMetricsOverride` (as done for M2/M3) instead of iframe or `window.open` sizing.

## Security debt

Next.js 14 is the locked stack, but `npm audit` reports critical advisories fixed only in Next 16 (React 19 migration). The app avoids `next/image`, rewrites, Server Actions, custom servers, and CSP nonces, and production is Vercel/Linux. This is still **pre-launch debt**: upgrade the framework before public traffic. See D030.

## Git

The local repository is initialized. `main` contains:

- `1bb8d51` — initial commit;
- `f06f52d` — M2 tutor profiles, media upload, and admin approval.

The working tree currently contains all of M3 (search, public profiles, SEO, dev seed, tests) plus the documentation updates. Suggested message:

```text
feat: add tutor search, filters, and public profiles
```

No database migration is included in M3, so no `prisma migrate deploy` is needed for this milestone. The GitHub remote still needs authentication before pushing. Never commit `.env`, `.uploads/`, or `.emails/`.
