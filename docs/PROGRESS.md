# Progress

Last updated: 2026-10-20

## Status

- Phase 0 (understand): **done**
- Phase 1 (plan): **done — approved 2026-10-20**
- Milestone 1: **done — applied to Supabase; login/admin smoke passed**
- Milestone 2: **done — verified locally and against the connected Supabase dev database**
- Milestone 3: **done — verified locally and against the connected Supabase dev database**
- App code: **started**

## Milestones

- [x] M1 — Foundation, schema, auth, email verification, CI
- [x] M2 — Tutor profile, courses, media upload, admin approval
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

M1, M2, and M3 are complete. The app now has:

- accounts, email/password auth, email verification, password reset, login lockout, role checks, an admin seed, the full schema, a committed initial migration, and CI;
- a tutor profile editor (bio, studies, photo, courses, rate, Google Meet link, demo video);
- guarded submit → review → approve/reject transitions, with warm emails and `AuditLog` rows;
- an owner preview that hides the Meet link, and an admin verification queue with readiness checks;
- local-disk media uploads in dev and hand-signed R2 presigned POST uploads when configured;
- public search at `/search` with course/name query, exact university filter, female-only safety filter, optional price range, score-based ranking, and 20-per-page pagination;
- server-rendered public tutor profiles at `/tutors/[slug]` that never expose the Meet link or email, with honest rating/session labels and a disabled booking CTA until M4;
- `robots.txt`, a dynamic `sitemap.xml` limited to public pages and approved tutor slugs, and an opt-in `npm run seed:dev` for local search testing.

M2 and M3 needed **no schema migration**: the existing `User` and `TutorProfile` fields covered both. The tutor photo reuses `User.avatarKey`.

The real Supabase project is connected and migrated. Runtime uses the session pooler on `5432`. Warm page loads are about 0.45s for the dashboard and 0.83s for admin. Stop and restart `npm run dev` after any `.env` change.

## Next step

M3 is ready to commit. Then start **M4 — availability, slots, booking, and hold expiry**:

1. Add weekly availability CRUD with overlap validation.
2. Generate Dhaka-time slots (60 minutes, 2-hour lead, 30-day horizon) and exclude booked slots.
3. Create bookings in a transaction with a 15-minute hold and the warm `P2002` conflict message.
4. Add the cron skeleton that expires holds, then re-run the full verification gate and the 390px smoke.

Optional before launch: run one real R2 upload smoke once `R2_*` credentials exist. Local storage is production-blocked by design.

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
- Booking is intentionally disabled until M4.

## Known bugs

- None known. M1–M3 flows pass lint, typecheck, unit and integration tests, the production build, manual smoke, and the 390px viewport check.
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
- Booking, payments, chat, and reviews (M4 onward).
- Live Cloudflare R2 upload smoke (code path is built; needs real credentials).

## Blockers / waiting on

- Resend, R2, Pusher accounts (fallbacks let us build; needed for M10).
- Vercel project (needed for M10; cron plan depends on Hobby vs Pro).
- Platform bKash number and support contact details (needed for M5/M10).
