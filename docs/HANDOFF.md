# Handoff

Last updated: 2026-10-21

## Current status

Milestones 1–6 are complete in code and verified locally. The workspace contains a working Next.js app with:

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
- 15% commission with floored integer math, held escrow, exact cancellation splits, and Meet-link release only after confirmation;
- an idempotent cron task for lapsed payment reviews with deduped emails and refunds;
- `robots.txt`, a dynamic sitemap, and an opt-in `npm run seed:dev`;
- full Prisma schema and initial migration, including the raw partial unique index;
- admin seed script;
- unit and database integration tests;
- GitHub Actions CI.

M2–M6 required **no schema migration**. The tutor photo reuses `User.avatarKey`, M4 uses the existing `AvailabilityWindow`, `Booking`, `Payment`, and `Booking_active_tutor_start_key` index, M5 uses the existing `Payment`, `Refund`, `Payout`, `Strike`, `AuditLog`, and `EmailLog` models, and M6 uses the existing `Message`, `FraudFlag`, and `ChatReport` models.

M5 reads `PLATFORM_BKASH_NUMBER`, `SUPPORT_WHATSAPP`, and `PAYMENT_PROVIDER` (all in `.env.example`). With an empty platform number the pay page shows an honest unconfigured state and disables submission; local `.env` is still empty, so set it before a real manual-payment smoke or launch.

M6 reads the existing `PUSHER_APP_ID`, `PUSHER_SECRET`, `NEXT_PUBLIC_PUSHER_KEY`, and `NEXT_PUBLIC_PUSHER_CLUSTER`. They are empty locally, so chat uses polling; live Pusher delivery still needs a real two-browser check.

The real Supabase project is connected and migrated. Runtime uses the **session pooler** on `5432` with `connection_limit=1&connect_timeout=15&pool_timeout=20`; this was about 5x faster than the transaction pooler. `getCurrentUser()` is cached per request, the header reads the JWT for display, and admin counts use one raw SQL query. Restart `npm run dev` after any `.env` change.

## Last completed

- Built M6: participant-only booking chat with persisted messages, Pusher private-channel auth/triggering, a non-overlapping 8-second polling fallback, terminal read-only windows, and a 20-message/minute limit.
- Added advisory BD phone/bKash/WhatsApp keyword flags with matched text, one-tap harassment/inappropriate/academic/spam reports, admin flag and report queues, and an ordered read-only admin transcript with report context.
- Added `/tutor/bookings` and a tutor dashboard sessions card so tutors can reach chat without a direct link.
- Added 12 unit tests and 5 integration tests covering detection false positives, participant denial, flags, rate limiting, terminal read-only behavior, reports, and duplicate-report refusal.
- Ran lint, typecheck, 150 unit tests, 35 integration tests, `npm run build`, a two-browser 390px headless Edge/CDP smoke with an admin profile, and reviewed screenshots of the chat, fixed composer, report dialog, flag queue, report queue, and transcript.
- Pusher live delivery was not exercised because credentials are empty; polling, persistence/reload, third-user 404s, report confirmation, and admin context were verified.
- Removed the temporary users, tutor/profile/course, booking, payment, messages, flags, report, email logs, `.emails/`, screenshots, CDP scripts/profiles, and seed/cleanup helpers after verification.

## Exact next step

### 1. Commit M6

M1–M5 are committed (`1bb8d51`, `f06f52d`, `54c195f`, `20cac40`, `acdc7e3`). The current working tree contains M6 only, plus the documentation updates. There is **no migration** in M6, so no `prisma migrate deploy` is needed.

Suggested message:

```text
feat: add booking chat, keyword flags, and safety reports
```

### 2. Start M7

M7 is **completion, cron jobs, reminders, and auto-release**:

1. Add both-party completion confirmation and dispute initiation without weakening the M5 money transitions.
2. Extend `/api/cron/tick` with completion-pending checks, the 12-hour auto-release, T-24/T-2 reminders, and email retries.
3. Create exactly one payout per completed booking and keep every task idempotent.
4. Do not add reviews, strikes/suspensions, or the admin dispute UI yet; those stay in M8–M9.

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

`GET /api/cron/tick` is the single cron entry point. M4 expires unpaid holds; M5 also expires lapsed payment reviews (12 hours) and creates one SESSION refund per booking. Later milestones add reminders, auto-release, and cleanup to the same route.

- Auth: `Authorization: Bearer <CRON_SECRET>` (preferred) or `?secret=<CRON_SECRET>` for schedulers that cannot set headers. Comparison is timing-safe. Missing/wrong secret → 401; unset `CRON_SECRET` → 503.
- Safety: every task must be idempotent. Hold expiry uses a guarded `updateMany`, so a second run in the same minute reports `expiredHolds: 0`. Payment-review expiry uses a guarded transition plus `EmailLog.dedupeKey`, so one booking gets exactly one refund and one email. Run it twice after any change.
- Manual check:

```bash
curl -i http://localhost:3000/api/cron/tick
curl -i "http://localhost:3000/api/cron/tick?secret=wrong"
curl -i -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/tick
```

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
- `prisma/seed-admin.ts` — admin bootstrap.
- `prisma/seed-dev.ts` — opt-in labelled local search data.
- `src/app/` — pages and API routes.
- `src/app/(public)/search/page.tsx` — public search.
- `src/app/(public)/tutors/[slug]/page.tsx` — public tutor profile + metadata.
- `src/app/(app)/tutor/availability/page.tsx` — weekly availability page.
- `src/app/(app)/book/[slug]/page.tsx` — booking entry page.
- `src/app/(app)/bookings/[id]/page.tsx` — participant booking detail, payment instructions, confirmed-cancel flow, and booking chat.
- `src/app/(app)/admin/payments/` — payment queue and review detail.
- `src/app/(app)/admin/refunds/` and `payouts/` — money-out queues.
- `src/app/(app)/admin/flags/` and `reports/` — advisory flag and safety-report queues.
- `src/app/(app)/admin/bookings/[id]/page.tsx` — admin cancel/no-show decisions and the read-only chat transcript.
- `src/app/(app)/tutor/bookings/page.tsx` — tutor booking list.
- `src/app/api/bookings/` — booking create, unpaid cancel, payment evidence, confirmed-cancel, messages, and report routes.
- `src/app/api/chat/auth/route.ts` — private Pusher channel authorization.
- `src/components/booking/ChatPanel.tsx` — transcript, composer, polling/Pusher, and report dialog.
- `src/app/api/admin/payments/`, `refunds/`, `payouts/`, `bookings/` — guarded M5 admin mutations.
- `src/app/api/tutor/availability/` — availability collection and item routes.
- `src/app/api/cron/tick/route.ts` — secret-protected cron entry point.
- `src/app/robots.ts`, `src/app/sitemap.ts` — discovery.
- `src/config/quality.ts` — ranking weights, page size, 200-row cap.
- `src/config/booking.ts` — Dhaka timezone, session/lead/horizon/hold/window constants, active statuses.
- `src/config/payments.ts` — commission, payment review, goodwill, cancellation ladder, and rule labels.
- `src/config/chat.ts` — message/report limits, rate limit, polling interval, read-only days, and report category labels.
- `src/lib/` — auth, env, email, token, validation, API helpers, slug, tutor rules, upload rules, search helpers, slots, availability, booking rules, money, payment transitions, payment validation, chat access, keyword flags, and chat validation.
- `src/server/services/auth-service.ts` — registration, verification, reset.
- `src/server/services/tutor-service.ts` — tutor save/submit/list/approve/reject, slug choice, audit rows, emails.
- `src/server/services/search-service.ts` — eligible-tutor queries, ranking, pagination, public profile reads.
- `src/server/services/availability-service.ts` — ownership/approval guards, window CRUD and overlap checks.
- `src/server/services/booking-service.ts` — slot queries, booking transaction, hold expiry, unpaid cancel, participant reads.
- `src/server/services/payment-service.ts` — submit/confirm/reject, cancellations, no-shows, refund/payout payment, review expiry.
- `src/server/services/payment-queries.ts` — admin payment/refund/payout reads.
- `src/server/services/chat-service.ts` — participant chat access, message writes, flags, reports, and admin transcript reads.
- `src/server/services/chat-queries.ts` — admin flag and report queue reads.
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
- Confirmation does not create a `Payout` row by itself; cancellation/no-show (and later completion/auto-release) do. Do not pay a tutor from the payment's `tutorPayout` field without a real `Payout` row.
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
- For 390px checks, the in-app browser cannot force a mobile viewport. Use headless Edge/Chrome with `Emulation.setDeviceMetricsOverride` (as done for M2–M6) instead of iframe or `window.open` sizing.

## Security debt

Next.js 14 is the locked stack, but `npm audit` reports critical advisories fixed only in Next 16 (React 19 migration). The app avoids `next/image`, rewrites, Server Actions, custom servers, and CSP nonces, and production is Vercel/Linux. This is still **pre-launch debt**: upgrade the framework before public traffic. See D030.

## Git

The local repository is initialized. `main` contains:

- `1bb8d51` — initial commit;
- `f06f52d` — M2 tutor profiles, media upload, and admin approval;
- `54c195f` — M3 search, filters, and public profiles;
- `20cac40` — M4 availability, Dhaka slots, and booking holds;
- `acdc7e3` — M5 manual payments, escrow, cancellations, refunds, and payouts.

The working tree currently contains all of M6 (booking chat, Pusher/polling, keyword flags, safety reports, admin queues, tutor bookings) plus the documentation updates. Suggested message:

```text
feat: add booking chat, keyword flags, and safety reports
```

No database migration is included in M6, so no `prisma migrate deploy` is needed for this milestone. The GitHub remote still needs authentication before pushing. Never commit `.env`, `.uploads/`, or `.emails/`.
