# Handoff

Last updated: 2026-10-21

## Current status

Milestones 1–8 are complete in code and verified locally. The workspace contains a working Next.js app with:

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
- weekly availability editing at `/tutor/availability` for approved tutors;
- pure Dhaka-time slot generation with lead, horizon, and busy-slot rules;
- student booking at `/book/[slug]` with a 15-minute hold and participant-only detail pages;
- unpaid-hold cancellation and an idempotent, secret-protected `/api/cron/tick`;
- manual bKash payment instructions and evidence submission with a 12-hour review window;
- admin payment confirm/reject, refund and payout queues, and admin cancel/no-show actions;
- persisted booking chat for both participants with a Pusher private channel when configured and an 8-second polling fallback;
- advisory phone/bKash/WhatsApp keyword flags and one-tap safety reports in admin queues with read-only transcripts;
- a tutor bookings list at `/tutor/bookings` and a tutor dashboard sessions card;
- both-party completion after the session ends, a 12-hour auto-release, and exactly one payout per completed booking;
- participant dispute initiation that pauses auto-release and payout, plus a read-only `/admin/disputes` queue;
- T-24h and T-2h reminders with the Meet link and completion prompts after a session ends;
- a bounded retry task for failed tracked emails, using stored rendered payloads;
- 15% commission with floored integer math, held escrow, exact cancellation splits, and Meet-link release only after confirmation;
- one idempotent cron entry point for holds, lapsed payment reviews, auto-release, completion prompts, reminders, review requests, and email retries;
- one student review per completed booking, with a 1–5 rating and optional note, duplicate protection, and transactional tutor aggregates;
- public profile reviews (up to 20 visible, first name + last initial) with hidden reviews excluded from the list and aggregate;
- admin review moderation at `/admin/reviews` with a low-rating list, hide/unhide reason, audit rows, and immediate recomputation;
- admin account search/detail at `/admin/users` with strikes, tutor warning emails, suspend/ban/restore actions, and active-strike history;
- service-level active-account checks on review, booking, and chat writes;
- `robots.txt`, a dynamic sitemap, and an opt-in `npm run seed:dev`;
- full Prisma schema and initial migration, including the raw partial unique index;
- admin seed script;
- unit and database integration tests;
- GitHub Actions CI.

M2–M6 required **no schema migration**. The tutor photo reuses `User.avatarKey`, M4 uses the existing `AvailabilityWindow`, `Booking`, `Payment`, and `Booking_active_tutor_start_key` index, M5 uses the existing `Payment`, `Refund`, `Payout`, `Strike`, `AuditLog`, and `EmailLog` models, and M6 uses the existing `Message`, `FraudFlag`, and `ChatReport` models.

**M7 adds one migration**, `20261021000000_m7_email_retry_payload`, which stores `EmailLog.subject`, `html`, and `text`. This lets the retry task resend the exact rendered message, including one-time verification/reset URLs. Old failed logs without a payload are skipped.

**M8 adds one migration**, `20261021010000_m8_tutor_warning_email_type`, which adds the `TUTOR_WARNING` value to `EmailType` for admin-triggered tutor warnings. The rest of M8 uses the existing `Review`, `Strike`, `TutorProfile`, `AuditLog`, and `EmailLog` models.

M5 reads `PLATFORM_BKASH_NUMBER`, `SUPPORT_WHATSAPP`, and `PAYMENT_PROVIDER` (all in `.env.example`). With an empty platform number the pay page shows an honest unconfigured state and disables submission; local `.env` is still empty, so set it before a real manual-payment smoke or launch.

M6 reads the existing `PUSHER_APP_ID`, `PUSHER_SECRET`, `NEXT_PUBLIC_PUSHER_KEY`, and `NEXT_PUBLIC_PUSHER_CLUSTER`. They are empty locally, so chat uses polling; live Pusher delivery still needs a real two-browser check.

The real Supabase project is connected and migrated. Runtime uses the **session pooler** on `5432` with `connection_limit=1&connect_timeout=15&pool_timeout=20`; this was about 5x faster than the transaction pooler. `getCurrentUser()` is cached per request, the header reads the JWT for display, and admin counts use one raw SQL query. Restart `npm run dev` after any `.env` change.

## Last completed

- Built M8: student-only reviews for completed bookings, transactional rating aggregates, public review rendering, admin hide/unhide, strikes, tutor warnings, suspend/ban/restore, and account-status guards.
- Added `review-service.ts`, `moderation-service.ts`, `account-service.ts`, review/moderation query services, pure helpers, validation, and the `TUTOR_WARNING` enum migration.
- Added the student review form and review card, `/admin/reviews`, `/admin/users`, `/admin/users/[id]`, and all review/moderation API routes.
- Extended the cron tick with idempotent review-request emails and updated completion/cancellation paths to maintain `sessionsCompleted`/`sessionsCancelled`.
- Added 10 unit tests and 7 integration tests. The integration script now runs sequentially because the shared test database lets parallel files see each other's bookings; the completion reminder test over-counted in parallel mode.
- Ran Prisma generate/deploy, lint, typecheck, 165 unit tests, 49 integration tests, a clean production build, and a true 390×844 headless Edge/CDP smoke for the student review, admin hide/unhide/warning/suspend paths. Screenshots were reviewed.
- Corrected the old “one review from each participant” wording: D025 and M8 allow only the student, once.
- Removed the temporary smoke users, tutor profile, booking, payment, review, strike, audit/email rows, CDP scripts, Edge profile, and screenshots after verification.

## Exact next step

### 1. Commit M8

M1–M7 are committed (`1bb8d51`, `f06f52d`, `54c195f`, `20cac40`, `acdc7e3`, `78ab91e`, `59f5d48`). The current working tree contains M8, the documentation updates, and the sequential integration-test script.

The M8 migration has already been applied to the connected dev database. Any other environment needs:

```bash
npm run prisma:deploy
```

Suggested message:

```text
feat: add reviews, ratings, and moderation actions
```

### 2. Start M9

M9 is **admin panel polish**:

1. Add dispute resolution with the full evidence timeline and money outcomes.
2. Add flag/report adjudication and optional strike actions from those queues.
3. Expand user detail with bookings, payments, reports, flags, and an audit viewer.
4. Keep the bKash merchant API out; that stays in M11.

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

## Cron

`GET /api/cron/tick` is the single cron entry point. It currently runs, in order: unpaid hold expiry, lapsed payment-review expiry, the 12-hour auto-release, completion-pending prompts, T-24h/T-2h reminders, review requests, and failed-email retries.

- Auth: `Authorization: Bearer <CRON_SECRET>` (preferred) or `?secret=<CRON_SECRET>` for schedulers that cannot set headers. Comparison is timing-safe. Missing/wrong secret → 401; unset `CRON_SECRET` → 503.
- Safety: every task is idempotent.
  - Hold expiry and payment-review expiry use guarded `updateMany` transitions and deduped emails/refunds.
  - Auto-release updates only `CONFIRMED`/`COMPLETION_PENDING` bookings at `endAt + 12h` with `disputedAt: null`, then creates the unique `Payout` with an upsert.
  - Completion prompts, reminders, and review requests use unique `EmailLog.dedupeKey` values.
  - Email retry uses an atomic `FAILED → PENDING` claim and stops at three attempts.
  - Auto-release runs before completion prompts, so an old session does not get a prompt and a completion in the same tick.
  - Review requests only go to completed bookings without a review inside the configured 30-day window.
- Manual check:

```bash
curl -i http://localhost:3000/api/cron/tick
curl -i "http://localhost:3000/api/cron/tick?secret=wrong"
curl -i -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/tick
```

Run the authenticated request twice and compare counts; the second run must add no payout, refund, or new tracking row.

When the Vercel project exists, add this file (it is intentionally not in the repo yet because there is no project):

```json
{
  "crons": [{ "path": "/api/cron/tick", "schedule": "*/5 * * * *" }]
}
```

Set `CRON_SECRET` in the Vercel project; Vercel sends it as the `Authorization: Bearer` header. Vercel Hobby does not allow a 5-minute schedule, so either use Pro or point an external scheduler at `https://<domain>/api/cron/tick?secret=<CRON_SECRET>`. Expired holds are already excluded from offered slots immediately, so a delayed sweep never sells a held slot twice; the sweep only clears stale statuses.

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
- `prisma/migrations/20261021000000_m7_email_retry_payload/` — stored email payload for retries.
- `prisma/migrations/20261021010000_m8_tutor_warning_email_type/` — `EmailType.TUTOR_WARNING`.
- `prisma/seed-admin.ts` — admin bootstrap.
- `prisma/seed-dev.ts` — opt-in labelled local search data.
- `src/app/` — pages and API routes.
- `src/app/(public)/search/page.tsx` — public search.
- `src/app/(public)/tutors/[slug]/page.tsx` — public tutor profile + metadata.
- `src/app/(app)/tutor/availability/page.tsx` — weekly availability page.
- `src/app/(app)/book/[slug]/page.tsx` — booking entry page.
- `src/app/(app)/bookings/[id]/page.tsx` — participant booking detail, payment instructions, confirmed-cancel flow, completion/dispute panel, review form/card, and booking chat.
- `src/app/(app)/admin/reviews/page.tsx` — low-rating, hidden, and recent review queue with hide/unhide.
- `src/app/(app)/admin/users/` — account search/list and account detail with moderation actions.
- `src/app/(app)/admin/payments/` — payment queue and review detail.
- `src/app/(app)/admin/refunds/` and `payouts/` — money-out queues.
- `src/app/(app)/admin/flags/` and `reports/` — advisory flag and safety-report queues.
- `src/app/(app)/admin/disputes/page.tsx` — read-only open-dispute queue.
- `src/app/(app)/admin/bookings/[id]/page.tsx` — admin cancel/no-show decisions, completion/dispute context, and the read-only chat transcript.
- `src/app/(app)/tutor/bookings/page.tsx` — tutor booking list.
- `src/app/api/bookings/` — booking create, unpaid cancel, payment evidence, confirmed-cancel, completion, dispute, review, messages, and report routes.
- `src/app/api/chat/auth/route.ts` — private Pusher channel authorization.
- `src/components/booking/ChatPanel.tsx` — transcript, composer, polling/Pusher, and report dialog.
- `src/components/booking/CompletionPanel.tsx` — confirm, dispute form, and post-session copy.
- `src/components/booking/ReviewForm.tsx` and `BookingReviewCard.tsx` — student review submission and read-only review state.
- `src/app/api/admin/reviews/` — guarded hide/unhide review mutations.
- `src/app/api/admin/users/` — guarded strike, warning, and suspend/ban/restore mutations.
- `src/app/api/admin/payments/`, `refunds/`, `payouts/`, `bookings/` — guarded M5 admin mutations.
- `src/app/api/tutor/availability/` — availability collection and item routes.
- `src/app/api/cron/tick/route.ts` — secret-protected cron entry point.
- `src/app/robots.ts`, `src/app/sitemap.ts` — discovery.
- `src/config/quality.ts` — ranking weights, page size, 200-row cap.
- `src/config/booking.ts` — Dhaka timezone, session/lead/horizon/hold/window constants, active statuses.
- `src/config/payments.ts` — commission, payment review, goodwill, cancellation ladder, and rule labels.
- `src/config/completion.ts` — auto-release/reminder hours, dispute reasons, and labels.
- `src/config/chat.ts` — message/report limits, rate limit, polling interval, read-only days, and report category labels.
- `src/config/reviews.ts` — rating bounds, comment limit, low-rating threshold, strike labels, and suspension limits.
- `src/lib/` — auth, env, email, token, validation, API helpers, slug, tutor rules, upload rules, search helpers, slots, availability, booking rules, money, payment transitions, payment validation, completion timing, chat access, keyword flags, chat validation, and review helpers/validation.
- `src/server/services/auth-service.ts` — registration, verification, reset.
- `src/server/services/tutor-service.ts` — tutor save/submit/list/approve/reject, slug choice, audit rows, emails.
- `src/server/services/search-service.ts` — eligible-tutor queries, ranking, pagination, public profile reads.
- `src/server/services/availability-service.ts` — ownership/approval guards, window CRUD and overlap checks.
- `src/server/services/booking-service.ts` — slot queries, booking transaction, hold expiry, unpaid cancel, participant reads.
- `src/server/services/payment-service.ts` — submit/confirm/reject, cancellations, no-shows, refund/payout payment, review expiry.
- `src/server/services/completion-service.ts` — confirmation, disputes, completion-pending prompts, auto-release, and reminders.
- `src/server/services/email-retry-service.ts` — bounded retry of failed tracked emails.
- `src/server/services/payment-queries.ts` — admin payment/refund/payout/booking reads.
- `src/server/services/dispute-queries.ts` — read-only admin dispute queue reads.
- `src/server/services/chat-service.ts` — participant chat access, message writes, flags, reports, and admin transcript reads.
- `src/server/services/chat-queries.ts` — admin flag and report queue reads.
- `src/server/services/review-service.ts` — create review, transactional aggregates, hide/unhide, and review-request cron.
- `src/server/services/review-queries.ts` — low-rating, hidden, and recent review reads.
- `src/server/services/moderation-service.ts` — strikes, tutor warnings, suspend/ban/restore, and audit rows.
- `src/server/services/moderation-queries.ts` — admin account list/detail and active-strike reads.
- `src/server/services/account-service.ts` — banned/suspended account guard for protected writes.
- `src/lib/realtime/pusher-server.ts` — private channel auth and best-effort message triggers.
- `src/server/payments/provider.ts` — manual provider interface; bKash merchant provider is intentionally not implemented.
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
- The public profile CTA links to `/book/[slug]` only when `getTutorSlotSummary()` finds a real slot; otherwise keep the disabled fallback. Never render a synthetic “next slot”.
- Slot generation is pure and lives in `src/lib/slots.ts`: inject `now`, keep `Asia/Dhaka` explicit, and never query the database inside the generator.
- Lead and horizon boundaries are inclusive; sessions start on the Dhaka wall-clock hour even when a window starts or ends on `:30`.
- A lapsed `PENDING_PAYMENT` hold is not busy: `activeBookingWhere()` ignores it, and `createBooking()` sweeps expired holds before validating. Keep `ACTIVE_BOOKING_STATUSES` in sync with the raw partial index.
- Booking price and duration are computed server-side from the tutor profile. Never accept a client price or duration; snapshot `hourlyRate` and `sessionFee` on the booking.
- Only verified `STUDENT` accounts can create bookings. Tutors/admins get `STUDENT_ONLY`; banned or suspended students get `ACCOUNT_RESTRICTED`.
- The booking detail page is participant-only. It selects the tutor's `meetLink` only so the page can render the snapshotted `Booking.meetLink` after confirmation; never render a live profile link before payment is confirmed, and never select student email for the tutor.
- Money policy lives in `src/config/payments.ts` and pure math in `src/lib/money.ts`. Do not re-implement commission, cancellation tiers, or splits in pages or route handlers.
- Commission and tutor payout are recomputed from the server-side amount on confirmation. The student's claimed amount is evidence only; never trust it as the amount received.
- Confirmation snapshots `Booking.meetLink`, sets `HELD` + `CONFIRMED`, writes an audit row, and emails both parties. A second sequential confirm with `HELD` + `CONFIRMED` is idempotent and must not send another email.
- Rejection requires a reason. If no money arrived, the booking goes `EXPIRED` and the payment `FAILED`. If money arrived, create a full SESSION refund and set `REFUND_PENDING`; never leave money unaccounted for.
- Refund payment is allowed only from `PENDING`, must record a real bKash transaction ID, and updates `Payment.refundedAmount` from SESSION refunds only. Goodwill is cash and never reduces `amountDue`; `refundedAmount` must never exceed `amountDue`.
- Payout payment is allowed only from `PENDING` and marks the payout `PAID`. It releases the payment unless session refunds exist, in which case the payment stays `PARTIALLY_REFUNDED`/`REFUNDED`.
- A student no-show is 0% refund + 50% tutor compensation; a tutor no-show is 100% refund + ৳20 platform-funded goodwill, no payout, and a `NO_SHOW` strike. Both only run from `CONFIRMED`.
- Confirmation does not create a `Payout` row by itself; cancellation/no-show and completion/auto-release do. Do not pay a tutor from the payment's `tutorPayout` field without a real `Payout` row.
- Completion confirmation only opens after `endAt`. The first confirmation sets `COMPLETION_PENDING`; the second calls `finaliseCompletion`, which conditionally sets `COMPLETED` and upserts the unique `Payout.bookingId`. Keep both guards.
- Auto-release uses the same `finaliseCompletion` helper at `endAt + 12h`; do not create a second payout path. A booking with `disputedAt` set or status `DISPUTED` must never be selected.
- Disputes are participant-only and read-only for admins in M7. Opening one sets `DISPUTED`, stores `disputedAt`, and writes one `Dispute` row. Do not add resolution/payout moves until M9.
- Reminders go only to `CONFIRMED` bookings in the T-24h and T-2h windows. `reminderWindow` boundaries are (2h, 24h] and (0, 2h]; after the start, no reminder.
- `EmailLog.subject/html/text` are the retry payload. New tracked emails always store them; old rows without a payload are skipped. The retry task claims `FAILED` rows atomically and stops at three attempts. Never reuse an existing dedupe key for a different message.
- Admin dispute pages are read-only until M9. The transcript link and payment/payout context are there so a human can review safely; no resolve/refund buttons yet.
- Only the student reviews, only once, and only after `COMPLETED` (D025). Do not add a tutor review or a review edit path without a new decision.
- Review aggregate updates lock the `TutorProfile` row and recompute from visible rows in the same transaction. Hidden reviews stay in the database, are excluded from public reads and aggregates, and unhide must recompute again.
- Public profiles show up to 20 visible reviews but `ratingCount` counts all visible reviews. Do not infer the count from the rendered list.
- Low ratings are list-only. Never auto-hide, warn, strike, suspend, or ban from a rating. Admin judgement needs context and a human decision.
- `assertAccountActive` runs in review, booking, and chat writes so banned/suspended users fail service calls even if a route check is missed. Keep it in the service layer.
- A tutor warning creates one `WARNING` strike and one `TUTOR_WARNING` email with the `strike:<id>:tutor_warning` dedupe key. Manual strikes do not increment `noShowCount`.
- Payment evidence is normalized in the service (trim/uppercase trx ID, strip phone spaces/dashes) so direct service callers are safe even if they skip the browser form.
- An empty `PLATFORM_BKASH_NUMBER` must keep the honest “not configured” state and disable submission. Never invent a number or show a fake transfer instruction.
- `expirePaymentReviews()` is guarded and uses `EmailLog.dedupeKey`; keep it idempotent and run the cron twice after changes.
- Unpaid cancel is only valid while the hold is live. A lapsed hold returns `HOLD_EXPIRED`, and a non-participant gets `BOOKING_NOT_FOUND`.
- M5 is manual and human-reviewed. Do not add a bKash merchant API here; that is M11.
- M6 chat is available from `PENDING_PAYMENT` so the pair can coordinate before paying. It is not a payment bypass: the Meet link stays hidden until admin confirmation.
- Chat status checks run before every read/write. Participants get read-only access in terminal states and lose access seven days after `terminalAt`; admins always keep transcript access. A non-participant gets 404, not 403.
- Messages and their `FraudFlag` rows are written in one nested create, not an interactive transaction. The remote pooler intermittently timed out starting interactive transactions; keep the nested create unless the write genuinely needs multiple round-trips.
- Message content is trimmed and capped at 2,000 characters. The 20/minute limit runs in memory and against `Message.createdAt`; do not rely on only one of them.
- Chat polling must stay non-overlapping. The panel schedules the next 8-second read only after the previous one finishes, and polls four times slower when Pusher is configured. Do not switch back to `setInterval`.
- Pusher is best-effort: persist the message first, then trigger. A Pusher failure is logged and polling recovers; it must never fail the write.
- Safety reports allow at most one open report per reporter per booking. Duplicate taps should return the warm “already with the team” response, not create another row.
- Keyword flags are advisory and can be triggered by a legitimate bKash refund conversation. Admin queues are read-only in M6; resolution actions belong to M9.
- Never add an edit/delete route for messages, flags, reports, payments, reviews, or audit logs. Use status fields for any future lifecycle.
- The remote Supabase pooler can exceed Vitest's 5-second default, so `vitest.config.ts` sets `testTimeout: 60_000`. Keep it for integration runs.
- After a large change, restart `npm run dev` instead of trusting a long-lived hot-reload session. A stale M4 dev server returned 500 for `/login` and `/tutors/[slug]` until restarted.
- `npm run seed:dev` is local-only and labelled. Never run it against production or remove its production guard.
- For 390px checks, the in-app browser cannot force a mobile viewport. Use headless Edge/Chrome with `Emulation.setDeviceMetricsOverride` (as done for M2–M8) instead of iframe or `window.open` sizing.
- Integration test files share one database. `npm run test:integration` runs them sequentially to keep cron/reminder counts deterministic; parallel files can see each other's bookings. Keep `--no-file-parallelism` unless the tests get isolated databases.

## Security debt

Next.js 14 is the locked stack, but `npm audit` reports critical advisories fixed only in Next 16 (React 19 migration). The app avoids `next/image`, rewrites, Server Actions, custom servers, and CSP nonces, and production is Vercel/Linux. This is still **pre-launch debt**: upgrade the framework before public traffic. See D030.

## Git

The local repository is initialized. `main` contains:

- `1bb8d51` — initial commit;
- `f06f52d` — M2 tutor profiles, media upload, and admin approval;
- `54c195f` — M3 search, filters, and public profiles;
- `20cac40` — M4 availability, Dhaka slots, and booking holds;
- `acdc7e3` — M5 manual payments, escrow, cancellations, refunds, and payouts;
- `78ab91e` — M6 booking chat, keyword flags, and safety reports.

The working tree currently contains all of M7 (completion, disputes, reminders, auto-release, email retries, admin dispute queue, migration) plus the documentation updates. Suggested message:

```text
feat: add completion, disputes, reminders, and auto-release
```

M7 includes migration `20261021000000_m7_email_retry_payload`; run `npm run prisma:deploy` before starting the new code in any environment. The GitHub remote still needs authentication before pushing. Never commit `.env`, `.uploads/`, or `.emails/`.
