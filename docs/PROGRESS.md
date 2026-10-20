# Progress

Last updated: 2026-10-20

## Status

- Phase 0 (understand): **done**
- Phase 1 (plan): **done — approved 2026-10-20**
- Milestone 1: **done — verified locally, not yet applied to Supabase**
- App code: **started**

## Milestones

- [x] M1 — Foundation, schema, auth, email verification, CI
- [ ] M2 — Tutor profile, courses, media upload, admin approval
- [ ] M3 — Search, filters, public tutor profile
- [ ] M4 — Availability, slots, booking, hold expiry
- [ ] M5 — Manual payments, escrow, refunds, payouts
- [ ] M6 — Chat, keyword flags, harassment report
- [ ] M7 — Completion, cron jobs, reminders, auto-release
- [ ] M8 — Reviews, ratings, strikes
- [ ] M9 — Admin polish: disputes, flags, audit
- [ ] M10 — Landing, policies, mobile polish, launch
- [ ] M11 — Optional bKash merchant integration

## Now

M1 is complete. The app has accounts, email/password auth, email verification, password reset, login lockout, role checks, an admin seed, the full database schema, a committed initial migration, and CI.

Local verification ran against a temporary PGlite Postgres-compatible server on port `55432`. That server is a test aid only and is not part of the app. The real Supabase project has **not** been migrated yet.

## Next step

The user needs to:

1. Put the real Supabase `DATABASE_URL` (pooled, port `6543`) and `DIRECT_URL` (direct/session, port `5432`) into `.env`.
2. Run `npm run prisma:generate` and `npm run prisma:deploy`.
3. Set `ADMIN_EMAIL` and `ADMIN_INITIAL_PASSWORD`, run `npm run seed:admin`, then remove the password from `.env`.
4. Run `npm run dev`, test registration + verification + login, and check `/api/health`.
5. Say “next” to start M2 (tutor profile, courses, media upload, admin approval).

## Dated log

### 2026-10-20

**Planning**

- Extracted and read the 35-page blueprint PDF.
- Completed Phase 0 summary and 5 clarifying questions.
- User answers: Supabase exists; Pusher/R2/email not yet; use recommended defaults.
- Created `PROJECT_BRIEF.md`, `PLAN.md`, `PAYMENTS_SPEC.md`, `DECISIONS.md`, `PROGRESS.md`, `HANDOFF.md`, `AGENTS.md`.
- User approved the Phase 1 plan.

**Milestone 1**

- Scaffolded Next.js `14.2.35`, React `18.3.1`, TypeScript strict, Tailwind `3.4`, Prisma `5.22.0`, NextAuth `4.24.15`, Zod.
- Added `README.md` with first-time Supabase setup and troubleshooting.
- Extracted the full Prisma schema from `PLAN.md` and validated it.
- Generated the initial migration with `prisma migrate diff`, then appended:
  - partial unique index `Booking_active_tutor_start_key` on `("tutorId","startAt")` for active statuses;
  - `TutorProfile_rate_range` check (150–350 BDT);
  - `Review_rating_range` check (1–5).
- Applied the migration successfully to a temporary Postgres-compatible server, then seeded an admin.
- Auth:
  - register (student/tutor), login, logout, JWT sessions;
  - tutor email domain allowlist (`.edu.bd`, `.ac.bd`, explicit known domains);
  - email verification tokens hashed at rest, 24h lifetime, 60s resend cooldown;
  - password reset tokens hashed at rest, 1h lifetime;
  - 10-attempt login lockout for 15 minutes;
  - password reset invalidates older JWTs via `sessionInvalidBefore`;
  - unverified users can log in but see a verification wall;
  - protected `/dashboard`, `/admin`, `/tutor`, `/bookings` via middleware plus DB checks.
- Added console email provider (prints links and writes `.emails/`), Resend provider, and production guards.
- Added `/api/health`, admin seed script, admin live queue counts, and security headers.
- Added unit tests (tokens, university domains, registration validation, rate limiting) and a DB integration test (connect + partial index).
- Added GitHub Actions CI: install, Prisma generate, migrate deploy against Postgres 16, lint, typecheck, unit tests, integration tests, build.
- Added `TEST_DATABASE_URL` to `.env.example`.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 21 tests passing.
- `npm run test:integration` — 2 tests passing against the temporary DB.
- `npm run build` — succeeds; all pages dynamic as expected.
- Manual smoke against the temporary DB:
  - student register → console email → verify → login → dashboard;
  - unverified login shows the verification wall;
  - duplicate email returns 409;
  - tutor with Gmail rejected with a field error;
  - tutor with `@student.sust.edu` accepted;
  - admin login and `/admin` queue counts render;
  - student gets 404 on `/admin`;
  - wrong origin returns 403;
  - reused verification token returns 400;
  - unauthenticated `/dashboard` and `/admin` redirect to `/login`;
  - password reset invalidates the old session (307 back to login) and old password stops working;
  - 10 bad logins lock the account even when the correct password is used next.

**Bug found and fixed**

- The reset-session check read `session.user.iat`, but the auth callback stores `iat` on the top-level session. Old sessions survived a password reset during the first smoke test. Fixed to read `session.iat`; retested and confirmed the old session is rejected.

## Known bugs

- None known in application behaviour.
- Open security debt: `npm audit` reports Next.js 14 advisories with a fix only in Next 16 (React 19). See D030. Must be upgraded before public launch.

## Deferred / not built

- In-app reschedule (D013).
- Reusable credit ledger; ৳20 goodwill is cash (D012).
- Tutor accept/decline step (D007).
- Google OAuth (D003).
- bKash merchant API (M11).
- Tiers, referrals, SMS, phone OTP, Calendar API, mobile app, AI recommendations, forums, in-app video, subscriptions, extra languages.
- Automated fraud detection beyond chat keyword flags.
- Automated low-rating warnings/suspensions.
- Sentry/PostHog, automated backups.
- Tutor profile creation, courses, upload, search, booking, payments, chat, reviews, policies.

## Blockers / waiting on

- Supabase connection strings in local `.env` to apply the real migration.
- Resend, R2, Pusher accounts (fallbacks let us build; needed for M10).
- Vercel project (needed for M10; cron plan depends on Hobby vs Pro).
- Platform bKash number and support contact details (needed for M5/M10).
