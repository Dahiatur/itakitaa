# Handoff

Last updated: 2026-12-26

## 2026-12-26 — D103 admin cancel buttons

- `cancelConfirmedBooking` takes `byAdmin`; `cancelledBy` still picks the rule. No migration.

## 2026-12-26 — D102 payout, confirmation and approval checks

- No migration.
- Admin screens have new ticks for held payouts and restricted tutors.

## 2026-12-26 — D101 hardening round

- No migration.
- Invites made by someone who is no longer an Owner can't be accepted; a current Owner resends them.

## 2026-12-24 — D100 builds for Cloudflare Workers too

- Vercel is still the live host. `docs/CLOUDFLARE.md` has the commands, the differences and the switch-over steps.
- `*-cloudflare.ts` files replace their namesakes in the Cloudflare build only (`next.config.js`). A change to `src/lib/db.ts` or `src/lib/public-file.ts` needs the same change in its twin.
- Code that reads the disk, or a package that opens its own connections, must be tried with `npm run cf:preview`.
- No migration.

## 2026-12-24 — D098 nightly database backup

- `.github/workflows/backup.yml` + `scripts/backup/`. Off until the repo variable `BACKUP_ENABLED=true`; setup steps in `docs/BACKUP_AND_RECOVERY.md`. No backup exists until a run says `Backup OK`.
- `backup_reader` needs SELECT on new tables; default privileges cover migrations run as `postgres`. A new non-`public` schema would not be backed up.
- The repo is public, so the job must never print data.

## 2026-12-24 — D097 phone numbers in reviews and bios

- A new path that publishes a bio or a review note must call `containsPhoneNumber`. Keep the bio check out of `getTutorApprovalBlockers`; tutors see those.
- No migration, no new environment variable.

## 2026-12-24 — phone layout and form bug fixes

- Two-column pages use `grid-cols-1` / `minmax(0,1fr)` so long text can't widen them; user-typed text uses `wrap-anywhere`.
- `globals.css` holds fields at 16px on touch screens (iPhones zoom below that), whatever `text-sm` says.
- Sticky price bars sit at `4rem`, the height of the phone tab bar.

## 2026-12-24 — D094 launch test fixes

- `lockTutorTime` (booking-service) must wrap any new path that puts a session on a tutor's calendar. Admin reschedule does not take it yet.
- Tests that call `markNoShow` must pass a `now` after the session starts.
- No migration, no new environment variable.

## 2026-12-24 — D096 security review

- Session cutoffs use `authAt`, never `iat`. Try counters (login, SMS code, admin code) increment before the check.
- `npm audit` is clean. No migration.

## 2026-12-23 — D091 ask for changes

- `tutor-change-service.ts`, `src/lib/tutor-changes.ts`, `TutorChangeRequest` table. Routes `/api/admin/tutors/[id]/changes` and `.../cancel`.
- Migration `20261223010000_d091_tutor_change_requests` is additive and must be applied to prod before the code goes live.

## 2026-12-23 — D093 notification bell

- `NotificationBell.tsx` in the header; feed in `notification-service.ts`, rules in `src/lib/notifications.ts`, routes `/api/notifications` and `/api/notifications/seen`.
- Migration `20261223000000_d093_notifications` (one column, one index) must be applied to prod before the code goes live.

## 2026-12-23 — D092 server next to the database

- `vercel.json` pins functions to `syd1`. Check with the second half of the `x-vercel-id` header, or `latencyMs` on `/api/health` (warm: 3ms measured on the preview; it was 209ms from `iad1`).
- `src/app/(app)/admin/loading.tsx` gives instant feedback on a section click, and the one in each list folder does it for opening an item. A new admin list with item pages needs its own. Filters and paging inside a list don't show it.

## 2026-12-23 — D090 dropped courses are removed

- `applyTutorProfile` deletes every dropped course; bookings and classes keep `courseName`, `courseId` empties. No migration.

## 2026-12-23 — D089 dashboard redesign (PR 45)

- `src/components/dashboard/` holds both dashboards; sorting rules are in `src/lib/dashboard.ts`.

## 2026-12-23 — D088 tutor profile redesign (PR 45)

- `TutorProfileForm.tsx` now holds the rail, sections and action bar.

## 2026-12-23 — D087 no video downloads

- All players go through `src/components/kit/ProtectedVideo.tsx`. Hides options only; the R2 file address is still public.

## 2026-12-22 — D086 footer

- No decorative red lines anywhere (keep it so). Footer wordmark is text-white/25. "Made in Bangladesh" removed from footer and emails.

## 2026-12-22 — D085 full-width pages

- `container-page` is max-w-[120rem] with lg:px-[60px]; app pages no longer set their own page max-width.

## 2026-12-22 — D084 approved tutors edit with review

- `tutor-edit-service.ts` (submit, approve, reject), `src/lib/tutor-edit.ts` (diff and checks), `TutorProfileEdit` table. Routes `/api/admin/tutor-edits/[id]/approve|reject`.
- Migration `20261222030000_d084_tutor_profile_edits` is additive and must be applied to prod before the code goes live.

## 2026-12-22 — D083 R2 presigned PUT and private bucket

- Uploads are presigned PUTs (`buildR2SignedPutUrl`); R2 rejects S3 POST forms. Local mode still POSTs a form.
- Class materials live in `R2_PRIVATE_BUCKET`; media in `R2_BUCKET`. No fallback between them.
- Cloudflare: buckets `itakitaa-media` (r2.dev public) and `itakitaa-private`, CORS `PUT` from https://itakitaa.vercel.app. Vercel has the non-secret R2_* values. Still to do: API token keys, `STORAGE_DRIVER=r2`, redeploy, live upload test, clear the two dead media keys.

## 2026-12-22 — D081 weekly payouts and Finance

- Rules live in `src/lib/payouts.ts` (Sunday cut-off in Dhaka, hold reasons, grouping); services: `payout-account-service.ts` (number + confirm link), `payout-batch-service.ts` (build, mark sent, mark failed), `payout-queries.ts` (pages), `finance-service.ts` (figures, check line, CSV rows).
- The cron tick builds the batch on Sunday only (`buildDueWeeklyBatch`), and emails tutors with money waiting but no number once (`remindMissingPayoutNumbers`). Admins can build early from /admin/payouts.
- A payout in an open batch can't be paid alone (`PAYOUT_IN_BATCH`); "Pay now" needs a reason. A failed send clears `Payout.transferId` so it waits for the next batch.
- New permission `finance.view` (Owner, Finance). New pages: /tutor/payouts, /payout-number/confirm, /admin/finance, /admin/payouts/batches/[id].
- Migration `20261222010000_d081_payouts_finance` is additive (3 tables, 5 TutorProfile columns, Payout.transferId, 4 EmailType values). Prod script: project files `migrations/2026-12-22_prod_d081_payouts_finance.sql`.

## 2026-12-22 — D082 admin team roles and invites

- Roles are stored in `User.adminRole`; `adminCan(user, ...)` needs `role` and `adminRole` (both in `currentUserSelect`). New admins only come from `/join-team` invites (or `npm run seed:admin`, which sets Owner).
- Team logic is in `src/server/services/admin-team-service.ts`; page `/admin/team`; routes under `/api/admin/team` and `/api/team-invite/accept`.
- `TEAM_INVITES_OPEN` (`src/config/admin-team.ts`) is true since D080: invited admins are sent to two-factor setup on their first visit.
- Public chrome is wrapped in `PublicChrome`, which hides on `/admin`. The phone bottom-bar spacer moved from `body` padding into that wrapper.

## 2026-12-22 — D080 admin two-factor login

- Admin rules live in `src/lib/admin-session.ts` (`adminSessionState`); the proxy and `getCurrentUser` both use it. An admin session without an accepted code is "not logged in" for `getCurrentUser`; only `/login/admin` and `/api/auth/admin-two-factor/setup` use `getAdminAwaitingCode()`.
- The code is checked through the NextAuth session update (`action: "verifyAdminCode"`), like the student SMS step.
- `ADMIN_TOTP_KEY` (64 hex) is required in production and must be the same in preview and production, because previews share the production database. Changing it switches off every admin's setup.
- Service: `src/server/services/admin-two-factor-service.ts`. Tests: `tests/unit/admin-two-factor.test.ts`, `tests/integration/admin-two-factor.test.ts`.
- Backup admin: not yet chosen; promote with a DB update plus an `AuditLog` row, then they set up at first login.

## 2026-12-19 — D079 admin quick safety fixes

- Use `storageDriver()` / `requireStorageDriver()` from `src/server/storage` instead of `getStorageDriverName()` in pages and routes: they don't throw when storage is missing.
- Lock rules live in `src/lib/login-lock.ts`; `checkPasswordLogin` throws `ACCOUNT_LOCKED` only when the password was right.
- Payout TrxID guard: `assertPayoutTrxIdUnused` in `payment-service.ts` (same tutor may share).
- New admin route or page: check a named permission; `tests/unit/admin-permission-coverage.test.ts` enforces it.
- Production still needs R2: STORAGE_DRIVER=r2 plus the five R2_* settings, a bucket CORS rule for itakitaa.vercel.app, and clearing the two dead media keys.

## 2026-12-18 — D078 home spacing

- `container-page` is now max-w-7xl with lg:px-10; the red margin line (`ruled`) and red header border are gone; display line height is 1.15.

## 2026-12-18 — D077 public copy without rates or commission

- Public pages, FAQs and Terms no longer quote the ৳150–৳350 range or commission percentages; the earnings calculator is gone. Terms have a "Fees and commission" section saying these may change at itakitaa's discretion.
- `/for-parents` is removed and redirects to `/` (next.config.js); the parent-updates page now links to About instead. Commission logic and admin settings are unchanged.

## Claude Code skills (D057, D058)

168 vetted skills live in `.claude/skills` (see its README); no hooks are installed. Impeccable runs without its auto hooks and with telemetry off (`.impeccable/config.json`).

## D076 search filters (branch claude/project-thread-vdcq8x)

Tutor filter is Any / Male tutor / Female tutor; university filter starts with Public university and Private university, then 24 named universities grouped by kind. No migration.

## D075 flyer-wall touches (branch claude/project-thread-kumesz-blend)

Seat ladder, receipt booking card, rubber stamps, tear-off time chips, hero paste strips, a footer line, and blueprint-teal course cards with a dashed drawing frame, borrowed from the demo in draft PR 20 (which stays unmerged). Approved by Farhan and merged as PR 34. A preview build can force sample content with `SAMPLE_CONTENT=on`; production always follows the admin setting.

## Current status

Milestones 1–10 are complete in code and verified locally, and D030 moved the runtime to Next.js 16.4.3 with React 19.3.1. D044 moved validation to Zod 4.6.7, D045 is a launch-hardening pass over headers, rate limits, and recovery docs, and D046 raised the Node baseline to 22.12 with Vitest 5. The workspace contains a working app with:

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
- public search at `/search` with query, university (or public/private group), male/female tutor, and price filters (D076);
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
- participant dispute initiation that pauses auto-release and payout, plus a resolution page at `/admin/disputes/[id]` with the full evidence trail and four money outcomes;
- flag and report adjudication from `/admin/flags` and `/admin/reports`, with optional strikes and report-driven suspend/ban actions;
- expanded account detail with bookings, payments, disputes, reports, flags, strikes, join evidence, and audit history;
- a read-only, filterable `/admin/audit` viewer for every admin mutation;
- money-queue search on payments, refunds, and payouts;
- a full admin booking timeline including payment, Meet-link clicks, completion, dispute, cancellation, refunds, and payouts;
- 403 responses for logged-in non-admins on `/admin` pages, while unauthenticated visitors redirect to login;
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
- an honest landing page at `/` with a real search box, real-only trust numbers, an honest zero state, how-it-works, real featured tutors, a config-backed refund callout, a tutor CTA, and eight FAQs;
- four policy pages (Academic Integrity, Terms, Refund, Privacy) from one registry, with the refund table generated from `src/config/payments.ts` and links from signup, booking, the chat report dialog, and the footer;
- a mobile-only bottom navigation with role-based destinations, a skip link, a trimmed mobile header, 44px controls, 16px inputs, loading skeletons, and warm 404/error/global-error states;
- a shared CSP/security-header source, `npm run check:launch`, `docs/LAUNCH.md`, `docs/ADMIN_RUNBOOK.md`, and Vercel cron examples;
- full Prisma schema and initial migration, including the raw partial unique index;
- admin seed script;
- unit and database integration tests;
- GitHub Actions CI;
- Next.js 16.4.3 + React 19.3.1, async `params`/`searchParams`, `src/proxy.ts` instead of middleware, flat ESLint 9 config (D030/D043), and Vitest 5 on Node 22.12+ (D046).

M2–M6 required **no schema migration**. The tutor photo reuses `User.avatarKey`, M4 uses the existing `AvailabilityWindow`, `Booking`, `Payment`, and `Booking_active_tutor_start_key` index, M5 uses the existing `Payment`, `Refund`, `Payout`, `Strike`, `AuditLog`, and `EmailLog` models, and M6 uses the existing `Message`, `FraudFlag`, and `ChatReport` models.

**M7 adds one migration**, `20261021000000_m7_email_retry_payload`, which stores `EmailLog.subject`, `html`, and `text`. This lets the retry task resend the exact rendered message, including one-time verification/reset URLs. Old failed logs without a payload are skipped.

**M8 adds one migration**, `20261021010000_m8_tutor_warning_email_type`, which adds the `TUTOR_WARNING` value to `EmailType` for admin-triggered tutor warnings. The rest of M8 uses the existing `Review`, `Strike`, `TutorProfile`, `AuditLog`, and `EmailLog` models.

**M9 adds no migration** and no new environment variables. Dispute resolution, flag/report adjudication, audit reads, money-queue search, join clicks, and the booking timeline use the existing `Dispute`, `FraudFlag`, `ChatReport`, `AuditLog`, `SessionJoinLog`, `Refund`, and `Payout` models.

**M10 adds no migration** and one optional variable, `NEXT_PUBLIC_SUPPORT_EMAIL`, which falls back to the address parsed from `EMAIL_FROM`.

M5 reads `PLATFORM_BKASH_NUMBER`, `SUPPORT_WHATSAPP`, and `PAYMENT_PROVIDER` (all in `.env.example`). With an empty platform number the pay page shows an honest unconfigured state and disables submission; local `.env` is still empty, so set it before a real manual-payment smoke or launch.

M6 reads the existing `PUSHER_APP_ID`, `PUSHER_SECRET`, `NEXT_PUBLIC_PUSHER_KEY`, and `NEXT_PUBLIC_PUSHER_CLUSTER`. They are empty locally, so chat uses polling; live Pusher delivery still needs a real two-browser check.

The real Supabase project is connected and migrated. Runtime uses the **session pooler** on `5432` with `connection_limit=1&connect_timeout=15&pool_timeout=20`; this was about 5x faster than the transaction pooler. `getCurrentUser()` is cached per request, the header reads the JWT for display, and admin counts use one raw SQL query. Restart `npm run dev` after any `.env` change.

## Last completed

### 2026-12-17 — D074 class check before payout

- Students are asked "Did your class happen?" (booking page, email, and SMS when the SMS reminders setting is on). Silence for 12 hours still pays the tutor, unless the tutor never clicked Join during the class: then the class is held for the team.
- Held classes: admin overview alert, bookings "Needs action" view, and a "The class happened / Release payout" action with a reason on the booking page. No-shows still go through the no-show page.
- No schema change, no migration, no new environment variables. Tests: `tests/unit/class-check.test.ts`, `tests/integration/class-check.test.ts`.
- Tell tutors: always open the class with the Join button on the booking page, not a saved Meet link.

### 2026-12-14 — D073 subject and university landing pages

- New public pages: `/subjects`, `/subjects/[subject]`, `/subjects/[subject]/[university]`, `/universities`, `/universities/[university]`. Taxonomy in `src/config/seo-subjects.ts`, university slugs and cities in `src/config/universities.ts`, rules in `src/lib/seo-landing.ts` (unit-tested in `tests/unit/seo-landing.test.ts`), data in `src/server/services/seo-landing-service.ts`.
- Indexed only with 2+ real tutors and never while sample content is on; the sitemap follows the same rule. Filtered search is `noindex, follow`; sample tutor profiles are `noindex`.
- After merge: submit `/sitemap.xml` in Google Search Console once sample content is off. Production shows sample tutors today, so none of these pages are indexed yet, by design.

### 2026-12-14 — D072 error and uptime alerts

- Sentry (`@sentry/nextjs` 11): `src/instrumentation.ts`, `src/instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, error boundaries, and `logger.error` all report. Shared options and scrubbing in `src/lib/monitoring.ts`. Off until `NEXT_PUBLIC_SENTRY_DSN` is set.
- Browser reports go through `/sentry-tunnel` on our own domain (CSP unchanged).
- `/api/cron/tick` checks in to Sentry Crons as `cron-tick`; `/api/health` is `no-store` for UptimeRobot.
- Setup steps for Farhan: `docs/LAUNCH.md` > Monitoring and alerts.

### 2026-12-14 — D071 class reminders, scheduler and review prompts

- Production had no scheduler: no `vercel.json`, so `/api/cron/tick` never ran (no reminders, review requests, hold expiry or auto-release). `.github/workflows/cron-tick.yml` now calls it every 10 minutes; it needs the `CRON_SECRET` repository secret to match Vercel.
- Reminders moved to `src/server/services/reminder-service.ts`: group-class tutors get one email per class, not per seat. Optional SMS at the 2-hour mark behind the "SMS class reminders" admin setting (`SMS_REMINDERS`), logged in the new `SmsLog` table with dedupe and three tries.
- Student dashboard "How did it go?" list of unrated sessions; tutor dashboard "Your reviews" card. `/bookings/<id>#review` anchors the review form.
- Migration `20261217000000_d071_sms_log` (additive, new table only). Also removed leftover merge-conflict markers from `docs/DECISIONS.md`.

### 2026-12-14 — D069 session notes and D070 invite a friend

- Tutors write notes after each session from the booking page (what was covered, how it went, homework, next time); group class notes copy to every seat. Students see them on the booking and dashboard and get them by email; a parent added at `/account/parent` gets a copy after confirming from their inbox (`/parent-updates`).
- Students share a code from `/account/invite`; friends use it at signup (`/register?ref=CODE`) or within 14 days. Friend gets ৳50 off the first session, inviter ৳50 off the next once the friend finishes a paid one (defaults, settings centre). itakitaa funds it: `Payment.amountDue` drops, the tutor is paid on the full fee. The cron tick qualifies rewards and holds suspicious ones for `/admin/referrals`.
- Migration `20261214020000_d069_notes_referrals` (additive). Apply to production before merging. No new env vars.

### 2026-12-14 — D068 quiet enforcement

- Messages with a phone number, email or outside link are held from the other person (sender sees them as sent); files with a phone or email are hidden from students. No warnings, labels, safety line or upload refusal anymore.
- Admins deliver held items from `/admin/flags` ("Deliver" tick on resolve/dismiss); the Flags badge is red; recent tutor images are listed there for a look.
- Migration `20261214020000_d068_quiet_safety_holds` (additive columns).

### 2026-12-14 — D067 class materials

- Tutors share PDF, PowerPoint, Word and image files on the booking page (`MaterialsPanel`); group-class files reach every seat. Downloads go through a checked route to a 5-minute signed R2 link.
- Uploads are scanned: phone numbers and emails block the file, links are flagged. Chat now shows only Google Meet and itakitaa links.
- Migration `20261214010000_d067_class_materials` (additive). New dependencies: `unpdf`, `fflate`.

### 2026-12-14 — D066 contact details hidden in chat

- Participants see phone numbers, emails and outside links as `[... hidden]`; the stored message and the admin transcript keep the original (`maskContactDetails` in `src/lib/flags.ts`, applied in `toChatMessageDto`).
- New flag types `EMAIL`, `LINK`, `SOCIAL_APP`, `OFF_PLATFORM`; spelled-out and Bangla-digit numbers are caught. The composer warns before sending.
- Migration `20261214000000_d066_chat_contact_masking` (additive enum values). Run it in production before or with the deploy: a flag of a new type can't be saved without it, and the message save would fail.
- Known gap: `tests/integration/admin.test.ts` has 7 failures on `main` already ("That area is only for the itakitaa team"); not caused by this change.

### 2026-12-13 — D065 admin panel, step 4 (people and safety)

- `/admin/tutors` views and search; `/admin/tutors/[id]` adds the five-tick checklist (approve is blocked server side without it), ready-made change notes, pause and reinstate, teaching record, availability, reviews, strikes, flags and team notes.
- `/admin/users` filters; the account page has a timeline, team notes, resend verification, reset phone and fraud watch.
- `/admin/safety` inbox by person and `/admin/safety/[userId]` case page with the chat beside the items. Three flagged messages in 30 days put the sender on fraud watch automatically.
- Migration `20261213000000_d063_people_safety` (additive). Already applied to production on 2026-12-13. Next: step 5 (money and insights).

### 2026-12-13 — D064 emails follow the site design

- One email shell for every template: wordmark, brand-coloured buttons, the site's corners and a footer band, filled from the published Design settings at send time (`src/lib/email/theme.ts`). Logo PNG at `/api/email/logo?c=<hex>`.
- D063 is live: production sends through Gmail SMTP (itakitaa.com@gmail.com); the first reset email arrived 2026-12-13.

### 2026-12-12 — D063 email sending fix and change password

- Production reset emails never arrived: Resend can't send from `hello@itakitaa.com` without a verified domain. New `EMAIL_PROVIDER=smtp` sends through Gmail with an app password (`SMTP_USER`, `SMTP_PASS`). Production switches once Farhan provides the app password.
- Verification and reset emails now write `EmailLog` rows (errors visible, cron retries).
- `/account/password` changes the password, signs out every session, and offers Google users a link to set one. Linked from the account menu.
- No migration. New env vars in `.env.example`.

### 2026-12-12 — D062 admin panel, step 3 (no-shows, refunds, disputes)

- `/admin/bookings/[id]/no-show`: join clicks and chat side by side, the rule preselected, a reason required to go against the records (checked server side). No-shows now work after the session ends (`COMPLETION_PENDING`). A started group class can refund every seat with one tutor strike.
- `/admin/refunds`: one transfer per booking with the number to send to and one TrxID for all its rows; a TrxID used elsewhere is refused.
- `/admin/disputes`: deadlines (24h reply, 72h decision), both sides' statements (participants write from the booking page), attendance evidence and ready-made outcomes on the case page.
- Migration `20261212000000_d062_dispute_statements` (new table only). Already applied to production on 2026-12-13. Next: step 4 (people and safety).

### 2026-12-11 — D061 admin panel, step 2 (operations)

- `/admin/bookings` lists all sessions with views, filters and search; `/admin/cohorts/[id]` shows one group class with every seat.
- Payment queue and payment page show the 12-hour review clock and warn on a TrxID used elsewhere or a claimed amount that differs. Confirming a reused TrxID needs an explicit tick (audited).
- `/admin/payments/statement` matches a bKash statement CSV to waiting payments and confirms clean matches in one go. Parser and matcher: `src/lib/bkash-statement.ts`; server side: `src/server/services/statement-service.ts`.
- No migration. Next: step 3 (guided no-show decision, refund queue, disputes inbox).

### 2026-12-11 — D060 admin Design section

- `/admin/design` edits the site's look: brand, highlighter and band colours (contrast-checked), corners, an announcement bar, the home headline and which home sections show. Draft and live preview first, then Publish (audited, cache cleared).
- Theme = CSS variables from `src/lib/theme.ts`, injected by `src/app/layout.tsx` only when not default. Illustrations recolour through `/api/illustrations/[name]`.
- Not covered: fonts, emails, logo, glass cards on dark bands.

### 2026-12-11 — D059 admin panel, step 1

- New admin shell: sidebar with badges (desktop), search box and Sections sheet (phones). Config in `src/config/admin-nav.ts`.
- `/admin/search` across people, bookings, classes and bKash payments.
- `/admin/settings` is the settings centre: commission (1-on-1, group), max seats, sample content, SMS login codes. Reason required, second confirmation for sensitive settings, history with revert. `SAMPLE_CONTENT` and `PHONE_VERIFICATION` are now only defaults; a saved setting wins.
- Pages read settings through `src/server/settings-cache.ts` (tag `platform-settings`, cleared on save). Bookings and classes snapshot the live commission; public copy quotes it.
- Role map in `src/lib/admin-roles.ts`; every admin is Owner until step 6 stores roles per person.
- Steps 2 to 6 of the plan are listed at the end of D059.

### 2026-12-10 — D052 professional copy, English default, preview sample content

- Copy rewritten again to a professional, clear tone (Farhan: "replace with more professional wordings"). `DESIGN.md` Copy and data now says so. Emails and policy pages still untouched.
- For parents is English only; Bangla comes back with the language setting (old Bangla copy is in git history, PR 12).
- Sample tutors (8), classes (4), reviews and stats served from `src/server/demo/sample-content.ts` when `SAMPLE_CONTENT=on` and not production. Set in Vercel for this branch's preview only. Booking/joining disabled for `sample_` ids; ink banner on every page.
- Header: `AccountMenu` (initials avatar with dashboard/profile links and log out; profile icon to log in on phones when signed out). New kit `Avatar`.
- `.shimmer` and `.glow-orb` on course banners, dark class cards and the class section (Farhan's screenshot comment).
- Still not merged: waiting on Farhan's preview approval.

### 2026-12-10 — D051 navbar, motion and carousels (with D050 Phases 2c and 3b)

- New sticky header (`HeaderBar` client part: active link underline, glass on scroll, right-side menu on phones via Vaul), bottom nav gains Classes, new ink footer with columns.
- Home: hero collage from real records, course ticker, "exam is coming" group-class banner and carousel, course showcase cards, tall tutor cards (8), real review row (shown from 3 reviews). Data: `getCourseShowcase`, `getReviewHighlights` in `landing-service.ts`.
- Group class list and detail restyled (sticky seat card). Student dashboard split into Coming up / Earlier (`src/lib/dashboard.ts`, tested). Booking page gets a Held → Paid → Confirmed → Done progress bar and an ink Meet-link panel; no booking logic changed.
- Copy pass (Farhan, 2026-12-10: "doesn't feel casual or human"): every student, parent and tutor-facing page rewritten in a friendly-senior voice. No more "Dhaka time" labels, "a person/a human checks", or defensive lines. Voice rules are in `DESIGN.md` under Copy and data. Emails and policy pages were not touched.
- Not merged yet: Farhan asked to see a preview first. The EN/বাংলা switch is the next piece.
### 2026-12-10 — D053 Continue with Google

- Google sign-in on `/login` and `/register`, shown only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. Links existing accounts by verified email (`User.googleId`), new people finish at `/register/google`, students still do the SMS step at `/login/phone` when codes are on. Details and safety rules in D053.
- Migration `20261210020000_google_sign_in` adds `User.googleId` (nullable, unique).
- Google Cloud redirect URI: `<NEXTAUTH_URL>/api/auth/callback/google`.

### 2026-12-10 — D049 group classes (cohorts)

- Tutors publish group classes at `/tutor/classes`; students browse `/classes` and take a seat at `/classes/[code]`, which creates a normal 15-minute hold and the usual bKash payment page. Admin watches fill, moves or cancels classes at `/admin/cohorts` (new console tile), and sets maximum seats at `/admin/settings`.
- Owner rules: base 3 seats, default max 10 (admin-editable), seats after the 3rd cost 3% of base more each, student no-show = no refund and normal tutor payout, tutor no-show = refund or reschedule. Full list in D049 and the refund policy page.
- Admin reschedule for a 1-on-1 lives on `/admin/bookings/[id]`.
- One migration, `20261210010000_d049_cohorts` (after D048's): `Cohort`, `PlatformSetting`, `Booking.cohortId`, `Booking.commissionPercent` (default 15 for existing rows), the `BOOKING_RESCHEDULED` email type, and the index changes in D049. Applied to production Supabase on 2026-12-10 (with D048).
- Verification: lint, typecheck, 239 unit tests, 69 integration tests against a local Postgres 16 (including seven students racing for five seats), and a 390px smoke of the tutor, student, public, admin and settings pages with no horizontal overflow.

## Previous: 2026-12-10 — D050 UI redesign, Phase 4a (For tutors, For parents)

- `/for-tutors`: recruitment page with the earnings calculator, how payouts work (from `AUTO_RELEASE_HOURS` and `COMMISSION_PERCENT`), what approval checks, and the three fairness rules.
- `/for-parents`: Bangla first (`lang="bn"`, parents addressed as আপনি) with an English summary at `#english`. Copy was written by Claude, not machine-translated, but a native speaker should read it before launch.
- Home links to both (a short Bangla parents block and "How tutoring works" in the tutor section). Both are in the sitemap. Header/footer links wait for cohorts PR #5, which edits those files.

## Previous: 2026-12-10 — D050 UI redesign, Phase 3a (booking, pay, auth)

- `/book/[slug]`: `BookingForm` uses course chips (radio group), the kit `SlotPicker` (day strip + time chips) and a sticky summary bar with "Hold this time" above the mobile nav.
- `PaymentInstructions`: amount highlighted, copy buttons for amount, bKash number and booking code, kit `Field`s with TrxID first. `HoldCountdown` turns margin red in the last 3 minutes and announces once a minute to screen readers.
- Auth pages: ruled background and a lifted card (`AuthCard`, `(auth)/layout.tsx`).
- The legacy `field`, `input`, `label`, `btn-*`, `error-box` and `success-box` utilities in `globals.css` now match the kit, so every older form and button shares the new look.
- Not touched on purpose: `dashboard`, `bookings/[id]` page, admin booking pages, header/footer. Cohorts PR #5 edits them; restyle after it merges.

## Previous: 2026-12-10 — D050 UI redesign, Phase 2b (search and tutor profile)

- `/search`: sticky course search that keeps other filters as hidden fields, removable active-filter chips (`src/lib/search-chips.ts`, tested), filters in a Vaul bottom sheet on phones and a sidebar on desktop (`TutorFilters` takes an `idPrefix` because it renders twice), results as `TutorSummaryCard`. The old `TutorCard` is removed.
- `/tutors/[slug]`: stamps for what approval checks, rating only from 3 reviews, bio with the red margin line, course chips, tap-to-load demo video (`DemoVideo`), Web Share / copy-link `ShareButton`, a sticky price-and-book bar above the mobile nav and a booking card on desktop.
- `CourseSearch` gained `hiddenFields` and `inputId`; buttons no longer wrap.
- Still to do in Phase 2: next free slot on search cards (needs a batched slot query), cohort and course pages (after PR #5), funnel events and share cards.

## Previous: 2026-12-10 — D050 UI redesign, Phase 2a (home page)

- `/` rebuilt with the kit in the plan's order: hero with course search and real course chips (`getPopularCourses` in `landing-service.ts`), real-only stats, featured tutors as `TutorSummaryCard`, three-step how-it-works, money-safe block with the refund ladder drawn from `STUDENT_CANCELLATION_LADDER`, tutor recruitment with an earnings calculator (real 15% commission math), FAQ, and the search again at the bottom.
- Pure helpers in `src/lib/home.ts` (`rankPopularCourses`, `estimateTutorEarnings`, `toTutorSummary`), tested in `tests/unit/home.test.ts`.
- Tutor stamps say "Uni email checked" because that is what approval verifies. Course-grade stamps need the grade field (plan decision 3) and a schema change; not built yet.
- Cohort block ("Exam is coming") waits for the cohorts PR (#5).
- `Button` gained a `marker` (highlighter) variant for dark sections.

## Previous: 2026-12-10 — D050 UI redesign, Phase 1 (component kit)

- New kit in `src/components/kit/` (exported from `index.ts`): Button/ButtonLink, Field, Chip/ChipLink, Badge, Stamp, Highlight, Price, SeatMeter, TutorSummaryCard, CourseSearch, SlotPicker, PayPanel, CopyButton, Sheet (Vaul), Toaster (Sonner), EmptyState, Skeletons. Icons from `@phosphor-icons/react` (`/dist/ssr` in server components).
- `src/lib/format.ts` with `formatTaka` (integer-only, Bangla digits), `shouldShowRating` (3+ reviews), `seatsLeftLabel`; covered by `tests/unit/format.test.ts`.
- `/dev/ui` shows every part with sample content and returns 404 in production.
- Nothing in existing pages uses the kit yet; Phase 2 rebuilds home, search, tutor profile, cohort and course pages with it.

## Previous: 2026-12-10 — D050 UI redesign, Phase 0 (setup and tokens)

- Tailwind v3 → v4.3.5 via the official upgrade tool: `tailwind.config.ts` and `autoprefixer` removed, `@tailwindcss/postcss` added, `@tailwind` directives replaced with `@import "tailwindcss"`, `@layer components` classes now `@utility`. The codemod renamed v3 classes (`rounded` → `rounded-sm`, `shadow-sm` → `shadow-xs`, `break-words` → `wrap-break-word`, `outline-none` → `outline-hidden`, `backdrop-blur` → `backdrop-blur-sm`).
- New `src/styles/tokens.css` (palette, type scale, radius, motion) and `src/app/fonts.ts` (Anek Latin, Anek Bangla, Hind Siliguri via `next/font`). Old colour names are aliases onto the new palette, so every page already shows the new look.
- New utilities `hl`, `stamp`, `ruled`, `press`; buttons press to 0.97; headings use the display face.
- Logo, favicon, global error page and email templates moved to the new colours.
- `DESIGN.md` at the repo root holds the rules. Next: Phase 1, the component kit and a dev-only gallery.

## Previous: 2026-12-10 — D048 SMS login codes for students

- `PHONE_VERIFICATION=signup_and_login` makes students enter a 6-digit SMS code at every login. The first one after signup also confirms the phone. Tutors and admins are unaffected. Default `off`. Real SMS: `SMS_PROVIDER=bulksmsbd` with `BULKSMSBD_API_KEY` and `BULKSMSBD_SENDER_ID`.
- New: `User.phoneVerifiedAt` and the `PhoneVerificationCode` table (migration `20261210000000_phone_verification`; run `npm run prisma:deploy`), `src/lib/phone-verification.ts`, `src/lib/sms/provider.ts`, `phone-verification-service.ts`, `/api/auth/login-code`, a code step in `LoginForm`, a `code` credential in NextAuth, and a `phoneCodeVerified` JWT claim checked in `getCurrentUser`.
- Dev: codes print in the terminal and are saved to `.sms/`.
- Open: choose a Bangladeshi SMS provider and add it to `sendSms`. Keep the mode `off` in production until then; `check:launch` enforces this.
- Remaining port from `ItaKitaa_MVP`: the bKash gateway for M11.

## Previous: 2026-12-10 — D047 repeat chat-flag senders

- `/admin/flags` shows a "Repeat" badge and a summary line for senders with 3+ flagged messages in the last 30 days, and links each sender to their admin account page.
- Logic: `REPEAT_FLAG_THRESHOLD`, `REPEAT_FLAG_WINDOW_DAYS`, `isRepeatFlagSender` in `src/lib/flags.ts`; `countRecentFlagsBySender` in `src/server/services/chat-queries.ts`.
- Advisory only: nothing is created or punished automatically. No schema change.

## Previous: 2026-10-29 — Local two-account money smoke

- Ran the whole money path through the real UI in headless Edge at a true 390×844 viewport (CDP device emulation), with three labelled `@example.test` accounts and an approved ৳300/hour tutor.
- 39 page measurements across 6 phases and 0 horizontal overflow. Booking A went hold → payment → admin confirm → student confirm → tutor confirm → review → payout. Booking B went hold → payment → admin confirm → cancel 14 days out → refund paid.
- 14/14 money checks passed: commission ৳45, tutor payout ৳255 PAID, review saved, and on the cancelled booking a 100% ৳300 refund PAID with no payout. Platform retained ৳45 overall.
- Admin audit rows written for both confirms, the payout, and the refund. Console email provider logged 10 messages.
- No bug found. No app code, schema, copy, or environment variable changed. Booking A's times were moved into the past in the dev database so completion would open; that is a fixture, not a code path.
- All smoke data was deleted afterwards (bookings, payments, payout, refund, review, audit rows, email logs, accounts, profile, course, windows, media, email files), and the database is back to 4 users / 1 tutor / 1 booking / 1 payment / 1 audit row.
- This is a rehearsal, not the launch smoke. The real two-phone run with real amounts is still open in `docs/LAUNCH.md`.

## Previous: D046 — Node 22 and Vitest 5

- Raised `engines.node` to `>=22.12.0` and moved the CI `node-version` from 20 to 22. Node 24.19.0 is installed locally.
- Upgraded `vitest@2.1.9` to `vitest@5.0.5`, `@types/node@20.19.43` to `22.20.5`, and added `vite@8.3.5` as a pinned dev dependency because Vitest 5 makes Vite a required peer.
- `npm audit` reports 0 vulnerabilities. The critical `vitest`/`tinypool`, high `vite`, and moderate `@vitest/mocker`/`esbuild`/`vite-node` items from D043 are gone.
- Checked the Vitest 2→5 breaking changes against this suite: no `vi.fn<T>` generics, `test.sequential`, unawaited `.resolves`/`.rejects`, `toThrow("")`, fake timers, or browser mode. The only `vi.mock` is a top-level factory in `tutor-flow.test.ts`; its resolved implementation survives `clearMocks`, which is now `true` by default.
- No production code, schema, API shape, copy, or environment variable changed.
- Verification: lint clean, typecheck clean against Node 22 types, 194 unit tests across 20 files, 57 integration tests across 9 files (1094.5s against the remote Supabase pooler; D045's run on Vitest 2 took 648s, so the gap is pooler latency, not the runner), clean production build, and `check:launch` at 9 pass / 9 expected local warnings / 0 failures. The first unit run spent 14.2s building Vite's dependency cache; the next run took 1.9s.

## Previous: D045 — Launch hardening

- Lighthouse accessibility, best-practices, and SEO each scored 100 on the landing page, search, login, register, all four policy pages, the student dashboard, the admin console, the payment queue, user search, the audit viewer, review moderation, and the 404 page.
- True 390×844 headless Edge/CDP pass on `/`, `/search`, `/login`, `/register`, `/policies/refund`, `/policies/privacy`, and `/does-not-exist`: every page reported `innerWidth: 390`, `scrollWidth: 390`, `bodyScrollWidth: 390`, and no horizontal overflow. The skip link, wordmark, and inline footer links are shorter than 44px but meet the WCAG 2.5.8 24px target-size rule with their spacing; primary controls were already 44px.
- Added `src/app/icon.svg`, which removed the `/favicon.ico` 404 that showed up in the console on every page.
- `src/lib/rate-limit.ts` is now bounded: 2,000 buckets maximum, expired entries pruned at most once a minute (`SWEEP_INTERVAL_MS`), and the oldest active entries evicted only under an extreme key spray. Added `rateLimitBucketCount()` for tests.
- `/api/chat/auth` (Pusher private-channel auth) gained a 60/minute per-user limit. Admin mutations stay guarded by `requireAdmin()` and audit rows rather than a per-instance limit.
- `config/security-headers.js` adds `Cross-Origin-Resource-Policy: same-origin`, `Origin-Agent-Cluster: ?1`, `X-Permitted-Cross-Domain-Policies: none`, and replaces the deprecated `interest-cohort` permission with `browsing-topics=()`.
- `check:launch` fails when `NEXTAUTH_SECRET === CRON_SECRET` and warns when `DATABASE_URL` lacks `sslmode=require` (or stricter). The parameter is documented in `README.md`, `.env.example`, and `docs/LAUNCH.md`.
- Added `docs/BACKUP_AND_RECOVERY.md` (Supabase retention/PITR, manual `pg_dump`, scratch-database restore drill with sanity queries, R2 recovery, secret rotation, restore cadence, incident severity and first-15-minutes guidance). Linked it from `docs/LAUNCH.md`, `docs/ADMIN_RUNBOOK.md`, and `README.md`, and added data-loss and restore rows to the runbook incident table.
- Raised `vitest.config.ts` `hookTimeout` to 120s. The remote Supabase pooler made the completion suite's 10-second cleanup hook time out on the first full run even though all 57 tests passed; the rerun finished cleanly and the leftover `m7-*` users were removed.
- Verification: lint clean, typecheck clean, 194 unit tests across 20 files, 57 integration tests across 9 files (648.28s), clean production build with 35 page routes and 41 API routes (16/16 static tasks), and `check:launch` at 9 pass / 9 expected local warnings / 0 failures.
- No migration, no schema change, no money or copy change, and no new environment variable (only a documented query parameter). The temporary admin/student smoke account, its session, the Edge profile, and the smoke scripts were removed.

## Previous: D044 — Zod 4

- Upgraded `zod@3.24.1` to `zod@4.6.7` exactly, clearing the last runtime advisory (memory exhaustion, fixed in 4.6.6+).
- Every schema in `src/lib/validation` now uses v4 params: `error` instead of `errorMap`/`invalid_type_error`/`required_error`, and `code: "custom"` instead of `z.ZodIssueCode.custom`. All warm messages were preserved.
- Email fields trim and lowercase, then `.pipe(z.email("..."))`. `optionalNote` applies `.transform(...)` before `.optional()` so an omitted note stays optional.
- Verification: lint clean, typecheck clean, 190 unit tests across 20 files, 57 integration tests across 9 files (651.43s), clean production build with 35 page routes and 41 API routes, `check:launch` at 8 pass / 8 expected warnings / 0 failures.
- True 390×844 headless Edge/CDP smoke on the student and tutor register forms: no horizontal overflow, inputs 16px/50px, 44px submit, and the existing empty-field, invalid-email, and tutor study-detail messages still render. All submissions were rejected with HTTP 400, so no data was created.
- `npm audit`: the Zod advisory is gone. Remaining are the development-only Vitest/tinypool/Vite items recorded in D043.
- No migration, no environment variable, and no API or UI shape change. Temporary Edge profile and smoke script were removed.

## Previous: D030 — Next.js 16 and React 19

- Upgraded to `next@16.4.3`, `react@19.3.1`, `react-dom@19.3.1`, `eslint@9.39.5`, `eslint-config-next@16.4.3`, `typescript@5.9.3`, React 19 type packages, `tsx@4.23.15`, `vitest@2.1.9`, and `postcss@8.5.31`.
- All 21 pages and 27 route handlers now await Promise-based `params`/`searchParams`. `src/middleware.ts` became `src/proxy.ts` with the same `withAuth` matcher, login redirects, and 403 for authenticated non-admins on `/admin`. `next-env.d.ts` is gitignored as generated output, and CI runs `npx next typegen` before lint/typecheck.
- Replaced `.eslintrc.json` + `next lint` with flat `eslint.config.mjs` + `eslint .`. The two new findings were fixed without rule-linting the app away: the suspension clock moved into a helper, and `global-error.tsx` keeps one documented link exception because it renders outside the root layout.
- Kept `next-auth@4.24.15`, `zod@3.24.1`, and `vitest@2.1.9` on purpose; D043 records why those are separate migrations, along with the remaining audit debt. Zod has since moved to 4.6.7 in D044.
- Verification: lint clean, typecheck clean (also without generated dev types), 188 unit tests across 20 files, 57 integration tests across 9 files (837.94s), and a clean production build with 35 page routes and 41 API routes. `check:launch` in development reported 8 pass, 8 expected warnings, 0 failures.
- True 390×844 headless Edge/CDP smoke on landing, policies index + all four policies, search, register, login, the signed-in student dashboard, and 404: every page reported `innerWidth: 390`, `scrollWidth: 390`, `bodyScrollWidth: 390`, no horizontal overflow, the correct 57px/four-link bottom nav, the logged-out redirect to `/login?callbackUrl=%2Fdashboard`, student 403 on `/admin`, and register inputs at 16px/50px with a 44px submit button.
- `npm audit`: the Next.js critical advisory is gone. Remaining are development-only Vitest/tinypool/Vite items and the Zod 3 memory-exhaustion high, all recorded in D043. D044 has since cleared the Zod item.
- Removed the temporary smoke user, CDP script, screenshots, and Edge profile after verification. No migration and no new environment variable.

## Previous: M10

- Built M10: the landing page, four policy pages, mobile navigation and polish, production headers/readiness checks, and launch/ops docs.
- Landing stats reuse `eligibleTutorWhere()` and featured tutors reuse the public `searchTutors` projection. Zero values are omitted; a zero-tutor page says we are onboarding the first tutors instead of inventing numbers. The page fails soft on a database error and shows the honest empty state.
- Hero CTAs are session-aware: guests see signup, students see search/dashboard, tutors see their dashboard/sessions, and admins see the admin console. The tutor apply CTA is hidden for non-tutors.
- Policies live in `src/config/policies.ts` + `src/config/policy-content.ts`; the refund table reads `STUDENT_CANCELLATION_LADDER` and `TUTOR_NO_SHOW_GOODWILL_BDT` so copy cannot drift. `/policies/[slug]` is `force-dynamic` (no `generateStaticParams`) because the shared header catches session-read failures, which would otherwise let Next prerender the pages with the logged-out header.
- Added `MobileNav`/`MobileNavBar`, mobile header trimming, safe-area padding, the skip link, loading skeletons, a warmer 404, `error.tsx`, and `global-error.tsx`.
- Added `config/security-headers.js` (+ `.d.ts`) as the single CSP source, production-only HSTS, the R2 public origin, the R2 upload host in `connect-src`, and Pusher HTTPS/WSS. `next.config.js` consumes it.
- Added `npm run check:launch` (`src/lib/launch-readiness.ts`, `scripts/check-launch.ts`), `docs/LAUNCH.md`, `docs/ADMIN_RUNBOOK.md`, and Pro/Hobby cron examples in `deploy/`.
- Added rate limits to unpaid cancel and Meet-link join, and added policy links to signup, booking, the cancellation quote, and the chat report dialog.
- Verification: lint clean, typecheck clean, 188 unit tests across 20 files, 57 integration tests across 9 files (774.75s), and a clean production build (34/34 static-generation tasks). `check:launch` in development reported 8 pass, 8 expected warnings, 0 failures.
- True 390×844 headless Edge/CDP smoke on landing, policies index + all four policies, search, empty search, register, login, dashboard, and a confirmed booking with chat: every measured page reported `innerWidth: 390`, `scrollWidth: 390`, zero horizontal overflow, and the correct bottom nav; the report dialog fit at 358px, register inputs measured 16px/50px, and the submit button 44px.
- Removed the temporary smoke student, booking, payment, two messages, screenshots, CDP scripts, and Edge profile after verification.

## Previous: M9

- Built M9: dispute resolution, flag/report adjudication, expanded user detail, the audit viewer, money-queue search, participant Meet-link click tracking, and the full admin booking timeline.
- Added `dispute-service.ts`, `audit-queries.ts`, `join-service.ts`, `src/lib/disputes.ts`, `src/lib/validation/admin.ts`, the dispute resolution/flag/report APIs, `/admin/disputes/[id]`, `/admin/audit`, `/api/bookings/[id]/join`, and the admin resolution/search/transcript components.
- Dispute outcomes are `RELEASE_FULL`, `RELEASE_PARTIAL`, `REFUND_FULL`, and `REFUND_PARTIAL`. Releases end `COMPLETED`; refunds end `CANCELLED` with `DISPUTE_REFUND`. Refund + payout can never exceed `amountDue`; refunds and payouts are queued as `PENDING` for the normal money queues, and resolution writes one `DISPUTE_RESOLVED` audit row.
- Flag/report decisions require a note, can add a strike, and a report can also suspend or ban the reported account in the same transaction. A flag alone is still advisory only.
- `/admin/users/[id]` now shows bookings, payments, disputes, reports, flags, strikes, join evidence, and audit history. `/admin/audit` filters by actor/text, action, entity type, and entity ID at 50 rows per page.
- Added participant-only Meet-link click tracking as dispute evidence and a unified booking timeline; a click is never treated as proof of attendance.
- Added money-queue search by booking code, name, trx ID, or phone, and changed middleware to return 403 for authenticated non-admins on `/admin` pages while unauthenticated users still redirect to login.
- Added the missing shared `.input` style after the 390px smoke showed admin form controls rendering as native dark controls.
- Added 7 unit tests and 7 integration tests. Ran lint, typecheck, 172 unit tests, 56 integration tests, and a clean 33-page production build.
- Ran a true 390×844 headless Edge/CDP smoke across the admin console, dispute case, reports, flags, audit, user detail, booking timeline, and searched payment queue; every page reported `innerWidth: 390`, `scrollWidth: 390`, and no overflow. The manual flow closed a partial refund, resolved a flag with a strike, resolved a report with a strike and 7-day suspension, searched the payment queue, filtered the audit log, viewed the booking timeline, and confirmed a student received HTTP 403 on `/admin`.
- Removed the temporary smoke users, two bookings, two payments, refund, dispute, flag, report, messages, strikes, join log, audit rows, screenshots, CDP scripts, and Edge profile after verification. The unrelated pre-existing tutor-approval audit row was preserved.

## Exact next step

### 1. Push state

Everything through the 2026-10-29 money smoke is pushed: `1bb8d51`, `f06f52d`, `54c195f`, `20cac40`, `acdc7e3`, `78ab91e`, `59f5d48`, `9a7a2b9`, `541b84c`, `72aa0ac`, `bd17703` (D030), `6ef0de1` (D044), `01c9448` (docs), `60656a8` (D045), `08cbe3c` (docs D045 push), `8a234a7` (D046), `bcaa24a` (docs D046 push), and `5a08e02` (money smoke). `main` and `origin/main` are at the same commit and the working tree is clean.

If a future push fails with a credential prompt, run it from a shell that has GitHub access; the agent environment stores no credentials.

D030, D044, D045, and D046 add no migration. No `prisma:deploy` step is needed.

### 2. Deploy and finish launch setup

1. Follow `docs/LAUNCH.md` in order.
2. Provision Resend, R2, and Pusher; set the real platform bKash number and support contact.
3. Create the Vercel project, add the production environment, apply migrations, seed the admin, and run `npm run check:launch`.
4. Do the two-account money smoke on real phones, then decide the cron plan (Pro 5-minute or Hobby/external daily). The local rehearsal of that path passed on 2026-10-29: the whole flow works through the UI at 390px with correct money, so the remaining risk in this step is the real payment rail and real devices, not the app logic.
5. No deferred dependency migration remains: Next 16 (D030/D043), Zod 4 (D044), and Node 22 + Vitest 5 (D046) are all done, and `npm audit` reports 0 vulnerabilities. The next audit item to watch is a major upgrade of Prisma, NextAuth, or Next itself, each of which needs its own decision record.

M11 (optional bKash merchant integration) is **not started**.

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
- `src/app/(public)/page.tsx` — honest landing page with real search, real stats, featured tutors, refund callout, tutor CTA, and FAQ.
- `src/app/(public)/policies/` — policy index and `/policies/[slug]` pages, rendered per request for the session-aware header.
- `src/components/policies/` — policy article renderer and navigation.
- `src/config/policies.ts` and `src/config/policy-content.ts` — policy registry and copy.
- `src/lib/landing.ts` and `src/server/services/landing-service.ts` — real-only stat filtering and featured tutors.
- `src/components/layout/MobileNav.tsx` and `MobileNavBar.tsx` — role-based mobile bottom navigation.
- `src/app/(app)/loading.tsx`, `src/app/(public)/loading.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/not-found.tsx` — loading and failure states.
- `config/security-headers.js` (+ `.d.ts`) and `next.config.js` — shared CSP, HSTS, and baseline headers.
- `src/lib/launch-readiness.ts` and `scripts/check-launch.ts` — secret-free production configuration gate.
- `docs/LAUNCH.md` and `docs/ADMIN_RUNBOOK.md` — launch steps and daily operations.
- `docs/BACKUP_AND_RECOVERY.md` — backups, restore drill, secret rotation, and incident response.
- `deploy/vercel.cron.pro.json` and `deploy/vercel.cron.hobby-daily.json` — cron examples.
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
- `src/app/(app)/admin/flags/` and `reports/` — flag and safety-report queues with resolve/dismiss, optional strikes, and report-driven account actions.
- `src/app/(app)/admin/disputes/page.tsx` and `disputes/[id]/page.tsx` — open-dispute queue, full evidence case page, and resolution form.
- `src/app/(app)/admin/audit/page.tsx` — filterable, read-only audit viewer.
- `src/app/(app)/admin/bookings/[id]/page.tsx` — admin cancel/no-show decisions, the full booking timeline, completion/dispute context, and the read-only chat transcript.
- `src/app/(app)/tutor/bookings/page.tsx` — tutor booking list.
- `src/app/api/bookings/` — booking create, unpaid cancel, payment evidence, confirmed-cancel, completion, dispute, review, messages, report, and Meet-link join routes.
- `src/app/api/chat/auth/route.ts` — private Pusher channel authorization.
- `src/components/booking/ChatPanel.tsx` — transcript, composer, polling/Pusher, and report dialog.
- `src/components/booking/CompletionPanel.tsx` — confirm, dispute form, and post-session copy.
- `src/components/booking/ReviewForm.tsx` and `BookingReviewCard.tsx` — student review submission and read-only review state.
- `src/app/api/admin/reviews/` — guarded hide/unhide review mutations.
- `src/app/api/admin/users/` — guarded strike, warning, and suspend/ban/restore mutations.
- `src/app/api/admin/disputes/`, `flags/`, `reports/` — guarded M9 adjudication mutations.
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
- `src/components/admin/` — dispute resolution, flag/report actions, queue search, and the admin chat transcript.
- `src/lib/` — auth, env, email, token, validation (including `validation/admin.ts`), API helpers, slug, tutor rules, upload rules, search helpers, slots, availability, booking rules, money, payment transitions, payment validation, completion timing, chat access, keyword flags, chat validation, review helpers/validation, and dispute split helpers (`lib/disputes.ts`).
- `src/server/services/auth-service.ts` — registration, verification, reset.
- `src/server/services/tutor-service.ts` — tutor save/submit/list/approve/reject, slug choice, audit rows, emails.
- `src/server/services/search-service.ts` — eligible-tutor queries, ranking, pagination, public profile reads.
- `src/server/services/availability-service.ts` — ownership/approval guards, window CRUD and overlap checks.
- `src/server/services/booking-service.ts` — slot queries, booking transaction, hold expiry, unpaid cancel, participant reads.
- `src/server/services/payment-service.ts` — submit/confirm/reject, cancellations, no-shows, refund/payout payment, review expiry.
- `src/server/services/completion-service.ts` — confirmation, disputes, completion-pending prompts, auto-release, and reminders.
- `src/server/services/email-retry-service.ts` — bounded retry of failed tracked emails.
- `src/server/services/payment-queries.ts` — admin payment/refund/payout/booking reads, including money-queue search.
- `src/server/services/dispute-queries.ts` — admin dispute queue and case-read queries.
- `src/server/services/dispute-service.ts` — guarded dispute resolution, split validation, refund/payout queueing, counters, and audit.
- `src/server/services/audit-queries.ts` — filterable, paginated audit reads.
- `src/server/services/join-service.ts` — participant-only Meet-link click evidence.
- `src/server/services/chat-service.ts` — participant chat access, message writes, flags, reports, and admin transcript reads.
- `src/server/services/chat-queries.ts` — admin flag and report queue reads.
- `src/server/services/review-service.ts` — create review, transactional aggregates, hide/unhide, and review-request cron.
- `src/server/services/review-queries.ts` — low-rating, hidden, and recent review reads.
- `src/server/services/moderation-service.ts` — strikes, tutor warnings, suspend/ban/restore, flag/report resolution, and audit rows.
- `src/server/services/moderation-queries.ts` — admin account list/detail and active-strike reads.
- `src/server/services/account-service.ts` — banned/suspended account guard for protected writes.
- `src/lib/realtime/pusher-server.ts` — private channel auth and best-effort message triggers.
- `src/server/payments/provider.ts` — manual provider interface; bKash merchant provider is intentionally not implemented.
- `src/server/storage/` — local and R2 storage drivers, magic-byte checks, public media URLs.
- `tests/unit/` and `tests/integration/` — tests.
- `docs/DECISIONS.md` — decision log (D001–D045).

## Environment setup still needed

| Service | Status | Used for | Fallback until ready |
|---|---|---|---|
| Supabase | Connected; migration applied | Postgres | none |
| Resend | Not set up | verification/reset/reminders | console email provider |
| Cloudflare R2 | Not set up | photos/demo videos | local storage driver (dev only; production refuses it) |
| Pusher | Not set up | realtime chat | polling fallback (M6) |
| Vercel | Not set up | hosting/cron | local dev |

Production requires `EMAIL_PROVIDER=resend`, `STORAGE_DRIVER=r2`, real `DATABASE_URL`/`DIRECT_URL`, and strong secrets. The app rejects the console email provider and the local storage driver in production. Set `NEXT_PUBLIC_SUPPORT_EMAIL` or `SUPPORT_WHATSAPP` so people can reach a human; the support email falls back to the address parsed from `EMAIL_FROM`. `npm run check:launch` reports the exact gaps.

## Pitfalls to remember

- Runtime uses the session pooler on `5432` with `connection_limit=1&connect_timeout=15&pool_timeout=20`; migrations use `5432`. The transaction pooler on `6543` was about 5x slower from this network and caused prepared-statement errors. Restart `npm run dev` after changing `.env`.
- `getCurrentUser()` is wrapped in React `cache()` so the header and page share one DB lookup. The header uses the JWT for display only; protected pages still do the DB ban/suspension/session check.
- Admin queue counts are one raw SQL query, not six sequential Prisma counts.
- The Supabase project is in `ap-southeast-2` (Sydney) and `vercel.json` runs the app there too (`syd1`, D092). If the database moves to Singapore or Mumbai, move `regions` with it.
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
- `/policies/[slug]` is `force-dynamic` and deliberately has no `generateStaticParams`. The shared header catches a failed session read, which also swallows Next’s dynamic-rendering signal; adding static params makes Next prerender the policy pages with the logged-out header. Unknown slugs still return 404 via `getPolicy()` + `notFound()`.
- Landing trust numbers come only from `getLandingStats()` and `eligibleTutorWhere()`. Zero values are omitted, and a zero-tutor page says we are onboarding the first tutors. Never add a fallback count, testimonial, or placeholder review.
- Landing CTAs depend on the session role. Do not hard-code “Create a student account” in the hero; a signed-in student must see search/dashboard instead.
- CSP lives only in `config/security-headers.js` and is shared with the unit tests. When adding a new external script, font, image, or upload origin, update that file and its test together. `'unsafe-inline'` is required by the App Router; `'unsafe-eval'` is development-only. R2 uploads need the account host in `connect-src`, not just the public media origin.
- Run `npm run check:launch` before a production deploy and after any environment change. It never prints secrets. In development, missing production services are warnings; with production values, required gaps fail.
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
- Disputes are participant-only to open. Opening one sets `DISPUTED`, stores `disputedAt`, and writes one `Dispute` row. Admin resolution is one-way: only an `OPEN` dispute on a `DISPUTED` booking with a `HELD` payment and no existing payout/refund can be closed. Do not add a reopen or a second resolution path.
- Dispute outcomes are exact: `RELEASE_FULL` pays `tutorPayout` with no refund; `RELEASE_PARTIAL` needs both amounts; `REFUND_FULL` refunds `amountDue`; `REFUND_PARTIAL` refunds 1..`amountDue - 1`. The service enforces integer taka and `refundAmount + payoutAmount <= amountDue`. Releases end `COMPLETED`; refunds end `CANCELLED` with `DISPUTE_REFUND`.
- A dispute resolution queues `PENDING` `Refund`/`Payout` rows; it never sends bKash money directly. The normal refund/payout queues are still the human money step. Resolution increments exactly one of `sessionsCompleted`/`sessionsCancelled`.
- Keyword flags are advisory. Resolving or dismissing one writes `FLAG_RESOLVED`, but only an explicit strike punishes the sender. Reports can add a strike and, on resolve, suspend or ban the reported account in the same transaction. Keep the admin-target and self-moderation guards.
- Meet-link clicks are evidence, not attendance. `POST /api/bookings/[id]/join` must stay participant-only and should only set the first `studentJoinedAt`/`tutorJoinedAt`. Never treat a click as proof of a no-show or completion.
- The audit viewer is read-only and append-only. Every admin mutation writes an `AuditLog` row; never add an edit or delete route for audit rows. Keep the viewer filters and 50-row pagination stable.
- Authenticated non-admins receive HTTP 403 on `/admin` pages; unauthenticated visitors redirect to `/login`. APIs must still call `requireAdmin()`; middleware alone is not authorization.
- Admin form controls use the shared `.input` class in `globals.css`; do not rely on browser-default inputs, which render as dark native controls in headless/dark environments.
- Money-queue search is a read-only filter over the existing queues. Keep the no-match copy honest and never invent a payment, refund, or payout row.
- Reminders go only to `CONFIRMED` bookings in the T-24h and T-2h windows. `reminderWindow` boundaries are (2h, 24h] and (0, 2h]; after the start, no reminder.
- `EmailLog.subject/html/text` are the retry payload. New tracked emails always store them; old rows without a payload are skipped. The retry task claims `FAILED` rows atomically and stops at three attempts. Never reuse an existing dedupe key for a different message.
- Admin dispute pages resolve money through the guarded service; never set a booking, refund, payout, or payment status from a page or route handler directly. The normal money queues remain the only place a refund or payout is marked paid.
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
- Keyword flags are advisory and can be triggered by a legitimate bKash refund conversation. Flag resolution requires a human note; a strike is a separate choice. Report resolution can also apply a suspend/ban action, and every path writes audit rows.
- Never add an edit/delete route for messages, flags, reports, payments, reviews, or audit logs. Use status fields for any future lifecycle.
- The remote Supabase pooler can exceed Vitest's 5-second default, so `vitest.config.ts` sets `testTimeout: 60_000` and `hookTimeout: 120_000`. Keep both for integration runs.
- Node 22.12+ is required (D046). Vitest 5 needs it, `engines.node` enforces it, and CI runs Node 22. `vite` stays a pinned dev dependency because Vitest 5 makes it a peer; do not remove it or let the versions drift apart.
- Vitest 5 clears mock history before every test (`clearMocks: true`) and fails a test whose async assertion is not awaited. New tests should not depend on call history leaking between tests, and every `.resolves`/`.rejects` must be awaited.
- After a large change, restart `npm run dev` instead of trusting a long-lived hot-reload session. A stale M4 dev server returned 500 for `/login` and `/tutors/[slug]` until restarted.
- `npm run seed:dev` is local-only and labelled. Never run it against production or remove its production guard.
- For 390px checks, the in-app browser cannot force a mobile viewport. Use headless Edge/Chrome with `Emulation.setDeviceMetricsOverride` (as done for M2–M10) instead of iframe or `window.open` sizing. Check `document.documentElement.scrollWidth` on every page, the bottom nav links for the current role, and any open dialog.
- Integration test files share one database. `npm run test:integration` runs them sequentially to keep cron/reminder counts deterministic; parallel files can see each other's bookings. Keep `--no-file-parallelism` unless the tests get isolated databases.

## Security debt

No known advisories. `npm audit` reports 0 vulnerabilities: the Next.js 16 / React 19 migration cleared the critical framework advisory (D030/D043), Zod 4 cleared the memory-exhaustion high (D044), and the Node 22 + Vitest 5 migration cleared the development-only Vitest/Vite items (D046). The app avoids `next/image`, rewrites, Server Actions, custom servers, and CSP nonces, and production is Vercel/Linux. Do not lower the Node baseline or reintroduce an older Vitest/Vite pair; that would bring the advisories back.

## Git

The local repository is initialized. `main` contains:

- `1bb8d51` — initial commit;
- `f06f52d` — M2 tutor profiles, media upload, and admin approval;
- `54c195f` — M3 search, filters, and public profiles;
- `20cac40` — M4 availability, Dhaka slots, and booking holds;
- `acdc7e3` — M5 manual payments, escrow, cancellations, refunds, and payouts;
- `78ab91e` — M6 booking chat, keyword flags, and safety reports;
- `59f5d48` — M7 completion, disputes, reminders, and auto-release;
- `9a7a2b9` — M8 reviews, ratings, and moderation actions;
- `541b84c` — M9 admin dispute resolution and audit tools;
- `72aa0ac` — M10 landing, policies, mobile polish, and launch readiness;
- `bd17703` — D030 Next.js 16 and React 19;
- `6ef0de1` — D044 Zod 4;
- `60656a8` — D045 launch hardening;
- `8a234a7` — D046 Node 22 and Vitest 5;
- `5a08e02` — local money-path smoke record.

`main` and `origin/main` are at the same commit and the working tree is clean. M7 and M8 migrations are already applied to the connected dev database. M9, M10, D030, D044, D045, and D046 add no migration. Never commit `.env`, `.uploads/`, or `.emails/`.
