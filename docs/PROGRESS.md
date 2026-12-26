# Progress

Last updated: 2026-12-26

## Status

- D103 (admin "student asked" / "tutor can't join" cancel buttons): **fixed — lint, typecheck, unit and payment integration tests pass. No migration.**
- D102 (payout, confirmation and approval checks): **built — lint, typecheck and unit tests pass; integration tests run in CI. No migration.**
- D101 (hardening round): **built — lint, typecheck and unit tests pass; integration tests run in CI. No migration.**
- D100 (code also builds for Cloudflare Workers; Vercel stays live): **built — lint, typecheck and unit tests pass; the integration tests pass on both database drivers; signup, email, login, a four-way booking race, payment, admin two-factor login, confirmation, settings and cron driven locally in the Workers runtime and in the Node build. Not deployed to Cloudflare: that waits on Workers paid and the domain. No migration.**
- D097 (no phone numbers in public reviews or tutor bios): **built — lint, typecheck, unit and review/tutor-edit integration tests pass. No migration.**
- UI bug fixes (phone layout, iPhone zoom, class-file remove errors): **built — lint, typecheck and unit tests pass; local browser check at 320, 390 and 1440px. Waiting for review and merge; no migration.**
- D096 (backend security review): **built — lint, typecheck, unit, integration tests and build pass. Waiting for review and merge; no migration.**
- D094 (launch test fixes): **built — lint, typecheck, 535 unit and 164 integration tests pass; booking to payout driven in a local browser at 390px. No migration. Waiting for approval to merge.**
- D093 (notification bell in the navbar): **built — lint, typecheck, unit and integration tests pass; local browser check at 390px and 1440px. Waiting for approval to merge; prod migration not applied yet.**
- D092 (server moved next to the database, instant loading state in the admin panel): **built — lint, typecheck, unit tests and build pass; all 27 admin pages timed locally with production's 209ms database distance (mean 3.5s) and with 2ms (mean 0.08s).**
- D089 (student and tutor dashboard redesign): **built — lint, typecheck and unit tests pass; local browser check at 390px, 768px and 1440px. Approved and merged 2026-12-23.**
- D088 (tutor profile page redesign): **built — lint, typecheck and 506 unit tests pass; local browser check at 390px, 768px and 1440px. Approved and merged 2026-12-23.**
- D087 (no download options on videos): **built — lint, typecheck and 506 unit tests pass; controls checked in headless Chromium.**
- D086 (no decorative red lines, brighter footer wordmark, rights line): **done — lint, typecheck and unit tests pass; local smoke at 390px and 1536px**
- D085 (narrower side space on all pages): **done — lint, typecheck and unit tests pass; local smoke at 390px, 1536px and 1920px**
- D084 (approved tutors edit their profile, admin reviews each change): **built — lint, typecheck, 505 unit tests and 137 integration tests (Postgres 16) pass; local click-through at 390px (tutor sends a change, admin approves, public profile updates). Production needs the additive migration `20261222030000_d084_tutor_profile_edits` before deploy.**
- D083 (R2 uploads by presigned PUT, private bucket for class materials): **built — lint, typecheck and 503 unit tests pass. Not yet tried against live R2; that waits on the API token keys.**
- D081 (weekly payout batches, confirmed bKash payout number, Finance page with CSV): **built — lint, typecheck, 473 unit tests and 116 integration tests (Postgres 16) pass; local click-through at 390px and 1440px (tutor adds and confirms a number, admin sends a batch row with the name check, a reused TrxID is refused, Finance check line balances). Production needs the additive migration `20261222010000_d081_payouts_finance` before deploy.**
- D082 (admin team roles, invites, admin-only layout): **built — lint, typecheck, 466 unit tests and 117 integration tests (Postgres 16) pass; local browser check at 390px and 1440px as Owner, Support and a newly invited Operations admin. Invites stay closed until D080 two-factor is live. Production migration waits on Farhan's OK.**
- D080 (admin two-factor login, 12-hour admin sessions, Security page, owner reset): **built — lint, typecheck, 474 unit tests and the D080 integration tests (Postgres 16) pass; local smoke at 390px and 1440px of setup, wrong code, recovery mode, the code step blocking admin APIs (401) and the Security page. ADMIN_TOTP_KEY set in Vercel (production and preview) and the migration applied to production on 2026-12-22 (additive; script in project files migrations/2026-12-22_prod_d080_admin_two_factor.sql). Goes live at merge.**
- D079 (admin quick safety fixes: storage fallback, login lock, payout TrxID guard, permission checks): **done — lint, typecheck, 457 unit tests and 111 integration tests (Postgres 16) pass; production-build smoke at 390px of a tutor page with storage off, the locked-login message and the Overview alert. R2 switch waits on Farhan's Cloudflare keys.**
- D078 (wider page column, no red margin line, roomier hero headline): **done — lint, typecheck and 443 unit tests pass; local smoke at 390px, 1440px and 1920px**
- D077 (no rates or commission in public copy, fees clause in Terms, For parents page removed): **done — lint, typecheck and unit tests pass**

- Phase 0 (understand): **done**
- Phase 1 (plan): **done — approved 2026-10-20**
- Milestone 1: **done — applied to Supabase; login/admin smoke passed**
- Milestone 2: **done — verified locally and against the connected Supabase dev database**
- Milestone 3: **done — verified locally and against the connected Supabase dev database**
- Milestone 4: **done — verified locally and against the connected Supabase dev database**
- Milestone 5: **done — verified locally and against the connected Supabase dev database**
- Milestone 6: **done — verified locally and against the connected Supabase dev database**
- Milestone 7: **done — verified locally and against the connected Supabase dev database**
- Milestone 8: **done — verified locally and against the connected Supabase dev database**
- Milestone 9: **done — verified locally and against the connected Supabase dev database**
- Milestone 10: **done — verified locally and pushed**
- D030 (Next.js 16 / React 19 upgrade): **done — verified locally and pushed**
- D044 (Zod 4): **done — verified locally and pushed**
- D045 (launch hardening): **done — verified locally and pushed**
- D047 (repeat chat-flag senders): **done — lint, typecheck, unit and chat integration tests pass**
- D048 (SMS login codes for students): **done in code, off by default; SMS provider not chosen**
- D053 (Continue with Google): **built — lint, typecheck, unit and integration tests pass on Postgres 16; local 390px smoke of new-student signup and SMS step; needs Google OAuth keys**
- D059 admin panel step 1 (shell, search, settings centre, roles foundation): **built — lint, typecheck and 292 unit tests pass; local smoke on Postgres 16 at 390px and 1440px (save, confirm, revert, sample switch)**
- D060 admin Design section (colours, corners, announcement bar, home hero and sections, live preview, recoloured illustrations): **built — lint, typecheck, 312 unit tests, 73 integration tests and build pass; local smoke at 390px and 1440px**
- D061 admin panel step 2 (bookings list, group class page, review clock, duplicate TrxID guard, bKash statement matching): **built — lint, typecheck, 329 unit tests and 75 integration tests pass on Postgres 16; local smoke at 390px and 1440px including a statement confirm**
- D062 admin panel step 3 (guided no-show decision, refund queue by booking with one TrxID, disputes inbox with both sides, deadlines and ready-made outcomes): **built — lint, typecheck, 344 unit tests and 80 integration tests pass on Postgres 16; local smoke at 390px and 1440px including a no-show, a refund recorded and a student statement**
- D065 admin panel step 4 (tutor checklist and change notes, pause and reinstate, tutor and account pages with timelines and team notes, account filters, phone and email help, fraud watch with automatic escalation, one safety inbox by person with the chat beside each item): **built — lint, typecheck, build, 354 unit tests and 87 integration tests pass on Postgres 16; local smoke at 390px and 1440px including approve gate, ask for changes, pause, note and fraud watch**
- D066 (contact details hidden in chat, more flag types, warning before sending): **built — lint, typecheck, 373 unit tests and the chat and people integration tests pass on Postgres 16; local smoke at 390px and 1440px (student, tutor and admin views)**
- D075 (flyer-wall touches on the live design: seat ladder, receipt card, stamps, tear-off time chips, blueprint-teal course cards): **done — lint, typecheck and 441 unit tests pass; local smoke at 390px and 1440px; approved by Farhan on the preview**
- D076 (male or female tutor filter; public and private university groups; 24 listed universities): **done — lint, typecheck, 445 unit tests and the search integration tests pass on Postgres 16; local smoke at 390px**
- D067 (class materials on the booking page, file scanning, Meet-only chat links): **built — lint, typecheck, 386 unit tests and the materials, chat, people, booking and cohort integration tests pass on Postgres 16; local smoke at 390px and 1440px (blocked file, shared file, student download)**
- D068 (quiet enforcement: messages and files with contact details held until an admin delivers them; no warnings or labels): **built — lint, typecheck, 384 unit tests and the chat, materials, people, booking and cohort integration tests pass on Postgres 16; local smoke at 390px**
- D069 session notes (tutor notes after each session, student dashboard, emails to the student and a double-opt-in parent) and D070 invite-a-friend referral codes (friend discount, inviter reward after a paid session, abuse holds, admin page, settings): **built — lint, typecheck, 385 unit tests and 95 integration tests pass on Postgres 16; local smoke at 390px and 1440px; migration needs applying to production before merge**
- D071 class reminders (scheduler via GitHub Actions, one tutor email per group class, optional SMS at 2 hours with an admin switch and `SmsLog`), review prompts on student and tutor dashboards: **built — lint, typecheck, 369 unit tests and 88 integration tests pass on Postgres 16; local smoke at 390px and 1440px with a cron run (6 emails, 3 texts) and a second run sending nothing**
- D072 error and uptime alerts (Sentry errors with a same-origin tunnel and personal-detail scrubbing, cron heartbeat, UptimeRobot on `/api/health`): **built — lint, typecheck, 369 unit tests and build pass; local smoke against a fake Sentry receiver: server error, browser error through the tunnel (email and phone masked) and cron check-ins all arrive. Needs Farhan's Sentry DSN and UptimeRobot monitor.**
- D073 subject and university landing pages (SEO hubs, index rules, sitemap, breadcrumb, item list and profile structured data, noindex for sample content and filtered search): **built — lint, typecheck and 378 unit tests pass; local smoke on Postgres 16 at 390px and 1440px with the dev seed, plus a sample-content run checking noindex and the sitemap**
- D049 (group classes / cohorts): **built — verified locally on Postgres 16, defaults awaiting owner confirmation**
- D050 UI redesign Phase 0 (Tailwind v4, fonts, tokens, DESIGN.md): **done — lint, typecheck, unit tests and build pass; screenshots at 360/768/1280**
- D050 UI redesign Phase 1 (component kit, `/dev/ui` gallery): **done — lint, typecheck, unit tests and build pass; screenshots at 360/1280**
- D050 UI redesign Phase 2a (new home page): **done — lint, typecheck, unit tests pass; screenshots at 360/768/1280**
- D050 UI redesign Phase 2b (search results, tutor profile): **done — lint, typecheck, unit tests pass; screenshots at 360/768/1280**
- D050 UI redesign Phase 3a (booking, bKash pay, auth screens, shared form/button styles): **done — lint, typecheck, unit tests pass; booking smoke at 360px**
- D050 UI redesign Phase 2c (group class pages) and 3b (student dashboard, booking detail), plus D051 (sticky navbar, footer, scroll motion, home carousels): **built on one branch, plus D052 (professional copy, English-default For parents, preview-only sample content, account avatar menu, shimmer): waiting for Farhan's preview approval before merge — lint, typecheck, 248 unit tests pass; screenshots at 360/390/768/1280**; Phase 4a (For tutors and For parents pages): **done**; Phase 4b (Bangla switch, dark mode) and Phase 5: **not started**
- D057 (Claude Code skills in `.claude/skills`): **done — lint, typecheck, 266 unit tests pass**
- D058 (full skill set in `.claude/skills`, 168 skills): **done — lint, typecheck, unit tests pass**
- App code: **started**

## Milestones

- [x] M1 — Foundation, schema, auth, email verification, CI
- [x] M2 — Tutor profile, courses, media upload, admin approval
- [x] M3 — Search, filters, public tutor profile
- [x] M4 — Availability, slots, booking, hold expiry
- [x] M5 — Manual payments, escrow, refunds, payouts
- [x] M6 — Chat, keyword flags, harassment report
- [x] M7 — Completion, cron jobs, reminders, auto-release
- [x] M8 — Reviews, ratings, strikes
- [x] M9 — Admin polish: disputes, flags, audit
- [x] M10 — Landing, policies, mobile polish, launch
- [ ] M11 — Optional bKash merchant integration

## Now

M1–M10 are complete. The app now has:

- accounts, email/password auth, email verification, password reset, login lockout, role checks, an admin seed, the full schema, a committed initial migration, and CI;
- a tutor profile editor (bio, studies, photo, courses, rate, Google Meet link, demo video);
- guarded submit → review → approve/reject transitions, with warm emails and `AuditLog` rows;
- an owner preview that hides the Meet link, and an admin verification queue with readiness checks;
- local-disk media uploads in dev and hand-signed R2 presigned POST uploads when configured;
- public search at `/search` with course/name query, exact university filter, female-only safety filter, optional price range, score-based ranking, and 20-per-page pagination;
- server-rendered public tutor profiles at `/tutors/[slug]` that never expose the Meet link or email, with honest rating/session labels;
- weekly availability editing at `/tutor/availability` for approved tutors, with 30-minute increments, 60-minute minimum windows, overlap rejection, and ownership/role guards;
- pure Dhaka-time slot generation (60-minute sessions on the hour, 2-hour lead, 30-day horizon, booked slots excluded, expired holds released immediately);
- student booking at `/book/[slug]` with a 15-minute hold, server-computed fees, snapshot rate/fee, and the warm `P2002` “slot was just taken” message;
- a participant-only booking detail page with a live hold countdown, manual bKash instructions, payment-evidence submission, and a 12-hour review window;
- manual payment verification: confirm (exact amount recomputed server-side, 15% commission floored, Meet link snapshotted, both parties emailed), or reject with a reason (no money → failed; money received → full session refund);
- student cancellation of a confirmed session with the exact split shown before confirming, plus admin cancel and no-show decisions; every path creates the `Refund`/`Payout` rows transactionally;
- admin queues at `/admin/payments`, `/admin/payments/[id]`, `/admin/refunds`, `/admin/payouts`, and `/admin/bookings/[id]`, with guarded money actions and `AuditLog` rows;
- refunds paid by real bKash transaction ID update `Payment.refundedAmount` from session refunds only; payouts are paid only from `PENDING` and release the held payment;
- a secret-protected `/api/cron/tick` that expires unpaid holds and lapsed payment reviews idempotently, with one refund/email per booking;
- `robots.txt`, a dynamic `sitemap.xml` limited to public pages and approved tutor slugs, and an opt-in `npm run seed:dev` for local search testing;
- persisted participant-only booking chat with a Pusher private channel when configured and an 8-second non-overlapping polling fallback, read-only access after terminal states for seven days, a 20-message/minute limit, and no edit/delete route;
- advisory keyword flags for BD phone numbers, bKash, and WhatsApp, plus one-tap harassment/inappropriate/academic/spam reports that reach admin queues with booking context and a read-only transcript;
- a `/tutor/bookings` list and a tutor dashboard sessions card, so tutors can reach the chat without a direct link;
- both-party completion confirmation on `/bookings/[id]` after the session ends, with guarded duplicate confirmation, a 12-hour auto-release, and exactly one `Payout` per completed booking;
- participant dispute initiation with a reason and note, which moves the booking to `DISPUTED` and blocks auto-release; `/admin/disputes` resolves the case with full booking, payment, join, chat, report, refund, and payout context;
- T-24h and T-2h booking reminders with the Meet link, completion prompts after a session ends, and a bounded retry task for failed tracked emails;
- a single idempotent `/api/cron/tick` covering hold expiry, payment-review expiry, stale completion, auto-release, reminders, prompts, review requests, and email retries;
- one student review per completed booking, with a 1–5 rating and optional note, guarded against tutors, unrelated students, incomplete sessions, and duplicates;
- transactional tutor rating aggregates, public profile reviews (up to 20 visible, first name + last initial only), and hidden-review exclusion;
- admin review moderation at `/admin/reviews` with a low-rating list, hide/unhide plus reason, audit rows, and immediate aggregate recomputation;
- admin account search and detail at `/admin/users` with strikes, tutor warning emails, suspend/ban/restore actions, active-strike history, and audit rows;
- tutor `sessionsCompleted`/`sessionsCancelled` counters updated on completion and confirmed cancellation/no-show;
- a service-level account-status guard so banned or suspended users fail review, booking, and chat writes even outside the page/auth checks;
- four dispute outcomes at `/admin/disputes/[id]`: full release, partial release, full refund, and partial refund. Release ends `COMPLETED`; refund ends `CANCELLED` with `DISPUTE_REFUND`. Refunds and payouts enter their normal queues as `PENDING`, and the split is validated so refund + payout never exceeds `amountDue`;
- flag and report adjudication from `/admin/flags` and `/admin/reports`, with a required note and an optional strike; a report can also suspend or ban the reported account in the same transaction. A flag alone never punishes anyone;
- expanded `/admin/users/[id]` with bookings, payments, disputes, reports, flags, strikes, join evidence, and the account audit trail, plus a filterable read-only `/admin/audit` viewer (actor, action, entity, metadata, timestamp, 50 per page);
- money-queue search on payments, refunds, and payouts by booking code, name, trx ID, or phone, with an honest no-match state;
- a full admin booking timeline that includes payment, Meet-link clicks, completion, dispute, cancellation, refunds, and payouts. Meet-link clicks are evidence only, never proof of attendance;
- HTTP 403 for logged-in non-admins on `/admin` pages, while unauthenticated visitors still redirect to login; every admin API uses `requireAdmin()`.

M10 adds the public face and the launch surface:

- a landing page with a real search box, real-only trust numbers, an honest zero state, how-it-works, three real approved tutors, a refund callout built from the same cancellation config, a tutor CTA, and eight FAQs;
- four policy pages (Academic Integrity, Terms, Refund, Privacy) from one registry and one content module, with the refund table reading `config/payments.ts` so copy cannot drift from the money engine;
- policy links in the footer, signup consent line, booking payment section, cancellation quote, chat report dialog, and policy index;
- a mobile-only bottom navigation for guest/student/tutor/admin roles, a trimmed mobile header, a skip link, a 44px control baseline, 16px inputs, and reduced-motion support;
- loading skeletons, a warmer 404, an app error boundary, and a root `global-error` fallback with inline styles;
- a nonce-free Content-Security-Policy with Pusher and the configured R2 origin, production-only HSTS, and the existing baseline headers, shared between `next.config.js` and unit tests;
- `npm run check:launch`, a secret-free PASS/WARN/FAIL check for the production environment;
- `docs/LAUNCH.md` (Resend, R2 CORS, Pusher, Vercel, cron, headers, rate limits, soft-launch smoke, Lighthouse, rollback, remaining manual steps) and `docs/ADMIN_RUNBOOK.md` (daily queues, money, disputes, safety, incidents);
- `deploy/vercel.cron.pro.json` and `deploy/vercel.cron.hobby-daily.json` cron examples, plus a new `NEXT_PUBLIC_SUPPORT_EMAIL` fallback to `EMAIL_FROM`;
- rate limits on unpaid cancel and Meet-link opens.

D030 then moved the runtime to Next.js 16.4.3 and React 19.3.1: 21 pages and 27 route handlers await Promise-based request APIs, `src/middleware.ts` became `src/proxy.ts`, and lint runs through the flat `eslint.config.mjs`. No product behavior, schema, or environment variable changed. D044 then moved validation to `zod@4.6.7` with the same warm messages, which cleared the last runtime advisory; no schema, API shape, or environment variable changed.

M2–M6 needed **no schema migration**: the existing models, the raw partial unique index, and the `User.avatarKey` photo covered all five. **M7 adds one migration** for `EmailLog.subject`, `EmailLog.html`, and `EmailLog.text`, so a failed send can be retried with the exact message and any one-time link intact. **M8 adds one migration** for the `EmailType.TUTOR_WARNING` enum value used by admin-triggered tutor warnings. **M9 adds no migration**: it uses the existing `Dispute`, `FraudFlag`, `ChatReport`, `AuditLog`, and `SessionJoinLog` models. **M10 adds no migration and one optional variable**, `NEXT_PUBLIC_SUPPORT_EMAIL` (falls back to the address in `EMAIL_FROM`). M5 uses `PLATFORM_BKASH_NUMBER`, `SUPPORT_WHATSAPP`, and `PAYMENT_PROVIDER` (all already in `.env.example`); an empty platform number is handled as an honest “payments not configured” state rather than inventing instructions. M6 uses the existing `PUSHER_*` keys; with them empty, chat runs on polling.

The real Supabase project is connected and migrated. Runtime uses the session pooler on `5432`. Warm page loads are about 0.45s for the dashboard and 0.83s for admin. Stop and restart `npm run dev` after any `.env` change.

## Next step

M9 (`541b84c`), M10 (`72aa0ac`), D030 (`bd17703`), D044 (`6ef0de1`), D045 (`60656a8`), and D046 (`8a234a7`) are pushed to `origin/main`, and `origin/main` matches `HEAD`. The next step is the production deploy.

Before launch, follow `docs/LAUNCH.md` in order: set the real platform bKash number and support contact; provision Resend, R2, and Pusher; create the Vercel project and environment; apply migrations and seed the admin; then run the two-account money smoke on a real phone. `npm run check:launch` is the quick configuration gate.

The local money-path rehearsal passed on 2026-10-29: 39 pages measured at 390px with no overflow, 14/14 money checks (৳45 commission, ৳255 payout, ৳300 full refund), audited admin actions, and a clean database afterwards. The real-phone run with real amounts is still open.

The Next.js 14 advisories, the Zod 3 runtime advisory, and the development-only Vitest/Vite advisories are all resolved. `npm audit` reports 0 vulnerabilities as of D046 (Node 22.12+, Vitest 5, Vite 8).

## Dated log

### 2026-12-17

- D074: "Did your class happen?" for students (app, email, SMS when on). The 12-hour auto-release now holds the payout when the student is silent and the tutor never clicked Join; admins release held classes with a reason. No schema change.

### 2026-12-13

- D064: emails use the site's design (logo, brand colour, corners, footer band) from the published Design settings. No schema change.

### 2026-12-12

- D063: email sending fix (Gmail SMTP provider; verification and reset emails logged in `EmailLog`) and `/account/password` for signed-in users. No schema change.

### 2026-12-11

- D060: `/admin/design`. Brand, highlighter and band colours with contrast checks, corner style, an announcement bar, home headline and section switches, a live preview, publish with history, and illustrations recoloured to match. No schema change.
- D059: admin panel step 1. Sidebar and phone sections sheet, `/admin/search`, a settings centre for commission, group class seats, sample content and SMS login codes (with reasons, confirmation, history and revert), health alerts on `/admin`, and the four-role permission map (everyone is Owner for now). No schema change.

### 2026-12-10

- Team decision: this repo is the only codebase; ideas from `ItaKitaa_MVP` are ported in (bKash gateway for M11, phone OTP, repeat-flag escalation).
- Added `CLAUDE.md` (imports `AGENTS.md`, adds the team's Claude Code working rules).
- D047: the admin flag queue highlights senders with 3+ flagged messages in 30 days. No schema change.
- D048: optional SMS login codes for students at signup and every login (`PHONE_VERIFICATION=signup_and_login`). Migration `20261210000000_phone_verification`. Console SMS provider only.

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

**Supabase and performance pass (2026-10-20)**

- Measured about 1.8–2.0s per Prisma query on the transaction pooler (`6543`) and about 0.38s on the session pooler (`5432`). Switched runtime `DATABASE_URL` to the session pooler with `connection_limit=1&connect_timeout=15&pool_timeout=20`.
- Admin queue counts now use one raw SQL query instead of six sequential Prisma counts.
- `getCurrentUser()` is wrapped in React `cache()`, so the header and page share one database lookup. The header uses the JWT for display only; protected pages still do the DB ban/suspension/session check.
- Login retries the user lookup once. If the database is unreachable, the form says “We couldn't reach the database just now” instead of blaming the password.
- Warm page timings after the change: dashboard about 0.45s, admin about 0.83s, public pages under 0.1s when no DB query is needed. The first request after a restart is slower because it opens the connection and compiles the route.
- Verified admin login and `/admin` (HTTP 200, queue counts render) on a second dev server with the corrected env. The original dev server was restarted and the login/admin smoke passed.

### 2026-10-20 — Milestone 2

**Built**

- Tutor profile editor at `/tutor/profile`:
  - bio, university, department, year, gender;
  - hourly rate as an integer from ৳150–৳350;
  - one personal `https://meet.google.com/…` link;
  - course rows with an optional university code, from a shared course catalogue plus free entry;
  - profile photo (JPG/PNG/WebP, max 5 MB) and demo video (MP4/WebM/MOV, max 50 MB).
- Shared rules in `src/lib/tutor-rules.ts` and `src/lib/upload-rules.ts`, reused by the browser, API routes, and admin checks.
- Upload pipeline:
  - local disk under `.uploads` in dev, served by a dev-only `/api/media/[...key]` route;
  - hand-signed Cloudflare R2 presigned POST when `STORAGE_DRIVER=r2`; no AWS SDK added;
  - server re-checks ownership, key shape, content type, size, and magic bytes; `text/html` is rejected;
  - keys are scoped as `tutor-media/<userId>/<photo|video>/<uuid>.<ext>`.
- Submit flow:
  - `DRAFT`/`REJECTED` → `PENDING_REVIEW` through a guarded `updateMany`;
  - readiness is the single source of truth: photo, bio, ≥1 course, demo video, Meet link, rate in range, verified university email;
  - editing pauses during review and after approval.
- Owner pages: `/tutor/preview` shows the public view, keeps the Meet link private, and never invents ratings or activity.
- Admin:
  - `/admin/tutors` queue and `/admin/tutors/[id]` review detail with a readiness checklist;
  - approve/reject decisions only from `PENDING_REVIEW`;
  - approve re-checks readiness; reject requires a written reason;
  - both write `AuditLog` rows (`TUTOR_APPROVED`, `TUTOR_REJECTED`) and send warm emails;
  - rejected tutors see the reason and can resubmit.
- Slug generation with collision handling (`src/lib/slug.ts`).
- No schema migration was needed; the profile photo reuses `User.avatarKey`.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 55 unit tests passing (new: tutor validation, slug, upload rules, readiness).
- `npm run test:integration` — 4 tests passing, including draft → submit → reject → resubmit → approve with audit rows, and the unverified-email submission block.
- `npm run build` — succeeds; all new tutor/admin/media routes present.
- Manual flow against the connected dev database:
  - uploaded a valid PNG photo and MP4 demo video through the local driver;
  - `text/html` upload rejected in the browser with a warm message;
  - a 51 MB video rejected by the server (`INVALID_UPLOAD`, “keep it under 50 MB”);
  - rate `400` and a Zoom URL rejected before submit;
  - draft saved, submitted, and shown as `PENDING_REVIEW`;
  - owner preview hid the Meet link and showed the private note;
  - admin queue/detail showed every readiness item as “Ready”;
  - admin rejection stored the reason, sent the email, and wrote `TUTOR_REJECTED`;
  - tutor saw the reason and resubmitted;
  - admin approval wrote `TUTOR_APPROVED`, sent the email, and the tutor page showed the approved state.
- True 390×844 viewport via headless Edge + CDP:
  - `/tutor/profile` (editor and summary), `/tutor/preview`, `/admin/tutors`, and `/admin/tutors/[id]` all reported `innerWidth: 390`, `scrollWidth: 390`, and no overflowing elements;
  - screenshots reviewed for the editor, preview, queue, and detail pages.
- Temporary manual-test accounts, profiles, uploads, and helper scripts were removed after verification.

**Notes**

- `STORAGE_DRIVER=local` is dev-only; production requires R2 and all `R2_*` variables. A live R2 upload smoke is still pending real credentials.
- The Meet link stays hidden from students until payment is confirmed.

### 2026-10-20 — Milestone 3

**Built**

- Server-side search service (`src/server/services/search-service.ts`):
  - eligible tutors are `APPROVED`, complete, priced ৳150–৳350, and attached to a user who is not banned or currently suspended;
  - filters: `q` (name, course name, university code), exact university, female-only, and optional min/max price;
  - fetches at most 200 eligible rows, scores in TypeScript, sorts, and paginates 20 per page in memory (D018/D035);
  - the public select never reads `meetLink`, `user.email`, or moderation fields.
- Ranking helpers in `src/lib/search.ts`, weights in `src/config/quality.ts`:
  - rating ×6, completed sessions capped at 50 ×0.5, completion rate ×20, demo +10, newcomer +5;
  - tie-break: review count desc, then newest profile; price is never a ranking signal.
- `/search`:
  - server-rendered GET filter form (query, university, female-only, optional price range);
  - mobile-first tutor cards with photo, name, university/department, first three courses, rate, and a rating or honest “New tutor” label;
  - result count, pagination that preserves filters, and a warm zero-result state.
- `/tutors/[slug]`:
  - server-rendered public profile for approved tutors only; pending, rejected, suspended, banned, incomplete, and missing profiles return `notFound()`;
  - photo, name, studies, bio, courses, rate, honest rating/session values, demo video, reviews placeholder, and an honest availability note;
  - disabled “Book a session” CTA with “Booking opens soon” copy; no `/book` route was created;
  - `generateMetadata` with title, description, canonical URL, Open Graph, and Twitter tags;
  - the Meet link and email are never selected or rendered.
- SEO/discovery: `robots.ts` disallows private routes; dynamic `sitemap.ts` lists the public pages plus approved tutor slugs only.
- Opt-in `npm run seed:dev`:
  - refuses to run in production, uses `@example.test` emails, labels every profile “(dev seed)”, and is idempotent;
  - creates 24 varied approved profiles (universities, departments, genders, rates, ratings, session counts) plus one pending and one rejected profile;
  - writes tiny generated placeholder photos and demo videos to `.uploads` for the local driver.
- Added 23 unit tests and 7 integration tests.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 78 unit tests passing (23 new).
- `npm run test:integration` — 11 tests passing with `TEST_DATABASE_URL`, covering eligibility, score order, university/female/price/query filters, result privacy, profile visibility, and sitemap slugs.
- `npx next build` — succeeds. `/search` and `/tutors/[slug]` are dynamic, `/robots.txt` is static, and `/sitemap.xml` is dynamic. No Prisma in `.next/static`; the only Meet-link string in a client chunk is the M2 profile-form validator.
  - `npm run build`’s `prisma generate` step hit the documented Windows `EPERM` because a pre-existing dev server on port 3000 held the Prisma engine DLL. That process could not be stopped (`Access is denied`), and there were no schema changes, so the existing generated client was used for the build.
- Manual smoke with `seed:dev` against the connected dev database:
  - 25 approved tutors total (24 seeded + 1 existing) → page 1 showed 20, page 2 showed 5;
  - university, female-only, price, and query filters returned the right subsets; pagination links kept the filters;
  - zero-result search showed the warm, useful state;
  - a profile opened from search; a newcomer showed “New tutor” and “No sessions yet”;
  - raw HTML of search, profile, and sitemap contained no `meet.google.com` or `@example.test`;
  - pending and rejected seeded profiles returned 404;
  - the disabled CTA read “Booking opens soon…” and was not a link;
  - `robots.txt` disallowed private routes; `sitemap.xml` listed public pages and approved slugs only.
- True 390×844 viewport via headless Edge + CDP: `/search`, filtered search, zero results, page 2, and a profile all reported `innerWidth: 390`, `scrollWidth: 390`, and no overflowing elements; screenshots reviewed.
- Removed the seeded accounts, generated media, screenshots, CDP script, and Edge profile after verification.

**Notes**

- No new environment variables. `NEXT_PUBLIC_APP_URL` already existed and now also drives canonical URLs, Open Graph URLs, robots, and the sitemap.
- Booking was intentionally disabled until M4.

### 2026-10-20 — Milestone 4

**Built**

- One config source, `src/config/booking.ts`: `Asia/Dhaka`, 60-minute sessions, 30-minute slot/availability increments, 2-hour minimum lead, 30-day horizon, 15-minute hold, 60-minute minimum window, 40-window cap, 200-slot display cap. `ACTIVE_BOOKING_STATUSES` mirrors the raw partial unique index.
- Weekly availability:
  - `GET`/`POST /api/tutor/availability` and `PATCH`/`DELETE /api/tutor/availability/[id]`, all Zod-validated with same-origin checks and a per-user rate limit;
  - tutor-only and ownership checks; mutations require an `APPROVED` profile (`AVAILABILITY_LOCKED` otherwise) while the owner can still read saved hours;
  - 30-minute steps, 60-minute minimum, overlap and duplicate-start rejection with warm messages;
  - `/tutor/availability` with an editor grouped by day, inline add/edit/remove, and a saved-hours explainer for unapproved profiles.
- Pure scheduling library (`src/lib/slots.ts`, `src/lib/availability.ts`):
  - `generateSlots()` takes injected `now`, explicit `Asia/Dhaka`, windows and busy ranges; no database access;
  - sessions start on the Dhaka wall-clock hour even when a window starts or ends on `:30`;
  - lead and horizon boundaries are inclusive; overlapping/duplicate windows never duplicate slots; busy overlaps are excluded;
  - server-side Dhaka date/time labels and grouping so client hydration matches, including a `Midnight` label for `1440`.
- Booking:
  - `/book/[slug]` loads an eligible, complete, approved tutor and offers course selection plus real Dhaka-time slot buttons; honest empty state when nothing is open;
  - `POST /api/bookings` requires a verified `STUDENT` account (banned/suspended → `ACCOUNT_RESTRICTED`, tutor/admin → `STUDENT_ONLY`), blocks self-booking, validates course ownership, and re-generates slots at request time so only genuinely offered times are accepted;
  - creates `Booking` + `Payment` in one transaction with a 15-minute hold, `PENDING_PAYMENT`, server-computed `sessionFee`, and snapshotted `hourlyRate`/`sessionFee`; client price and duration are ignored;
  - catches `P2002` on the partial index and returns the warm “That slot was just taken” message; expired holds for that tutor are swept first so the index is free;
  - provisional payment row: `provider MANUAL`, `status PENDING`, `amount = amountDue = sessionFee`, `commission 0`, `tutorPayout = sessionFee` until M5.
  - `/bookings/[id]` is participant-only (student or tutor), shows status copy, a live hold countdown, the booking code, Dhaka date/time, and fee; no Meet link or email is selected;
  - unpaid cancel is guarded to the owning student while the hold is live; it sets `CANCELLED` + `STUDENT_EARLY` and the payment to `FAILED` (no money moved);
  - dashboard shows recent student bookings with links; `/book` is behind the auth middleware; the tutor header links to availability.
- Public profile CTA now links to `/book/[slug]` with the next open time only when a real slot exists. With no slots it keeps a disabled “Book a session” button and honest copy.
- `/api/cron/tick`:
  - accepts `Authorization: Bearer <CRON_SECRET>` or `?secret=<CRON_SECRET>`, compared with `timingSafeEqual`;
  - returns 503 when the secret is unset and 401 for a missing/wrong secret;
  - expires `PENDING_PAYMENT` holds whose `holdExpiresAt <= now` with a guarded `updateMany`, marks pending payments `FAILED`, and is safe to run repeatedly (second run returns `expired: 0`).
- No schema migration and no new environment variables. The existing `AvailabilityWindow`, `Booking`, `Payment`, and `Booking_active_tutor_start_key` index were sufficient.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 108 unit tests passing (30 new): Dhaka day rollover, on-the-hour starts, `:30` window boundaries, lead/horizon edges, busy overlaps, duplicates, window shape/overlap rules, fee math, hold expiry/cutoff, booking codes.
- `npm run test:integration` — 19 tests passing against `TEST_DATABASE_URL` (8 new): two concurrent bookings for the same slot produce exactly one winner, an expired hold frees the slot, unpaid cancel frees the slot, invalid/unoffered slots are rejected, wrong course is rejected, non-approved tutors cannot be booked, banned/suspended students are blocked, and non-participants cannot read or cancel a booking.
- `npx next build` — succeeds with `/tutor/availability`, `/book/[slug]`, `/bookings/[id]`, the availability and booking APIs, and `/api/cron/tick`. (`npm run build` would still hit the documented Windows Prisma `EPERM` while a dev server holds the engine DLL; there were no schema changes.)
- Cron smoke: no secret → 401, wrong query secret → 401, valid Bearer secret → 200 `{"expiredHolds":0}`.
- True 390×844 viewport via headless Edge + CDP:
  - `/tutor/availability` reported `innerWidth: 390`, `scrollWidth: 390`, and no overflowing elements;
  - added a Wednesday 1:00 PM–5:00 PM window, edited it to 2:00 PM–6:00 PM, saw the warm overlap error for a 5:00 PM–7:00 PM attempt, then removed it; the database matched each step;
  - the tutor with slots showed a real “Book a session” link; an approved tutor with no windows showed the disabled fallback;
  - `/book/m4-smoke-tutor` rendered real Dhaka slots; holding the first slot created a `PENDING_PAYMENT` booking, the detail page showed a live 14:51 countdown, the booked time disappeared from the list, no Meet link appeared in the HTML;
  - cancelling turned the booking into `CANCELLED`, the payment into `failed`, and the slot returned immediately.
- Removed the temporary tutor/student accounts, availability rows, booking and payment, uploaded photo, screenshots, CDP script, and Edge profile after verification.

**Notes**

- The pre-existing dev server on port 3000 returned 500 for `/login` and `/tutors/[slug]` after hot-reloading M4; a fresh `npm run dev` on 3001 rendered everything correctly. Restart dev after a large change rather than trusting a long-lived hot-reload session.
- Tutors do not yet have a bookings list page; the booking detail is reachable by direct link (M5 notifications will make this natural). This is an intentional M4 gap.
- Payment submission is deliberately not built. The detail page says payment instructions are not open and nothing has been charged.
- `vercel.json` was not added because there is no Vercel project yet. The cron schedule and setup are documented in `docs/HANDOFF.md`.

### 2026-10-21 — Milestone 5

**Built**

- One money-policy source, `src/config/payments.ts`: 15% commission, 12-hour payment review, ৳20 tutor-no-show goodwill, and the student cancellation ladder (100% at ≥24h, 90% at ≥4h, 70% at ≥1h, 50% under 1h). Percentages are floored and applied to integer taka.
- Pure helpers in `src/lib/money.ts` for commission, payout, cancellation splits, refunds, and the invariant `sessionRefund + tutorCompensation + platformRetained = amountDue` (goodwill excluded).
- Explicit payment/cancellation transition matrices in `src/lib/payment-transitions.ts`, plus Zod schemas in `src/lib/validation/payment.ts`.
- A `PaymentProvider` interface and a manual provider in `src/server/payments/provider.ts`. `PAYMENT_PROVIDER=bkash` fails with a clear “not available yet” error; there are no network calls in M5.
- Student flow on `/bookings/[id]`:
  - bKash instructions with the booking code as reference, the platform number, and an honest unconfigured state that disables submission when `PLATFORM_BKASH_NUMBER` is empty;
  - a live 15-minute hold countdown and a form for sender phone, trx ID, claimed integer amount, and optional note;
  - same-origin + per-user rate limit + Zod validation, with server-side normalization of phone and trx ID;
  - guarded `PENDING_PAYMENT → PAYMENT_SUBMITTED` and `PENDING → SUBMITTED`, a 12-hour `paymentReviewExpiresAt`, duplicate/lapsed-hold refusal, and an admin alert email.
- Admin payment verification at `/admin/payments` and `/admin/payments/[id]`:
  - confirm recomputes the exact amount, commission, and tutor payout; snapshots `Booking.meetLink`; sets `HELD` + `CONFIRMED`; writes an audit row; emails both parties. A second sequential confirm is idempotent and sends no duplicate email.
  - reject requires a reason. No money received → booking `EXPIRED`, payment `FAILED`. Money received → booking `EXPIRED`, payment `REFUND_PENDING`, a full SESSION `Refund`, and a `PAYMENT_REJECTED` audit row.
- Confirmed-booking cancellation:
  - the student sees the exact refund/comp/tutor/platform split before confirming;
  - a guarded transaction sets `CANCELLED` with the right `CancellationReason`, creates PENDING `Refund` and `Payout` rows as needed, and updates the payment to `REFUND_PENDING`;
  - admin cancel and both no-show paths use the same money engine.
- Refund and payout queues at `/admin/refunds` and `/admin/payouts`:
  - a paid refund records the real bKash transaction ID and updates `Payment.refundedAmount` from SESSION refunds only, then sets `REFUNDED` or `PARTIALLY_REFUNDED` without ever exceeding `amountDue`;
  - a paid payout is only allowed from `PENDING`, marks `PAID`, and releases the payment unless session refunds exist;
  - double-pay and cross-state actions are rejected cleanly; every action writes an audit row.
- Admin booking detail at `/admin/bookings/[id]` with cancellation, tutor-cancel, student-no-show, and tutor-no-show actions. A tutor no-show grants 100% refund + ৳20 platform-funded goodwill, no payout, and a `NO_SHOW` strike; a student no-show grants 0% refund, 50% tutor compensation, and a strike.
- `/api/cron/tick` now also expires lapsed payment reviews: guarded, idempotent, and deduped through `EmailLog.dedupeKey` so one booking gets exactly one refund and one email.
- Meet links remain hidden until confirmation. After confirmation, participants see the snapshotted `Booking.meetLink`, not a live tutor-profile link.
- No schema migration was needed. Email logging uses an injected Prisma client in integration tests so they do not write to the dev database.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 138 unit tests passing (30 new): commission floors, cancellation boundaries at 24h/4h/1h, no-show splits, the money invariant, legal/illegal transitions, and payment/admin validation.
- `npm run test:integration` — 30 tests passing against `TEST_DATABASE_URL` (11 new): submit evidence, duplicate refusal, confirm idempotency, reject with/without money, student cancel with exact splits, refund paid and capped, payout paid/released, both no-show paths, review expiry, and duplicate-email prevention.
- `npx next build` — succeeds; all M5 student, admin, and cron routes appear in the output. (`npm run build` can still hit the documented Windows Prisma `EPERM` while a dev server holds the engine DLL; there were no schema changes.)
- Manual E2E against the connected dev database:
  - held a future slot, saw the 15-minute countdown and honest instructions, submitted normalized evidence (`bkh e2e 8821` → `BKHE2E8821`), and saw `payment submitted`;
  - admin confirmed; booking became `CONFIRMED`, payment `HELD`, commission ৳30, payout ৳170, Meet link snapshotted; both parties appeared in the email log;
  - student cancelled with an exact ৳200 refund shown before confirming; booking `CANCELLED`, payment `REFUND_PENDING`, one SESSION refund row;
  - admin marked the refund paid; payment became `REFUNDED` with `refundedAmount = 200`;
  - a second booking was confirmed and a student no-show produced a ৳100 PENDING payout; paying it set the payout `PAID` and the payment `RELEASED`;
  - a third booking submitted the wrong claimed amount; admin rejected with “money received” checked; booking `EXPIRED`, payment `REFUND_PENDING`, full SESSION refund, and the rejection email was written to `.emails/`.
- True 390×844 viewport via headless Edge + CDP: the student payment form, admin payment detail, refund queue, payout queue, and admin booking detail all reported `innerWidth: 390`, `scrollWidth: 390`, and no horizontal overflow; screenshots were reviewed.
- Temporary users, tutor/profile/course/availability rows, five bookings, five payments, refunds, payouts, audit/email logs, `.emails/` output, CDP screenshots/scripts/profile, and helper scripts were removed after verification. The database was left with zero fixture bookings, payments, refunds, and payouts.

**Notes**

- M5 is manual and human-reviewed. There is no bKash merchant API integration, no completion/auto-release, no reminders, no chat, no reviews, and no disputes UI; those belong to M6–M11.
- A confirmed session does not create a `Payout` row by itself. Payouts are created by cancellation/no-show paths and by completion/auto-release in M7. The tutor's `tutorPayout` is snapshotted on the payment at confirmation.
- Cancellation boundaries use the higher tier at exactly 24h/4h/1h and the lower tier just inside.
- Payment amount and commission are always recomputed server-side; the student's claimed amount is evidence only, never the source of money.
- Refund `refundedAmount` counts SESSION refunds only. Goodwill never reduces `amountDue` and is paid as cash.

### 2026-10-21 — Milestone 6

**Built**

- Persisted booking chat using the existing `Message`, `FraudFlag`, and `ChatReport` models. No schema migration was needed.
- Participant-only chat access from `PENDING_PAYMENT` onward. A third user gets a 404 rather than a 403 so booking existence is not leaked.
- Terminal bookings (`COMPLETED`, `CANCELLED`, `EXPIRED`) become read-only immediately and close to participants seven days after the terminal timestamp. Admins always retain read access.
- `GET`/`POST /api/bookings/[id]/messages`:
  - verified-user + participant checks;
  - Zod validation, 2,000-character cap, trimmed content;
  - same-origin guard;
  - 20 messages/minute/user through the in-memory limiter plus a database timestamp count;
  - message + nested flags written atomically without an interactive transaction, then Pusher triggered best-effort.
- `POST /api/bookings/[id]/report` with the five categories (`HARASSMENT`, `INAPPROPRIATE`, `ACADEMIC_DISHONESTY`, `SPAM`, `OTHER`), optional note, one open report per reporter per booking, and an admin `REPORT_ALERT` email.
- `POST /api/chat/auth`: private `private-booking-{bookingId}` channel authorization, participant + read-window checks, and a clean 503 when Pusher is not configured.
- Pusher helpers:
  - official `pusher@5.3.4` server SDK and `pusher-js@8.6.0` client;
  - messages persist before triggering;
  - trigger failures are logged and never fail the write;
  - polling remains the transport when Pusher is absent.
- Chat UI on `/bookings/[id]`:
  - server-rendered initial transcript, own/other bubbles, Dhaka timestamps, empty state;
  - live composer, disabled/read-only states, character count, and warm errors;
  - non-overlapping 8-second polling with a visibility refresh;
  - private-channel subscription when configured, plus a slower safety poll;
  - one-tap report dialog with category radios, optional note, and a human confirmation after sending.
- Advisory keyword detection in `src/lib/flags.ts` for BD mobile numbers (local, `+880`, `880`, spaces/dashes), `bkash` (including `বিকাশ`), and `whatsapp` (including spaced/Bangla forms). It sets `Message.flagged`/`flagReason` and creates one `FraudFlag` per type with `matchedText`.
- Admin safety queues:
  - `/admin/flags` with sender, booking, message excerpt, matched text, and transcript link;
  - `/admin/reports` with category, reporter/reported user, booking context, note, and transcript link;
  - `/admin/bookings/[id]#chat` transcript with every message in order, matched-text chips, and all reports on the booking;
  - queues are read-only in M6; resolution actions belong to M9.
- `/tutor/bookings` and a tutor dashboard sessions card so tutors can reach the chat without a direct link.
- Deduped `FLAG_ALERT` and `REPORT_ALERT` emails through `sendTrackedEmail`.
- `vitest.config.ts` now allows 60 seconds per test because the remote Supabase pooler can exceed Vitest's 5-second default.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 150 unit tests passing (12 new): phone formats and false positives, bKash/WhatsApp detection, duplicate suppression, channel name, and the seven-day read-only window.
- `npm run test:integration` — 35 tests passing against `TEST_DATABASE_URL` (5 new): participant persistence and third-user denial, three flag types with alert context, 21st-message refusal, terminal read-only/closed behavior, report context, and duplicate-report refusal.
- `npm run build` — succeeds; chat, report, Pusher auth, admin flags/reports, and tutor bookings routes appear in the output.
- True 390×844 headless Edge/CDP smoke with two separate browser profiles and an admin profile:
  - student and tutor exchanged three messages with Pusher absent; each arrived through the 8-second polling fallback;
  - a third user received 404 on read, send, and report;
  - the reporter saw “Report sent. A human on our team will read this chat and follow up…”;
  - the flag queue showed phone, bKash, and WhatsApp with `01712-345678` matched;
  - the report queue showed the category, both people, the note, and the booking code;
  - the admin transcript showed all three messages in order with matched-text chips and the report context;
  - every checked page reported `innerWidth: 390`, `scrollWidth: 390`, and no horizontal overflow;
  - screenshots were reviewed, including the composer and report dialog.
- Pusher live delivery was not exercised because the local Pusher credentials are empty. Polling, persistence, reload recovery, and the unconfigured auth fallback were verified. Add real credentials and repeat the two-browser check before launch.
- Temporary users, tutor/profile/course, booking, payment, messages, flags, report, email logs, `.emails/`, screenshots, CDP scripts, Edge profiles, and seed/cleanup helpers were removed after verification.

**Notes**

- Chat is available before payment so student and tutor can coordinate; it is not a payment bypass. Meet links remain hidden until admin confirmation.
- The 20/minute limit counts a user’s messages across bookings and is enforced in memory and against `Message.createdAt`.
- Admin transcripts are read-only. No route edits or deletes messages, flags, reports, or email logs.
- Keyword flags are advisory only. A legitimate bKash refund conversation can trigger one; admins read context before acting.

### 2026-10-21 — Milestone 7

**Built**

- Both-party completion on `/bookings/[id]`:
  - confirmation opens only after `endAt` and only for `CONFIRMED` or `COMPLETION_PENDING`;
  - the first confirmation moves the booking to `COMPLETION_PENDING`; the second completes it;
  - one `Payout` row is created from the payment’s snapshotted `tutorPayout`, guarded by the booking status and the unique `Payout.bookingId`;
  - repeated taps are idempotent and a third user gets 404.
- Participant dispute initiation at `POST /api/bookings/[id]/dispute`:
  - six reasons plus a 10–2,000 character note;
  - guarded move to `DISPUTED` with `disputedAt`, one `Dispute` row, and an audit row;
  - disputes cannot open after completion, and confirmation/auto-release are blocked while open.
- Completion timing helpers in `src/lib/completion.ts`: `reminderWindow`, `autoReleaseAt`, `isAutoReleaseDue`, and `canConfirmCompletion`, all pure and tested with an injected `now`.
- Cron services in `src/server/services/completion-service.ts`:
  - `autoCompleteDueBookings` at `endAt + 12h`, guarded and exactly-once;
  - `markCompletionPending` for finished sessions, with one prompt per party through `EmailLog.dedupeKey`;
  - `sendDueReminders` for T-24h and T-2h, including the snapshotted Meet link.
- Email retry task in `src/server/services/email-retry-service.ts` with an atomic `FAILED → PENDING` claim, a three-attempt ceiling, and stored rendered payloads.
- `EmailLog.subject`, `html`, and `text` plus migration `20261021000000_m7_email_retry_payload`. `sendTrackedEmail` now stores the exact rendered message so a retry keeps any one-time link intact.
- `/api/cron/tick` now runs hold expiry, payment-review expiry, auto-release, completion-pending prompts, reminders, and email retries in one idempotent pass. Auto-release runs before completion prompts so a booking older than 12 hours does not receive a pointless “how did it go?” email on the same tick.
- Warm email templates for the 24-hour reminder, 2-hour reminder, and completion prompt, with Dhaka timestamps and the Meet link.
- Read-only admin dispute queue at `/admin/disputes`, plus dispute/confirmation context on `/admin/bookings/[id]`. Resolution actions remain in M9.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 155 unit tests passing (5 new): reminder boundaries, the 12-hour auto-release boundary, confirmation timing, and dispute validation.
- `npm run test:integration` — 42 tests passing against `TEST_DATABASE_URL` (7 new): two-party completion with one payout, repeated confirmation, 12-hour auto-release with a repeat run, dispute blocking payout/auto-release/confirmation, one reminder per party per window on two cron runs, one completion prompt per party on two runs, and a bounded email retry.
- `npm run prisma:deploy` — applied `20261021000000_m7_email_retry_payload` to the connected Supabase dev database.
- `npm run build` — succeeds with the new completion/dispute routes and `/admin/disputes`.
- True 390×844 headless Edge/CDP smoke:
  - student and tutor both confirmed a finished booking; the page then rendered `completed` with a pending ৳187 payout;
  - the student opened a concern from a second booking; the page became `disputed` with “A concern is with our team” and the payout paused;
  - `/admin/disputes` showed one open dispute with reason, note, payment, no payout, and a transcript link;
  - every checked page reported `innerWidth: 390` and `scrollWidth: 390` (no horizontal overflow);
  - screenshots of the completion panel, dispute form, disputed booking, and admin queue were reviewed.
- Temporary smoke users, tutor profile, two bookings, payment/payout/dispute rows, email logs, CDP scripts, and Edge profiles were removed after verification.

**Notes**

- `EmailLog` rows created before this migration have no stored payload, so the retry task skips them. New tracked emails always store the rendered subject, HTML, and text.
- Reminders only go to `CONFIRMED` bookings. A disputed booking intentionally receives no reminder or completion prompt.
- `DISPUTED` is a terminal-info state while a case is open. M9 now owns resolution and the money movements; M7 only blocks confirmation and auto-release.
- Auto-release and confirmation both use the same `finaliseCompletion` helper, so they cannot create a payout twice.

### 2026-10-21 — Milestone 8

**Built**

- Review policy and pure helpers in `src/config/reviews.ts` and `src/lib/reviews.ts`: student-only eligibility, one review per completed booking, 1–5 rating validation, visible-only aggregate math, and reviewer display names shortened to first name + last initial.
- `review-service.ts`:
  - `createReview` finds the booking by `id + studentId`, so tutors and unrelated students get a warm 404 instead of a review path;
  - the `Review.bookingId` unique index plus a duplicate pre-check return a 409 with a human message;
  - the tutor `TutorProfile` row is locked, the review is created, and the aggregate is recomputed inside one transaction;
  - hide/unhide requires a reason for hiding, writes `REVIEW_HIDDEN`/`REVIEW_UNHIDDEN`, and recomputes the aggregate immediately.
- Student UI on `/bookings/[id]`: a rating selector, optional 1,000-character note, inline success/error state, a read-only review card after submission, and the hidden-review reason from the team.
- Public profiles now render up to 20 visible reviews with reviewer names shortened; hidden reviews are excluded from the list and aggregate. The rating count reflects all visible reviews, so the list can be shorter than the count.
- Admin `/admin/reviews`: low ratings (3 or below) are list-only, hidden and recent reviews are visible with context, and hide/unhide actions update the public profile and tutor aggregate.
- Admin `/admin/users` search/list and `/admin/users/[id]` detail, plus `moderation-service.ts`:
  - manual strikes with type, reason, audit row, and active-strike history;
  - tutor warnings create a `WARNING` strike and send the new `TUTOR_WARNING` email once per strike;
  - suspend (1–365 days), ban, and restore with reason, `sessionInvalidBefore`, and `USER_SUSPENDED`/`USER_BANNED`/`USER_RESTORED` audit rows;
  - admin-target guards block self-moderation.
- `account-service.ts` adds `assertAccountActive`; review creation, booking creation, chat sending, and chat reporting now reject banned or currently suspended accounts with a warm 403.
- Completion increments `TutorProfile.sessionsCompleted` exactly once. Confirmed cancellation and both no-show paths increment `sessionsCancelled` exactly once.
- `/api/cron/tick` now sends review-request emails for completed bookings without a review, deduped by `booking:<id>:review_request_student`.
- Email templates for review requests and tutor warnings. Migration `20261021010000_m8_tutor_warning_email_type` adds `EmailType.TUTOR_WARNING`.
- The stale pre-M8 wording “one review from each participant” was corrected everywhere: only the student reviews, once, per D025.

**Verification**

- `npm run prisma:generate` — clean.
- `npm run prisma:deploy` — applied `20261021010000_m8_tutor_warning_email_type` to the connected Supabase dev database.
- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 165 unit tests passing (10 new): eligibility, tutor/unrelated-student rejection, incomplete and duplicate refusal, aggregate rounding, hidden-review exclusion, display names, and review/moderation validation.
- `npm run test:integration` — 49 tests passing against `TEST_DATABASE_URL` (7 new): create/duplicate/non-student/incomplete review, visible aggregate updates, hide/unhide recomputation, idempotent review requests, warnings and strikes, banned-user booking/chat rejection, and suspend/ban/restore audit rows.
- `npm run build` — clean production build with the new review and moderation routes.
- The integration script now runs files sequentially. In parallel mode the pre-existing completion-reminder test can see another test file's bookings in the shared database and over-count reminders; that is test isolation, not an app path. Sequential runs are deterministic.
- True 390×844 headless Edge/CDP smoke with separate student and admin sessions:
  - student submitted a 4/5 review; the booking page swapped to “Your review” and the public profile showed `4.0 / 5 from 1 review` with `Nusrat J.`;
  - admin hid the review with a reason; the public profile returned to the honest empty state, the booking page showed the hidden notice and reason, and `/admin/reviews` listed one hidden review;
  - admin sent a tutor warning; a `WARNING` strike appeared and the email was written by the console provider;
  - admin suspended a student for 7 days; the account page showed the suspension and `Restore account`;
  - admin made the review visible again; the public aggregate returned to 4.0 / 1 review;
  - every checked page reported `innerWidth: 390`, `scrollWidth: 390`, and zero overflowing elements; screenshots were reviewed.
- Temporary smoke users, tutor profile, booking, payment, review, strike, audit/email rows, CDP scripts, Edge profile, and screenshots were removed after verification.

**Notes**

- Low ratings do not trigger automatic warnings, strikes, or suspension. They are a review queue only, per the milestone scope.
- A hidden review stays in the database and is excluded from public reads and aggregates. Unhiding recalculates both immediately.
- Manual strikes do not increment `noShowCount`; only the existing tutor no-show path does.
- M8 kept admin account moderation intentionally small. M9 now owns dispute resolution, flag/report adjudication, the full user timeline, and the audit viewer.

### 2026-10-23 — Milestone 9

**Built**

- Dispute resolution at `/admin/disputes/[id]`, backed by `POST /api/admin/disputes/[id]/resolve` and `src/server/services/dispute-service.ts`:
  - the case page shows the booking status, payment amount/commission/tutor payout, existing refunds and payout, Meet-link join evidence, every chat message, all reports on the booking, both sides’ notes, and the resolution form;
  - four explicit outcomes: `RELEASE_FULL`, `RELEASE_PARTIAL`, `REFUND_FULL`, and `REFUND_PARTIAL`;
  - `RELEASE_FULL` refunds nothing and pays the full tutor payout; `RELEASE_PARTIAL` requires both a refund and a payout; `REFUND_FULL` refunds the full `amountDue` with no payout; `REFUND_PARTIAL` refunds between ৳1 and `amountDue - ৳1` with no payout;
  - the split validator enforces integer taka, `refundAmount + payoutAmount <= amountDue`, and `payoutAmount <= tutorPayout`, so a resolution can never overdraw held money;
  - releases end the booking as `COMPLETED`; refunds end it as `CANCELLED` with `CancellationReason.DISPUTE_REFUND`;
  - a resolution creates `PENDING` `Refund` and/or `Payout` rows for the normal money queues, updates the payment’s commission/tutor payout, increments `sessionsCompleted` or `sessionsCancelled` exactly once, and writes one `DISPUTE_RESOLVED` audit row with the whole split;
  - the service rejects an already-closed dispute, a booking that is no longer `DISPUTED`, a payment that is no longer `HELD`, an existing payout, or an existing refund, and the guarded updates make a second resolution fail cleanly;
  - resolution does not send bKash money directly and adds no new email type; the refund/payout queues remain the human money step.
- Flag and report adjudication from `/admin/flags` and `/admin/reports`:
  - a required 10–2,000 character note on every resolve/dismiss;
  - a flag can be resolved or dismissed with an optional strike; the flag itself never punishes anyone;
  - a report can be resolved or dismissed with an optional strike and, on resolve, an account action of `NONE`, `SUSPEND` (1–365 days), or `BAN`;
  - the strike and account action run in the same transaction as the report decision, write `STRIKE_ISSUED`, `USER_SUSPENDED`/`USER_BANNED`, and `REPORT_RESOLVED` audit rows, and apply the existing session-invalidation and account-status semantics;
  - admin-target guards still block self-moderation and actions against another admin.
- Expanded `/admin/users/[id]` with the account’s bookings, payments, disputes, reports, flags, strikes, join evidence, and audit trail, plus a read-only `/admin/audit` viewer:
  - filters for actor/text, action, entity type, and entity ID, with 50 rows per page;
  - every row shows the actor, action, entity, timestamp, and a collapsible metadata payload;
  - audit rows remain append-only; there is no edit or delete route.
- Money-queue search on `/admin/payments`, `/admin/refunds`, and `/admin/payouts` by booking code, name, trx ID, or phone, with a warm no-match state.
- Admin booking timeline at `/admin/bookings/[id]` covering creation, payment submission/confirmation, Meet-link clicks, completion, dispute, cancellation, refunds, and payouts. `POST /api/bookings/[id]/join` records a participant opening the snapshotted Meet link; the first click sets `studentJoinedAt`/`tutorJoinedAt`, and a click is evidence only, never proof of attendance.
- Middleware now returns a plain-text HTTP 403 for logged-in non-admins on `/admin` pages while unauthenticated visitors still redirect to `/login`; every admin API still calls `requireAdmin()`.
- Added the missing shared `.input` component style in `globals.css` so admin form controls render consistently instead of as native dark controls. This was found during the 390px smoke.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 172 unit tests passing (7 new in `tests/unit/admin.test.ts`), covering dispute split defaults and invariants, resolution validation, and admin queue/search parsing.
- `npm run test:integration` — 56 tests passing against `TEST_DATABASE_URL` (7 new): full release exactly once with audit, partial refund as a cancellation with a queued refund, full refund with no payout, flag resolution with an optional strike and both audit rows, participant-only Meet-link clicks with the first time preserved, report resolution with a strike and suspension exposed in the user audit, and submitted-payment queue search by booking code and trx ID.
- `npm run build` — clean production build with 33 pages, including `/admin/audit`, `/admin/disputes/[id]`, and `/api/bookings/[id]/join`.
- Manual smoke against the connected dev database, with a temporary admin/student/tutor fixture:
  - closed a dispute as a partial refund; the page said “Dispute closed. A ৳125 refund is waiting in the refund queue,” the booking became `cancelled`, and the refund queue held the new row;
  - resolved a keyword flag with a `WARNING` strike and confirmed the audit/user history;
  - resolved a safety report with a strike and a 7-day suspension; `/admin/users/[id]` showed both strikes, the suspension window, the reason, reports, flags, and audit rows;
  - searched the payment queue by booking code and by a non-matching term; the real row appeared and the no-match state read honestly;
  - filtered `/admin/audit?action=DISPUTE_RESOLVED` to the one resolution row and saw actor, entity, metadata, and timestamp;
  - opened the admin booking timeline and saw the payment, both join clicks, the concern, cancellation, and refund events in order;
  - logged in as the smoke student and requested `/admin`; the browser network log recorded HTTP 403 and the page body was “Forbidden.”
- True 390×844 viewport via headless Edge/CDP on `/admin`, the dispute case, reports, flags, audit, user detail, booking timeline, and searched payment queue: every page reported `innerWidth: 390`, `scrollWidth: 390`, and zero overflowing elements; screenshots were reviewed, including the audit form after the `.input` fix.
- Temporary smoke users, tutor profile, two bookings, two payments, one refund, one dispute, one flag, one report, two messages, two strikes, one join log, six audit rows, screenshots, CDP scripts, and the Edge profile were removed after verification. The smoke cleanup deliberately left the unrelated pre-existing tutor-approval audit row intact.

**Notes**

- M9 adds no schema migration and no new environment variables. It uses the existing `Dispute`, `FraudFlag`, `ChatReport`, `AuditLog`, and `SessionJoinLog` models.
- Dispute resolution is a one-way human decision. Reopening a resolved dispute and editing a payout/refund from the case page are intentionally unsupported; use the normal money queues.
- A flag is advisory. A strike is an explicit admin choice, and a report’s account action is a second explicit choice; neither is automatic.
- Admin denial is 403 for an authenticated non-admin, but unauthenticated `/admin` requests still redirect to login so the login flow stays friendly.
- `DISPUTED` remains the state while the case is open. Release outcomes move to `COMPLETED`; refund outcomes move to `CANCELLED` with `DISPUTE_REFUND`.
- The `.input` style is now shared. Use `className="input"` for admin form controls instead of relying on browser defaults.

### 2026-10-23 — Milestone 10

**Built**

- An honest public landing page at `/`:
  - a real search form that submits to `/search`, with the same course/code/name examples used elsewhere;
  - trust numbers from `getLandingStats()` using `eligibleTutorWhere()`, the same rule as public search; zero values are omitted and a zero-tutor state says plainly that we are onboarding the first tutors, with no invented counts or placeholder reviews;
  - three featured tutors from the public `searchTutors` projection (max 3), or an honest empty state if none are approved;
  - how-it-works steps, a refund callout whose percentages come from `STUDENT_CANCELLATION_LADDER` and `TUTOR_NO_SHOW_GOODWILL_BDT`, a tutor CTA, and eight plain-language FAQs;
  - session-aware hero CTAs for guests, students, tutors, and admins, so a signed-in student is not shown “Create a student account” again. The tutor CTA is hidden for students and admins.
- Four policy pages from one registry (`src/config/policies.ts`) and one content module (`src/config/policy-content.ts`): Academic Integrity, Terms, Refund, and Privacy. The refund table reads the money config directly so copy cannot drift from the engine. Policy links appear in the footer, signup consent, booking payment section, cancellation quote, chat report dialog, and policy index.
- Mobile polish: a mobile-only bottom navigation for guest/student/tutor/admin roles, a skip link, a header that trims secondary links below `md`, a 44px minimum control height, 16px inputs (no iOS zoom), reduced-motion support, and safe-area padding.
- Loading skeletons for the app and public groups, a warmer 404, an app error boundary, and a root `global-error` fallback with inline styles so it renders without the app CSS.
- Production configuration and headers:
  - a nonce-free CSP in `config/security-headers.js`, shared by `next.config.js` and the unit tests, with production-only HSTS and `'unsafe-eval'` only in development;
  - the R2 public origin for images/media and the R2 upload origin in `connect-src`, plus Pusher HTTPS/WSS;
  - `npm run check:launch`, a secret-free PASS/WARN/FAIL gate for the production environment.
- `docs/LAUNCH.md` (Resend, R2 CORS, Pusher, Vercel, cron, headers, rate limits, soft-launch smoke, Lighthouse, rollback, manual steps) and `docs/ADMIN_RUNBOOK.md` (daily queues, money, disputes, safety, incidents), plus cron examples for Vercel Pro and Hobby/external schedulers.
- `NEXT_PUBLIC_SUPPORT_EMAIL` is optional and falls back to the address parsed from `EMAIL_FROM`. Nothing else is new in `.env.example`.
- Rate limits on unpaid cancellation and Meet-link opens.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 188 unit tests passing across 20 files (16 new in `tests/unit/launch.test.ts`), covering the policy registry, payment-config-derived refund copy, honest stat filtering, CSP assembly (including R2 upload/media origins), and launch readiness.
- `npm run test:integration` — 57 tests passing across 9 files in 774.75s against `TEST_DATABASE_URL`, including the new landing stats/featured test that proves pending, suspended, and hidden rows are excluded.
- `npm run build` — clean production build, 34/34 static-generation tasks, with the policy pages rendered per request as intended.
- `npm run check:launch` in development — 8 pass, 8 warnings, 0 failures. The warnings are the expected local gaps (HTTP URL, console email, local storage, no R2/Pusher/support address) and are documented as launch steps.
- True 390×844 headless Edge/CDP smoke on the landing page, policy index, all four policy pages, search, an empty search result, register, login, the student dashboard, and a confirmed booking with chat: every measured page reported `innerWidth: 390`, `scrollWidth: 390`, and zero horizontal overflow. The bottom nav showed the correct four links for guest and student roles, the chat report dialog measured 358px wide and fit inside the viewport, and the register form measured 16px inputs, 50px input height, and a 44px submit button. Screenshots were reviewed.
- After the final session-aware CTA change, the landing page was re-checked as a guest and as a signed-in student: correct CTAs, no horizontal scroll.
- Temporary smoke student, booking, payment, two messages, screenshots, CDP scripts, and the Edge profile were removed after verification.

**Notes**

- M10 adds **no migration**. It adds one optional environment variable, `NEXT_PUBLIC_SUPPORT_EMAIL`.
- The shared header reads the session for display and catches a failed read so public pages never crash. That catch also swallows Next’s dynamic-rendering signal, so `/policies/[slug]` uses `dynamic = "force-dynamic"` and no `generateStaticParams`. Without this, Next 14 prerendered the policy pages at build time with the logged-out header.
- At the time of M10, `docs/LAUNCH.md` still carried the Next.js 14 advisories (D030) and the unprovisioned Resend/R2/Pusher/Vercel services as open launch steps. D030 has since resolved the framework advisories; the provider steps are still open and nothing here claims they are done.
- The last verified commit before M10 is `541b84c`. The push is still blocked by missing GitHub credentials; no push success is claimed.

### 2026-10-24 — D030: Next.js 16 and React 19

**Built**

- Upgraded the runtime to `next@16.4.3`, `react@19.3.1`, and `react-dom@19.3.1`, and the tooling to `eslint@9.39.5`, `eslint-config-next@16.4.3`, `typescript@5.9.3`, `@types/react@19.3.0`, `@types/react-dom@19.3.0`, `@types/node@20.19.43`, `tsx@4.23.15`, `vitest@2.1.9`, and `postcss@8.5.31`.
- Converted 21 page components and 27 route handlers to the Next 16 async request API: `params` and `searchParams` are awaited Promises, including `generateMetadata`, the catch-all media key, and the admin detail pages.
- Replaced `src/middleware.ts` with `src/proxy.ts` and renamed the callback to `proxy`, keeping the same `withAuth` matcher, login redirects, and plain-text 403 for logged-in non-admins on `/admin`.
- Replaced the legacy `.eslintrc.json` and `next lint` with `eslint.config.mjs` and `eslint .`. Fixed the two new findings honestly: `Date.now()` moved into `isSuspensionActive()` so the render stays pure, and `global-error.tsx` keeps a documented `no-html-link-for-pages` exception because it renders outside the root layout and needs full-page recovery links.
- Let Next regenerate `tsconfig.json` (`jsx: react-jsx`, `.next/dev/types`). `next-env.d.ts` is now gitignored per the Next 16 docs, which call it a generated implementation detail; CI runs `npx next typegen` before lint and typecheck so a fresh checkout still gets route types. Kept `next-auth@4.24.15` (supports Next 16 and async `cookies()`/`headers()`), `zod@3.24.1`, and `vitest@2.1.9` (Vitest 5 needs Node `^22.12`) as separate future migrations.
- Added D043 and corrected the README and LAUNCH guidance that still described Next 14 as the locked stack.

**Verification**

- `npm run lint` — clean with ESLint 9.
- `npm run typecheck` — clean; also clean with `next-env.d.ts` and `.next/dev/types` removed, so a fresh checkout or CI typecheck does not depend on generated dev types. CI runs `npx next typegen` before lint/typecheck.
- `npm run test` — 188 unit tests passing across 20 files.
- `npm run test:integration` — 57 tests passing across 9 files in 837.94s against `TEST_DATABASE_URL` on the upgraded dependency set.
- `npm run build` — clean production build with 35 page routes and 41 API routes (15/15 static-generation tasks); `/policies/[slug]` stays dynamic, `/robots.txt` is static, and the build reports the `proxy` convention.
- `npm run check:launch` in development — 8 pass, 8 expected local warnings, 0 failures.
- Production `npm start` with the local `.env`: the built server returned the landing page with its streamed content and rendered the policy pages. `/search` correctly refused to render because `STORAGE_DRIVER=local` is not allowed in production; that is the pre-existing local-config guard, not an upgrade regression. Dev is the supported local smoke mode.
- True 390×844 headless Edge/CDP smoke: landing, policies index and all four policy pages, search, register, login, the signed-in student dashboard, and 404. Every measured page reported `innerWidth: 390`, `scrollWidth: 390`, `bodyScrollWidth: 390`, and no horizontal overflow; the fixed bottom nav was 57px high with four links; logged-out `/dashboard` went to `/login?callbackUrl=%2Fdashboard`; a logged-in student got `Forbidden` on `/admin`; `/api/auth/session` returned the student role; register fields measured 16px/50px and the submit button 44px.
- `npm audit` — the Next.js critical advisory is gone. Remaining: 6 moderate, 2 high, 2 critical. The criticals and one high are Vitest/tinypool/Vite development-only (fix needs Vitest 5 and Node 22); the other high is the Zod 3 memory-exhaustion advisory (fix needs Zod 4). Recorded in D043.
- Temporary smoke user, CDP script, screenshots, and the Edge profile were removed after verification.

**Notes**

- D030 adds no migration and no environment variable. Product behavior is unchanged.
- Next 16 uses Turbopack by default; `next dev` writes to `.next/dev`, while `next build`/`next start` use `.next`. `next-env.d.ts` is generated and gitignored; `next dev`, `next build`, or `npx next typegen` recreate it.
- `AGENTS.md` carries the managed Next.js block that `next dev` writes and re-adds; it is committed so the tree stays clean.
- Local production-mode smoke is limited by the deliberate `STORAGE_DRIVER=local` refusal. Use `npm run dev` for local UI smoke, or provide real R2 credentials.
- The D030 commit sits on top of M10 (`72aa0ac`) and was pushed to `origin/main` as `bd17703`; the remote-tracking ref records the push.

### 2026-10-27 — D044: Zod 4

**Built**

- Upgraded `zod@3.24.1` to `zod@4.6.7` exactly, so the runtime memory-exhaustion advisory fixed in 4.6.6+ cannot return through a routine install.
- Migrated every schema in `src/lib/validation` to the v4 params: `error` replaces `errorMap`, `invalid_type_error`, and `required_error`, and custom issues use `code: "custom"` instead of the removed `z.ZodIssueCode.custom`. No schema lost its existing user-facing copy.
- Email fields keep trim and lowercase, then run through `.pipe(z.email("..."))`, because v4 split string formats into top-level APIs.
- `optionalNote` in the payment schema now applies `.transform(...)` before `.optional()`, so an omitted note stays optional in the inferred input type instead of becoming required.
- Added two unit tests: a registration email is normalized before validation, and an omitted or blank `studentNote` parses to `undefined`.
- Updated `docs/DECISIONS.md` (D044), `README.md`, `docs/LAUNCH.md`, and the audit-debt notes so only the development-only Vitest/Vite items remain.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 190 unit tests passing across 20 files.
- `npm run test:integration` — 57 tests passing across 9 files in 651.43s against `TEST_DATABASE_URL` on Zod 4.
- `npm run build` — clean production build with 35 page routes and 41 API routes.
- `npm run check:launch` in development — 8 pass, 8 expected local warnings, 0 failures.
- `npm audit` — 3 moderate, 1 high, 2 critical, all in the development-only Vitest/Vite chain (`vitest`, `tinypool`, `vite`, `@vitest/mocker`, `esbuild`, `vite-node`). The Zod advisory is gone.
- True 390×844 headless Edge/CDP smoke on `/register` as a student and a tutor: `innerWidth: 390`, `scrollWidth: 390`, `bodyScrollWidth: 390`, no horizontal overflow; inputs measured 16px/50px and the submit button 44px. An empty submit returned the four existing warm messages, an invalid email returned “That email address doesn't look right.”, and a tutor without study details returned the custom gender, department, and year messages. All submissions were rejected with HTTP 400, so no account or database row was created; the temporary Edge profile and smoke script were removed.

**Notes**

- D044 adds no migration and no environment variable. The API error shape is unchanged: `src/lib/api.ts` still maps `ZodError.issues` to field errors.
- No UI copy or layout changed; the smoke re-confirmed the same messages at 390px.
- The D044 commit follows D030 (`bd17703`) and was pushed to `origin/main` as `6ef0de1`; both the local branch and the remote-tracking ref are at it.

### 2026-10-28 — Launch hardening

**Built**

- Lighthouse accessibility, best-practices, and SEO all scored 100 on the landing page, search, login, register, all four policy pages, the student dashboard, the admin console, the payment queue, user search, the audit viewer, review moderation, and the 404 page.
- True 390×844 headless Edge/CDP pass on seven public paths: every page reported `innerWidth: 390`, `scrollWidth: 390`, `bodyScrollWidth: 390`, and no horizontal overflow. The skip link, wordmark, and inline footer links are under 44px tall but meet the WCAG 2.5.8 24px target-size rules with their spacing; the primary controls were already 44px.
- Added `src/app/icon.svg` and confirmed browsers request and receive it, removing the `/favicon.ico` console 404.
- Bounded the in-memory rate limiter at 2,000 buckets, pruning expired entries at most once a minute and evicting the oldest active entries only under an extreme key spray. Added `rateLimitBucketCount()` for tests and capped the chat-auth channel.
- Added a 60/minute per-user limit to Pusher private-channel auth (`/api/chat/auth`).
- Security headers now include `Cross-Origin-Resource-Policy: same-origin`, `Origin-Agent-Cluster: ?1`, `X-Permitted-Cross-Domain-Policies: none`, and `browsing-topics=()` in place of the deprecated `interest-cohort`.
- `check:launch` now fails when `NEXTAUTH_SECRET` equals `CRON_SECRET`, and warns when `DATABASE_URL` has no explicit `sslmode=require` (or stricter). Documented the parameter in `README.md`, `.env.example`, and `docs/LAUNCH.md`.
- Added `docs/BACKUP_AND_RECOVERY.md`: Supabase backup/PITR expectations, manual `pg_dump`, a scratch-database restore drill with sanity queries, R2 media recovery, secret rotation, restore cadence, and incident severity/first-15-minutes/breach guidance. Linked it from launch, the admin runbook, and the README, and added data-loss and restore rows to the runbook's incident table.
- Added D045 recording the bounded-limiter, header, and backup-doc decisions.
- Raised the Vitest `hookTimeout` to 120s. Against the remote Supabase pooler this suite is latency-sensitive: one full run passed all 57 tests but the completion suite's 10-second cleanup hook timed out, and a later run hit the 20-second interactive-transaction timeout inside completion. Both files passed on rerun and the final full run was green; no product timeout was changed, and the temporary `m7-*` users from the failed runs were removed.

**Verification**

- `npm run lint` — clean.
- `npm run typecheck` — clean.
- `npm run test` — 194 unit tests across 20 files.
- `npm run test:integration` — 57 tests passing across 9 files (648.28s).
- `npm run build` — clean production build with 35 page routes and 41 API routes (16/16 static-generation tasks).
- `npm run check:launch` in development — 9 pass, 9 expected local warnings (including the new DATABASE_URL TLS warning), 0 failures.
- `npm audit` — unchanged: 3 moderate, 1 high, 2 critical, all development-only Vitest/Vite items in D043.
- The temporary admin/student smoke account and its session were removed; a follow-up query confirmed no leftover `m7-*` users. The Edge profile and smoke scripts were deleted.

**Notes**

- These changes do not alter product behavior, copy, money transitions, or the schema. Admin mutations remain guarded by `requireAdmin()` and audited, not rate-limited; a future admin limit should be database-backed.
- `assertSameOrigin` still allows requests with no `Origin` header, which keeps non-browser clients working; session cookies are `SameSite=Lax`, and NextAuth keeps its own CSRF token.
- The local `.env` does not include `sslmode=require`, so `check:launch` warns there by design. Production must set it; the docs and `.env.example` now show it.
- The backup procedure is documented but not yet drilled. `docs/LAUNCH.md` keeps the restore drill as an open manual launch step, and nothing here claims a backup exists.

### 2026-10-28 - Node 22 and Vitest 5

**Built**

- Raised the Node baseline to `>=22.12.0` in `package.json` and moved CI from Node 20 to Node 22.
- Upgraded `vitest@2.1.9` to `vitest@5.0.5` and `@types/node@20.19.43` to `22.20.5`. Added `vite@8.3.5` as a pinned dev dependency because Vitest 5 makes Vite a required peer.
- `npm audit` now reports 0 vulnerabilities; the critical Vitest/tinypool, high Vite, and moderate transitive advisories are gone.
- Reviewed the Vitest 2 to 5 breaking changes against this suite: no `vi.fn<T>` generics, no `test.sequential`, no unawaited `.resolves`/`.rejects`, no `toThrow("")`, no fake timers, no browser mode, and the only `vi.mock` is a top-level factory whose resolved implementation survives `clearMocks`.
- Updated `AGENTS.md` to the actual stack (Next.js 16, React 19, Vitest 5 on Node 22.12+) and the README requirement and security note.
- No production code, schema, API shape, copy, or environment variable changed.

**Verification**

- `npm run lint` - clean.
- `npm run typecheck` - clean against the Node 22 type definitions.
- `npm run test` - 194 tests across 20 files on Vitest 5.
- `npm run test:integration` - 57 tests across 9 files in 1094.5s (the same suite took 648s on Vitest 2; the extra time is remote Supabase pooler latency, not the runner).
- `npm run build` - clean production build: 35 page routes (34 `page.tsx` plus `_not-found`) and 42 API route handlers, compiled in 13.7s with 16/16 static-generation tasks and the `proxy` convention reported.
- `npm run check:launch` in development - 9 pass, 9 expected local warnings, 0 failures.
- `npm audit` - 0 vulnerabilities.

**Notes**

- The first unit run after the upgrade took 14.2s because Vite 8 built its dependency cache; the next run took 1.9s.
- Node 24.19.0 is installed locally; CI runs Node 22, which is the documented floor.
- This pass recounted the route table instead of copying it: there are 42 API route handlers (`src/app/api/**/route.ts`) and 35 page routes (34 `page.tsx` plus `_not-found`). Earlier entries said 41 API routes, which was an off-by-one in a hand count.

### 2026-10-29 - Two-account money smoke (local rehearsal)

**Ran**

- Created three labelled, dev-only accounts (`smoke-student-*`, `smoke-tutor-*`, `smoke-admin-*` at `@example.test`), an approved tutor profile at ৳300/hour with one course, and daily 08:00–22:00 Dhaka windows.
- Drove the real UI in headless Edge at a true 390×844 viewport through CDP device emulation: 6 phases, 39 page measurements, 0 horizontal overflow, screenshots captured per step.
- Booking A walked hold → payment evidence → admin confirm → student confirm → tutor confirm → review → payout. Its start and end were moved into the past in the dev database so completion would open; that is a smoke fixture, not app code.
- Booking B walked hold → payment evidence → admin confirm → student cancels 14 days out → admin marks the refund paid.

**Money results - 14/14 checks passed**

- Booking A: fee ৳300, commission ৳45 (15%), tutor payout ৳255, payout PAID, payment RELEASED, review 5 stars.
- Booking B: cancelled 24+ hours before start, so 100% refund of ৳300 PAID, payment REFUNDED, `refundedAmount` ৳300, no tutor payout.
- Platform retained ৳45 across both bookings, which is exactly the commission on the completed session and nothing on the fully refunded one.
- Admin audit: 2× `PAYMENT_CONFIRMED`, `PAYOUT_PAID`, `REFUND_PAID`. The console email provider logged 10 messages for the pair.

**Cleaned up**

- Deleted both bookings, their payments, the payout, the refund, the review, 8 audit rows, the email logs, the 3 accounts, the tutor profile, the course, 7 availability windows, the placeholder media, and the 10 generated email files. The database is back to 4 users, 1 tutor, 1 booking, 1 payment, 0 payouts, 0 refunds, 0 reviews, and 1 audit row.

**Notes**

- No bug found, so no app code, schema, copy, or environment variable changed.
- This was a rehearsal, not the launch smoke: it used the local bKash number and the console email provider. The two-phone smoke in `docs/LAUNCH.md` still needs real accounts and real amounts.

## Known bugs

- None known. M1–M10 flows, the Next.js 16 / React 19 upgrade, the Zod 4 migration, and the Node 22 / Vitest 5 migration pass lint, typecheck, unit and integration tests, the production build, manual smoke, and the 390px viewport check.
- No open security debt: `npm audit` reports 0 vulnerabilities after D046.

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
- Live Cloudflare R2 upload smoke (code path is built; needs real credentials).

## Blockers / waiting on

- Resend, R2, and Pusher accounts (fallbacks let us build; Pusher live delivery still needs a real two-browser check before launch).
- GitHub push access worked on retry: M9 (`541b84c`), M10 (`72aa0ac`), D030 (`bd17703`), and D044 (`6ef0de1`) are all on `origin/main`. If a future push fails with a credential prompt, run it from a shell that has GitHub access; the agent environment stores no credentials.
- Vercel project (needed for the production deploy; the cron plan depends on Hobby vs Pro).
- Real platform bKash number and support contact details. M5 handles the unconfigured state honestly; set both before launch.

- 2026-12-23: D090, a course a tutor drops is removed even if a booking or class used it. Unit and integration tests pass.
- 2026-12-23: D091, admins ask tutors to change marked profile sections; tutors are emailed and see the notes.
- 2026-12-24: D098, nightly encrypted database backup with restore test (tested locally; waits for Cloudflare, Supabase and GitHub setup).
