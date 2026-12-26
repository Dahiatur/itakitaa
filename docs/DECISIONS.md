# Decisions

Decisions made during planning/build. Newest last. Format: ID, decision, why, impact.

## D001 — Single Next.js app, no separate API server
**Decision:** All pages and API route handlers live in one Next.js 14 app.
**Why:** Locked; fewer moving parts on Vercel.
**Impact:** Domain logic must stay in importable services, not inside HTTP handlers.

## D002 — JWT sessions with a database check on protected actions
**Decision:** NextAuth Credentials provider, JWT session (7d). `getCurrentUser()` reloads the user and rejects banned/suspended users on app pages and mutations.
**Why:** Credentials provider in NextAuth v4 requires JWT sessions; DB checks still let us revoke safety-sensitive access immediately.
**Impact:** Reads by a just-banned user may briefly work; all writes, chat, booking, admin, and dashboards are blocked.

## D003 — Email + password only at launch
**Decision:** No Google OAuth until after launch.
**Why:** One auth path to test; avoids Google Cloud setup and account-linking edge cases.
**Impact:** Revisit after launch if signup friction is high.

## D004 — Tutor accounts must use a university email domain
**Decision:** Tutors register with an email ending in an allowlisted BD university domain (`*.edu.bd`, `*.ac.bd`, plus explicit domains). Students can use any email. Admin approves every tutor anyway.
**Why:** Locked university-email requirement; verification + manual approval gives two checks.
**Impact:** Tutors without a university email cannot join at launch. Admin cannot bypass this in v1.

## D005 — One-hour sessions only
**Decision:** Every booking is 60 minutes. Slots start on the hour. Price is hourly.
**Why:** Blueprint prices per hour; shorter/longer sessions add pricing, conflict, and refund complexity.
**Impact:** Schema keeps `durationMinutes` for later, but the UI and slot generator only offer 60.

## D006 — 2-hour minimum lead time, 30-day booking horizon
**Decision:** A slot must start at least 2 hours from now and at most 30 days out.
**Why:** Prevents instant bookings nobody can prepare for; keeps slot computation bounded.
**Impact:** Config values; easy to change.

## D007 — No separate tutor acceptance step
**Decision:** Admin payment confirmation is the only approval gate. Tutors can raise a problem in chat/support; they cannot accept/decline a request in-app.
**Why:** Simplifies the booking/payment state machine; every tutor is pre-approved and sets their own availability.
**Impact:** Female tutors' "decline within 2 hours" from the blueprint is deferred. Revisit if safety feedback requires it.

## D008 — 15-minute hold, then a 12-hour payment-review reservation
**Decision:** Student has 15 minutes to submit a bKash transaction ID. After submission the slot stays reserved (unbookable) for up to 12 hours while admin verifies. If review expires, booking expires and a refund task is created if money was received.
**Why:** Manual admin review cannot reliably happen inside 15 minutes; releasing a paid student's slot would be worse.
**Impact:** Unique active-booking index includes `PAYMENT_SUBMITTED`. Admin is alerted at submission and again before review expiry.

## D009 — Partial unique index for active bookings
**Decision:** Raw SQL unique index on `("tutorId", "startAt")` where status is one of `PENDING_PAYMENT`, `PAYMENT_SUBMITTED`, `CONFIRMED`, `COMPLETION_PENDING`, `DISPUTED`.
**Why:** Cancelled/expired bookings must free the slot; Prisma cannot express partial unique indexes.
**Impact:** Index is added in a SQL migration. Never auto-format/reset it away.

## D010 — Integer money, floor rounding
**Decision:** All amounts are integer taka. Commission and percentage refunds use `Math.floor`. Boundary rule: `>= 24h` is full refund; `>= 4h` is 90%; `>= 1h` is 70%; `< 1h` is 50%.
**Why:** No floats, deterministic payouts, no over-refunding.
**Impact:** Rounding tables are covered by unit tests. `PAYMENTS_SPEC.md` is authoritative.

## D011 — Refunds and payouts are manual bKash transfers
**Decision:** Admin sends money via bKash and records the transaction ID. The app tracks `PENDING` → `PAID`; it does not move money at launch.
**Why:** Locked manual-first payment flow; no merchant API yet.
**Impact:** Ops runbook required. Every manual action is audit-logged.

## D012 — ৳20 tutor-no-show goodwill is paid as cash, not stored credit
**Decision:** Tutor no-show gives a 100% refund plus a separate ৳20 goodwill refund row. No reusable credit ledger at launch.
**Why:** A credit balance would complicate every booking/refund path; cash is simpler and better for the student.
**Impact:** Slight deviation from the blueprint's "৳20 credit"; flagged for approval. Can become a ledger later.

## D013 — Rescheduling deferred
**Decision:** No in-app reschedule at launch. Student cancels under policy and rebooks, or support/admin handles an exception.
**Why:** Reschedule touches holds, unique constraints, reminders, and payment state. Not required for the first 50 sessions.
**Impact:** Blueprint's 2-reschedule rule is deferred. Recorded in PROGRESS.

## D014 — Admin declares no-shows
**Decision:** No automatic no-show detection. Admin uses join logs, chat, and reports to mark student/tutor no-show.
**Why:** No duration tracking and no Calendar API; automated judgement would be unsafe.
**Impact:** No-show buttons live in the admin booking screen and apply the cancellation table.

## D015 — Resend + console email provider
**Decision:** Use Resend in production; `EMAIL_PROVIDER=console` writes emails to the terminal/files in dev.
**Why:** Resend has a small, reliable HTTP API. Console mode unblocks development before the account exists.
**Impact:** Production refuses the console driver.

## D016 — R2 with a local storage fallback
**Decision:** `STORAGE_DRIVER=local|r2`. Local writes to `.uploads/` and serves through a dev route. Production requires R2.
**Why:** R2 is not provisioned yet; tutor onboarding must be testable now.
**Impact:** Local driver never runs on Vercel.

## D017 — Pusher with a polling fallback
**Decision:** Chat persists every message first, then triggers Pusher. If Pusher env is missing, the client polls every 8s.
**Why:** Chat must work before Pusher is provisioned; persistence-first also protects against realtime failures.
**Impact:** Slightly more client code; no message loss.

## D018 — Rank in application code at launch
**Decision:** Fetch up to 200 matching approved tutors, score in TypeScript, then paginate. Move scoring into SQL if the tutor count exceeds that.
**Why:** Simple, testable, and plenty for launch density (one university/subject).
**Impact:** Hard limit documented; revisit before multi-university expansion.

## D019 — No reusable credit system
**Decision:** No `CreditLedger` table at launch. Goodwill is cash (D012).
**Why:** Keeps money and refund states unambiguous.
**Impact:** Revisit only if promotions/referrals are approved.

## D020 — Vercel Cron with external fallback
**Decision:** One `/api/cron/tick` route every 5 minutes, protected by `CRON_SECRET`. If the Vercel plan only allows daily cron, point cron-job.org (or similar) at the same route.
**Why:** Hobby plan cron frequency is insufficient; one idempotent route is easier to operate than several.
**Impact:** Every task must be safe to run repeatedly.

## D021 — Single role per account
**Decision:** A user is STUDENT, TUTOR, or ADMIN. Tutors cannot book sessions as students.
**Why:** Avoids dual dashboards and self-booking edge cases.
**Impact:** Tutors who need tutoring use a separate student account (same phone allowed, email must differ).

## D022 — Tutor cancellation is a full refund + admin strike review
**Decision:** If a tutor cancels a confirmed session, student gets 100% refund; no automatic payout; admin decides on a strike.
**Why:** The blueprint's table only covers tutor no-show. Cancelling is equally disruptive; full refund is the safe default.
**Impact:** Tutor no-show additionally creates an automatic `NO_SHOW` strike.

## D023 — Admin accounts are created by script, never seeded with a password in code
**Decision:** `npm run seed:admin` reads `ADMIN_EMAIL` and creates/promotes that user. Password is set through the normal reset flow or env-provided initial password in dev only.
**Why:** No secrets in code; no public admin signup.
**Impact:** Run once after first deploy.

## D024 — UTC storage, Dhaka rendering
**Decision:** All timestamps are `timestamptz`; all user-facing times use `Asia/Dhaka`.
**Why:** Bangladesh has no DST, but UTC storage avoids ambiguity and eases future expansion.
**Impact:** Slot generation and tests use Luxon with an explicit zone.

## D025 — One review per completed booking, no edits
**Decision:** Only the student can review, only after `COMPLETED`, exactly once. Admin can hide a review; hiding recomputes the tutor aggregate.
**Why:** Prevents review gaming and keeps the rating calculation trustworthy.
**Impact:** No tutor replies at launch.

## D026 — No fake data, ever
**Decision:** Production pages query real counts. Dev seed is opt-in and every seeded account uses `@example.test`.
**Why:** Locked; one discovered fake review damages trust permanently.
**Impact:** Landing page must look honest when counts are zero.

## D027 — Login lockout and session invalidation
**Decision:** After 10 failed password attempts, lock the account for 15 minutes. A successful password reset sets `sessionInvalidBefore`, and `getCurrentUser()` rejects JWTs issued before that moment.
**Why:** Credentials auth needs basic brute-force protection, and a reset must actually remove an attacker's existing session.
**Impact:** Lockout failures show the same generic login error, so the page does not reveal whether an email exists. The JWT itself remains valid at `/api/auth/session`; app pages and mutations reject it.

## D028 — Verification and reset tokens are stored hashed
**Decision:** Email verification tokens are random 32-byte values, stored as SHA-256 hashes. Verification links last 24 hours; reset links last 1 hour. Resend has a 60-second cooldown.
**Why:** A database leak should not hand over working account-takeover links. Short reset lifetimes limit damage.
**Impact:** Raw tokens exist only in the email. Expired/used tokens return a warm “request a fresh link” message.

## D029 — Registration auto-signs in, then gates on verification
**Decision:** After registration, the app signs the user in and sends them to a dashboard verification wall. Unverified users can log in but cannot perform protected write actions.
**Why:** Fewer steps than a separate login round-trip, while still keeping unverified accounts out of bookings, chat, and payouts.
**Impact:** `requireVerifiedUser()` guards future mutations. Verification links require an explicit button click (POST), so email scanners do not verify accounts by accident.

## D030 — Stay on Next.js 14 for now; upgrade before public launch
**Decision:** Keep the locked Next.js 14 stack through the build milestones. Record the known Next 14 security advisories as pre-launch debt and plan a Next 16/React 19 upgrade before launch.
**Why:** Changing major versions mid-build would invalidate the approved stack and add migration risk. The current app avoids the highest-risk features (`next/image` optimizer, rewrites, Server Actions, custom server, CSP nonces), and production is Vercel/Linux, not Windows.
**Impact:** `npm audit` still reports a critical framework advisory. This must be resolved before public traffic, not treated as accepted risk.

## D031 — Session pooler, cached user reads, and batched admin counts
**Decision:** The runtime `DATABASE_URL` uses the **session pooler** on `5432` with `connection_limit=1&connect_timeout=15&pool_timeout=20`. The transaction pooler on `6543` is a fallback for serverless connection limits only. `getCurrentUser()` is wrapped in React `cache()`; the header reads the JWT for display; admin counts use one raw SQL query.
**Why:** The transaction pooler measured about 1.8–2.0s per query from this network, versus about 0.38s on the session pooler. It also broke Prisma prepared statements. The header and page were each doing a user lookup, and the admin page ran six sequential counts, multiplying the delay.
**Impact:** Warm page loads are about 0.45s for the dashboard and 0.83s for admin. The first request after a server restart is slower because it opens the connection and compiles the route. New pages should avoid duplicate auth lookups and keep multi-count queries to one round trip. Re-evaluate the transaction pooler only if a high-concurrency serverless deployment exhausts connection limits.

## D032 — Reuse `User.avatarKey` as the tutor profile photo
**Decision:** The tutor profile photo is stored in the existing `User.avatarKey` field. M2 adds no schema migration for tutor profiles.
**Why:** The schema already had every field M2 needs (`bio`, `hourlyRate`, `demoVideoKey`, `meetLink`, `status`, `rejectionReason`, courses, and `avatarKey`). Adding a second photo column would duplicate state and require a migration for no product benefit.
**Impact:** Both student and tutor avatars use one field. If a tutor later changes role or removes their photo, the same key is updated. A future dedicated profile-photo field would need a migration and backfill.

## D033 — Storage abstraction with local dev disk and hand-signed R2 POST
**Decision:** Tutor media goes through one storage module with two drivers: local disk under `.uploads` in development, and Cloudflare R2 presigned POST in production. The R2 policy is signed with Node crypto and `fetch`, with no AWS SDK dependency. The server re-validates ownership, key shape, content type, size, and magic bytes after upload.
**Why:** Local disk keeps development self-contained; R2 is the production target. A presigned POST lets the browser upload large videos directly without routing 50 MB through the Next.js server. Avoiding the AWS SDK keeps the dependency surface small.
**Impact:** Production refuses `STORAGE_DRIVER=local`; R2 requires all `R2_*` variables, including `R2_PUBLIC_BASE_URL`. Media keys must keep the `tutor-media/<userId>/<photo|video>/<uuid>.<ext>` shape. The R2 driver still needs a live credential smoke test.

## D034 — One readiness rule set and guarded tutor status transitions
**Decision:** `getTutorApprovalBlockers()` in `src/lib/tutor-rules.ts` is the only readiness check. Submit, the owner page, and admin approval all call it. Status changes use guarded `updateMany` transitions, and only `DRAFT` or `REJECTED` profiles can be edited or submitted.
**Why:** Duplicated checks drift and let an incomplete profile go live. Guarded updates prevent two reviewers, or a reviewer and a tutor, from racing each other. Pausing edits during review keeps the reviewed content stable.
**Impact:** Approval re-checks readiness at decision time. Reject requires a written reason. Admin decisions require `PENDING_REVIEW`. New tutor states or fields must update the shared rule set, not add a page-level check.

## D035 — Public search is a narrow, read-only projection over approved tutors
**Decision:** `/search` and `/tutors/[slug]` only ever read tutors whose profile status is `APPROVED`, whose user is not banned or suspended, and whose profile passes the M2 readiness rules (photo, bio, demo video, Meet link, rate ৳150–৳350, at least one course). Filtering supports free text (`q` over tutor name, course name, and university code), an exact university match, an optional female-only toggle, and optional integer min/max taka. Results are scored in TypeScript with the weights in `src/config/quality.ts` and ordered by score, then review count, then newest profile — never cheapest-first. Pages show 20 tutors; at most 200 eligible matches are loaded per request (D018). Public selects omit `User.email` and `TutorProfile.meetLink`, and the profile page returns `notFound()` for anything that is not approved and complete. The booking button is visible but disabled with "Booking opens soon" until M4 ships availability.
**Why:** Search is the first surface strangers see, so it must not leak contact details or real-time meeting links, and it must not invent reviews or activity. A single shared eligibility definition keeps the list and the detail page from disagreeing, and score-based ordering avoids pushing the cheapest (often least experienced) tutor to the top.
**Impact:** `src/server/services/search-service.ts` owns the eligibility `where` clause and public field projection; `src/lib/search.ts` owns parsing, matching, scoring, and pagination, and is the tested definition of each rule. Only the female-only filter exists at launch — no general gender filter. Public pages must never use `TutorProfileSummary` or any select that includes private fields. `/search` and `/tutors/[slug]` are dynamic and must stay out of `robots.ts` disallow list while `/api` and signed-in areas stay blocked. Moving past 200 eligible tutors means moving scoring into SQL, not raising the cap silently.

## D036 — Dispute resolution is a one-way, split-guarded money decision
**Decision:** Only an `OPEN` dispute on a `DISPUTED` booking with a `HELD` payment and no existing payout or refund can be resolved. The admin picks one of four outcomes: `RELEASE_FULL`, `RELEASE_PARTIAL`, `REFUND_FULL`, or `REFUND_PARTIAL`. The service validates integer taka, `refundAmount + payoutAmount <= amountDue`, and `payoutAmount <= tutorPayout`. Releases end `COMPLETED`; refunds end `CANCELLED` with `CancellationReason.DISPUTE_REFUND`. Any refund or payout is created as `PENDING` for the normal money queues. Resolution writes one `DISPUTE_RESOLVED` audit row and increments exactly one of `sessionsCompleted`/`sessionsCancelled`. A second resolution is rejected.

**Why:** A dispute is a human money decision, not a sequence of ad-hoc edits. Making the split explicit and validated prevents overdrawing held money, and queueing the result preserves the existing refund/payout audit and manual bKash step.

**Impact:** Reopening a resolved dispute and editing its refund/payout from the case page are intentionally unsupported. Refunds and payouts are still marked paid only in their normal queues. M9 adds no email type for resolution; the queue is the operational handoff. See `src/lib/disputes.ts` and `src/server/services/dispute-service.ts`.

## D037 — Flag/report adjudication can apply strikes and account actions, but flags stay advisory
**Decision:** Resolving or dismissing a keyword flag requires a written note and may optionally add a strike. A flag on its own never punishes the sender. Resolving a safety report requires a note, may add a strike, and may also suspend (1–365 days) or ban the reported account. The report decision, strike, and account action run in one transaction with `FLAG_RESOLVED`, `REPORT_RESOLVED`, `STRIKE_ISSUED`, and `USER_SUSPENDED`/`USER_BANNED` audit rows. Admin-target and self-moderation guards still apply.

**Why:** Keyword flags have false positives, including legitimate bKash refund conversations. The account action belongs with the human report decision so a suspension cannot be half-applied, and the audit trail remains complete.

**Impact:** Every decision needs a human note. A report against an admin is blocked by the same guard as other admin moderation. No automatic strike, suspension, or ban is triggered by a flag or a low rating.

## D038 — Admin visibility is read-only and evidence-based
**Decision:** `/admin/audit` is a read-only, filterable viewer over append-only `AuditLog` rows (actor/text, action, entity type, entity ID, 50 per page). Authenticated non-admins receive HTTP 403 on `/admin` pages; unauthenticated visitors still redirect to `/login`, and every admin API calls `requireAdmin()`. Meet-link clicks are participant-only evidence with the first click recorded in `studentJoinedAt`/`tutorJoinedAt`; a click is never proof of attendance, completion, or a no-show.

**Why:** Admins need to reconstruct a decision without being able to rewrite history. A 403 is the honest answer for a logged-in account that lacks the role, and join evidence must help a human without pretending to be a reliable attendance record.

**Impact:** Do not add edit/delete routes for audit, dispute, refund, payout, payment, message, report, or flag rows. Use status fields for lifecycle changes. Do not treat a join click as attendance in no-show logic. The shared `.input` style is the expected admin form control.


## D039 — The landing page shows only provable numbers and real approved tutors
**Decision:** The landing page reads real counts from the database: approved-and-eligible tutors (the same `eligibleTutorWhere()` rule as search), the sum of completed-session counters on those profiles, visible reviews, and the average of visible ratings. A zero value is omitted rather than printed as a hollow badge. Featured tutors reuse the public search projection and ranking, so pending, suspended, or incomplete profiles and private fields can never appear. If the database is unreachable, the page renders an honest empty state instead of failing or inventing data.

**Why:** D026 forbids fake numbers, and the first page a stranger sees is the worst place to guess. Reusing the search eligibility rule also keeps the landing page, search, and sitemap from disagreeing about who is live.

**Impact:** Do not add numeric social proof (student counts, "trusted by", ratings) without a real query behind it. New visibility rules belong in `eligibleTutorWhere()`, not in the landing page. Featured tutors are capped at three and are not a separate ranking system.

## D040 — Policy pages are one versioned registry over the money config
**Decision:** The four launch policies (Academic Integrity, Terms, Refund, Privacy) live in one registry (`src/config/policies.ts`) and one content module (`src/config/policy-content.ts`). The refund table reads `STUDENT_CANCELLATION_LADDER` and `TUTOR_NO_SHOW_GOODWILL_BDT` from `src/config/payments.ts` instead of restating percentages. Every page shows one `POLICY_LAST_UPDATED` date. The same registry drives the footer, signup consent line, booking payment section, chat report dialog, policy index, and sitemap.

**Why:** Money copy drifts from money code faster than any other text. A policy that quotes a 90% refund while the engine applies 70% is a trust and fairness bug. One registry also guarantees the pages the product promises are the pages that exist.

**Impact:** Changing a refund percentage or the goodwill amount updates the policy table automatically; changing prose still needs a content edit and a new date. Only the four registry slugs render; unknown slugs return 404 via `getPolicy()` + `notFound()`. The pages render per request (no `generateStaticParams`) because the shared header reads the session for display. Policy copy is plain language, not legal advice, and needs a legal review before broad launch.

## D041 — Security headers use a nonce-free CSP, and launch readiness is a script
**Decision:** `config/security-headers.js` is the single source for headers used by `next.config.js` and the unit tests. The CSP blocks external scripts, framing, objects, and non-self form posts, allows Pusher over HTTPS/WSS, allows the R2 upload host in `connect-src`, and allows cross-origin images/media only from the configured `R2_PUBLIC_BASE_URL` origin. `'unsafe-inline'` stays because the App Router bootstrap needs it; `'unsafe-eval'` is development-only. HSTS is production-only. Production readiness is checked by `npm run check:launch`, which reports PASS/WARN/FAIL without printing secrets and exits non-zero on a failure.

**Why:** A nonce-based CSP needs middleware plumbing and is easy to break during a launch; a strict-but-static policy still removes the largest classes of injection and framing risk. Infrastructure cannot be provisioned from the repository, so the honest deliverable is an explicit, repeatable check rather than a claim that Resend, R2, Pusher, and Vercel are configured.

**Impact:** Adding a third-party script, image host, or websocket host requires updating the header module and its tests in the same change. Do not weaken `frame-ancestors`, `object-src`, or the R2-only media origin. `check:launch` is configuration evidence, not proof that a provider works; the manual smoke in `docs/LAUNCH.md` still has to run.

## D042 — Mobile navigation is a display-only bottom bar with a 44px control baseline
**Decision:** A mobile-only bottom bar (`md:hidden`) provides four primary destinations based on the session role. It reads the JWT for display only, exactly like the header; every protected page and mutation still performs its own database check. The header hides secondary role links below `md`. Shared inputs are at least 44px tall with 16px text, and small links use a 44px minimum target.

**Why:** The header could not hold dashboard, admin, profile, availability, and log out on a 390px screen without crowding or overflow. A bottom bar is the expected mobile pattern and keeps the most-used destinations in thumb reach. The 16px input baseline also prevents iOS zoom-on-focus.

**Impact:** New primary destinations should be added to the role mapping in `src/components/layout/MobileNav.tsx`, not squeezed into the header. The root layout reserves bottom padding for the bar; remove that padding only if the bar is removed. Do not use the JWT bar as an authorization check.

## D043 — Next.js 16 and React 19 migrate as a framework-only change

**Decision:** The app runs `next@16.4.3`, `react@19.3.1`, and `react-dom@19.3.1`, with `eslint-config-next@16.4.3`, ESLint 9, and the flat `eslint.config.mjs` replacing `.eslintrc.json` and `next lint`. Every page and route handler (21 pages, 27 route handlers) treats `params` and `searchParams` as Promises and awaits them. `src/middleware.ts` is now `src/proxy.ts` with an exported `proxy` callback, and the `withAuth` default export is unchanged. `next-auth@4.24.15` and `zod@3.24.1` stay, because both support Next 16 and upgrading either is a separate migration. Vitest stays at 2.1.9 because Vitest 5 requires Node `^22.12` and the project supports Node 20. PostCSS moves to 8.5.31 for its advisory fix.

**Why:** The Next 14 critical advisory has no 14.x fix, and D030 made the framework upgrade a launch blocker. The async request APIs and the middleware-to-proxy rename are compile-time contracts in Next 16, so they cannot be deferred. Keeping NextAuth and Zod out of this change keeps the upgrade reviewable and verifiable; mixing three major migrations would make a failure hard to attribute.

**Impact:** New pages and route handlers must type `params` and `searchParams` as Promises and await them before use. Do not recreate `src/middleware.ts`; the Next 16 file convention is `src/proxy.ts`. Lint runs as `eslint .`, so new ignores and rule overrides go in `eslint.config.mjs`, and `global-error.tsx` keeps a documented link-rule exception because it must render outside the app router. Remaining `npm audit` debt is explicit launch debt, not an accepted permanent state: the Vitest/tinypool criticals and the Vite high are development-only and need Vitest 5 plus a Node 22 baseline. Revisit that tooling migration when the Node baseline moves to 22 and before broad public traffic.

**Update (D044):** the Zod 3 memory-exhaustion high recorded here was cleared by the Zod 4 migration, so only the development-only Vitest/Vite items remain.

**Update (D046):** the tooling migration is done. The Node baseline is now `>=22.12.0`, Vitest is `5.0.5`, and `npm audit` reports 0 vulnerabilities. Nothing in this decision about the framework, NextAuth, or lint changes.

## D044 — Validation moves to Zod 4 with the same user-facing messages

**Decision:** The app runs `zod@4.6.7` exactly (no caret), so the runtime memory-exhaustion advisory that was fixed only in 4.6.6+ cannot be reintroduced by a routine install. Every schema keeps its existing warm copy, but passes it through v4 params: `error` replaces `errorMap`, `invalid_type_error`, and `required_error`, and custom issues use `code: "custom"` instead of the removed `z.ZodIssueCode.custom`. Email fields keep trim and lowercase and then run through `.pipe(z.email("..."))`, because v4 split string formats into top-level APIs. `optionalNote` in the payment schema applies `.transform(...)` before `.optional()`, so an omitted note stays optional in the inferred input type. `src/lib/api.ts` still maps `ZodError.issues` to API field errors; the issue shape did not change for our use.

**Why:** The Zod 3 advisory was runtime code, not a dev tool, so it belonged on the launch path even though the practical risk was low. Zod 4 is a major version, but the whole change is confined to `src/lib/validation`, and the existing unit tests already assert the exact validation messages. Doing it now, before M11 adds provider payload schemas, avoids mixing it with new product behavior.

**Impact:** New schemas use v4 params only; do not reintroduce `errorMap`, `invalid_type_error`, `required_error`, or `z.ZodIssueCode`. Chain trim/lowercase before `z.email()`, and keep transforms before `.optional()` when an omitted value must stay optional. The remaining `npm audit` items are development-only Vitest/Vite advisories deferred to the Vitest 5 + Node 22 migration in D043.

## D045 — Launch hardening stays configuration and docs, not new product scope

**Decision:** The launch hardening pass makes four bounded changes. (1) The in-memory rate limiter caps its bucket map at 2,000 keys, pruning expired entries first and evicting the oldest active entries only under an extreme key spray, so a long-lived instance cannot grow memory without bound. (2) Pusher private-channel auth gets a 60/minute per-user limit alongside its participant check. (3) The security headers add `Cross-Origin-Resource-Policy: same-origin`, `Origin-Agent-Cluster: ?1`, `X-Permitted-Cross-Domain-Policies: none`, and replace the deprecated `interest-cohort` permission with `browsing-topics=()`. (4) `check:launch` fails when `NEXTAUTH_SECRET` equals `CRON_SECRET` and warns when `DATABASE_URL` lacks an explicit `sslmode=require` (or stricter). A brand icon removes the console 404 for `/favicon.ico`. Backups, restore drills, secret rotation, and incident severity live in `docs/BACKUP_AND_RECOVERY.md` and are linked from launch, runbook, and README.

**Why:** These are the gaps a pre-launch review can close without inventing credentials, changing product behavior, or pretending an external provider is configured. The limiter remains best-effort by design; the database lockout, resend cooldown, and message-count checks are still the security boundary. Admin mutations stay protected by `requireAdmin()` and an audit row rather than a per-instance limit, because a trusted admin cannot meaningfully be throttled by a map that resets on every serverless instance.

**Impact:** Do not raise the bucket cap without measuring memory, and do not remove the database-backed checks in favour of the limiter. New response headers must be added to `config/security-headers.js` and its unit tests in the same change. A future admin rate limit should be database-backed if it needs to survive instance restarts. The restore procedure is a drill, not a claim: the launch checklist still requires one successful restore into a scratch database before go-live.

## D046 — Node 22 baseline and Vitest 5 close the tooling advisory debt

**Decision:** The project now requires Node `>=22.12.0` (`engines` and CI both target Node 22) and runs `vitest@5.0.5` with `vite@8.3.5`. `@types/node` moves to `22.20.5`. Vitest 5 clears the last item in D043's tooling debt: `npm audit` now reports 0 vulnerabilities, so no runtime or development advisory remains. `vite` is a dev dependency because Vitest 5 makes it a required peer dependency, and pinning it keeps the resolved version from drifting.

**Why:** Vitest 2.1.9 carried critical advisories in `vitest`/`tinypool` and a high in `vite`. They were development-only, but the pre-launch bar in D043 was "no known advisories at all". Vitest 5 requires Node 22.12+ and Vite 6.4+, so the version bump and the runtime baseline are one migration. The app already runs on Node 24 locally and on Vercel's Node 22 runtime, so this raises the documented floor rather than changing production behaviour.

**Impact:** Do not lower `engines.node` or the CI `node-version` below 22.12 without checking Vitest's requirement; `npm ci` on Node 20 will fail. Keep `vite` and `vitest` aligned when either is bumped, and do not remove `vite` from `devDependencies`. Vitest 5 enables `clearMocks` by default and fails on unawaited async assertions; the suite relies on neither old behaviour. `testTimeout` (60s) and `hookTimeout` (120s) stay as they are because the remote Supabase pooler latency is unchanged, and the integration suite still runs with `--no-file-parallelism`.

## D047 — Repeat chat-flag senders are highlighted, never auto-punished

**Decision:** The admin flag queue marks a sender with 3 or more flagged messages in the last 30 days (`REPEAT_FLAG_THRESHOLD`, `REPEAT_FLAG_WINDOW_DAYS` in `src/lib/flags.ts`) with a "Repeat" badge and a summary line. One message that trips several keywords counts once. Every flag status counts, so a dismissed flag still shows the pattern. The sender name links to `/admin/users/[id]`.

**Why:** Ported from the retired `ItaKitaa_MVP` repo, which escalated 3+ flags to a fraud flag (blueprint §4.3). Here every flag already reaches the admin queue, so the useful part is spotting the pattern, not creating another row. Flags stay advisory: no strike, suspension, or new flag is created automatically.

**Impact:** No schema change. Change the threshold or window only with the unit tests in `tests/unit/flags.test.ts`. If an automatic action is ever wanted, it needs its own decision and must go through `moderation-service` with an audit row.

## D048 — Optional SMS login codes for students (signup and every login)

**Decision:** When `PHONE_VERIFICATION=signup_and_login`, a student logs in with email, password and a 6-digit code texted to their registered phone. The first code after signup also confirms the phone (`User.phoneVerifiedAt`). Tutors and admins log in as before. The default is `off`. Flow: `/api/auth/login-code` checks the password with the same lockout as NextAuth (`checkPasswordLogin` in `src/lib/auth.ts`) and sends the code; NextAuth `authorize` then requires and checks `code`, and marks the JWT `phoneCodeVerified`. `getCurrentUser` rejects a student session without that mark while the mode is on, so sessions issued before switching it on end and the student logs in again. Codes are hashed with the user id, expire after 10 minutes, allow 5 wrong tries, and are capped at 10 per day. Only the newest code works. A 60-second resend cooldown applies only while the newest code is unused. SMS goes through `src/lib/sms/provider.ts`, where only the dev `console` provider exists, and it refuses to run in production. `check:launch` fails if the mode is on without a real provider.

**Why:** Ported from the retired `ItaKitaa_MVP` repo (blueprint §11.1 lists phone OTP as P0 for fraud prevention). Farhan chose signup and every login for students on 2026-12-10. Checking at first booking is deferred.

**Impact:** Every student login costs one SMS. Phone numbers cannot be edited after signup today; if editing is added, it must clear `phoneVerifiedAt` and send a code to the new number. BulkSMSBD (`SMS_PROVIDER=bulksmsbd`, `BULKSMSBD_API_KEY`, `BULKSMSBD_SENDER_ID`) is the first real provider, on a non-masking sender ID so no operator approval is needed. Another provider is a new branch in `sendSms`. Keep `PHONE_VERIFICATION=off` in production until the BulkSMSBD account is verified and topped up.

## D049 — Group classes are cohorts of ordinary seat bookings

**Decision:** A group class is a `Cohort` row (time, length, base seat price, price step, capacity, minimum seats, commission snapshot). Each seat a student takes is a normal `Booking` with `cohortId` set, so payment, hold expiry, refunds, chat, completion, payouts, reviews, and disputes are unchanged and stay per student. A 1-on-1 session is still a booking with no cohort. Every booking now snapshots `commissionPercent` when it is created: `COMMISSION_PERCENT` (15) for 1-on-1, the cohort's own rate (`COHORT_COMMISSION_PERCENT`, 25) for a seat. `confirmPayment` splits money with the booking's snapshot, not a global constant.

Owner rules (Farhan, 2026-12-10): 3 students is the base; the default maximum is 10 and an admin can change it at `/admin/settings` (`PlatformSetting` key `cohort.maxSeats`, range 3–30, audited). The first 3 seats cost the tutor's base price; each later seat costs 3% of the base more (rounded up to ৳5, at least ৳5), so ৳300 becomes ৳310, ৳320 … ৳370 for seat 10. The price is frozen on the booking when the seat is taken. A class runs if 3 seats are paid 24 hours before the start.

Capacity is enforced in `joinCohort` by locking the cohort row (`SELECT … FOR UPDATE`) and counting live seats inside the same transaction; lapsed holds free their seat immediately. The 1-on-1 partial unique index `Booking_active_tutor_start_key` now applies only where `cohortId IS NULL`, and `Booking_active_cohort_student_key` allows one active seat per student per class. An open cohort blocks the tutor's 1-on-1 slots, and a tutor can't schedule a class over a booked 1-on-1 or another class. Classes are published 48 hours to 30 days ahead; longer than 60 minutes needs the tutor to confirm their Google account allows it (free Meet ends group calls at 60 minutes).

No-shows, for 1-on-1 and group alike: a student who doesn't join while the tutor does gets no refund, and the tutor is paid exactly as for a completed session at the booking's rate (`markNoShow` STUDENT; no longer 50%, and no longer counted against the tutor). A tutor who doesn't join gets a NO_SHOW strike, and the student chooses a 100% refund plus goodwill (existing action) or a new time (`rescheduleBooking`, or `rescheduleCohort` for a whole class). A student who can't make the new time is refunded in full with the "tutor can't join" cancel. A tutor more than 15 minutes late counts as not joining unless the students go ahead. An under-filled class is cancelled by an admin at `/admin/cohorts` with 100% refunds that don't count against the tutor. Reminder and completion-prompt emails are keyed by the session time so a moved session gets fresh ones.

**Why:** The owner wants one platform for 1-on-1 and small exam-rescue classes. Reusing the booking as the seat means no second money engine and no new dispute or refund rules. Early seats costing less rewards the students who make a class viable.

**Impact:** Numbers live in `src/config/cohorts.ts` and `src/config/payments.ts`; changing them affects only new classes and bookings. Tutors confirm completion per seat and get one reminder per seat for now. Future admin settings (commission rates, price step, fill deadline) should reuse `PlatformSetting` and `settings-service.ts`.

## D050 — New UI: "a senior's notes" design system, built in six phases

**Decision:** Rebuild the interface (not the backend) around the look of a senior's annotated notes: paper white, ballpoint blue #2337C6, one highlighter mark per screen (#DDF54A), margin red #D93A30 for warnings only, tilted verification stamps. Anek Latin/Anek Bangla for display and Hind Siliguri for text, loaded with `next/font`. English is the default with an EN · বাংলা switch (Phase 4, `next-intl` with a cookie). Tailwind moves from v3 to v4 so tokens live in CSS (`src/styles/tokens.css`); the rules are in `DESIGN.md`. Six phases, one PR each: 0 setup and tokens, 1 component kit, 2 public pages, 3 booking/pay/auth/dashboard, 4 Bangla/parents/tutors pages/dark mode, 5 tutor dashboard and admin re-skin.

**Why:** Farhan approved the plan on 2026-12-10 (https://claude.ai/artifact/Xkpe59bXadREqkbvcZ8vT6). The old cream/teal skin read as generic; the notes idea comes straight from what the product sells and gives proof-first trust (verified grade stamps, refund promise beside the money).

**Impact:** Phase 0 maps the old colour names (`cream`, `line`, `brand`, `accent`, `danger`) onto the new palette so every page is re-skinned at once without touching markup; later phases remove the aliases page by page. `autoprefixer` and `tailwind.config.ts` are gone (Tailwind v4 uses `@tailwindcss/postcss` and CSS `@theme`). Email templates and the global error page use the new hex values inline.

## D051 — Motion, navigation and showcase carousels without a JS animation library

**Decision:** The site gets a real sticky header (main links with active state, a slide-in menu on phones, glass background once scrolled), a richer footer, and a livelier home page: a hero collage built from real records (top tutor, next open class), a ticker of real courses, an "exam is coming" group-class banner, and swipeable rows for courses, tutors and real reviews. Motion is pure CSS: scroll-driven reveals (`animation-timeline: view()`), layered parallax on decorative pieces only (`animation-timeline: scroll()`), a hover lift, and a paused-on-hover marquee. Carousels are native scroll-snap rows with arrow buttons, no autoplay. No smooth-scroll or animation library.

**Why:** Farhan felt the new UI was too blank (2026-12-10) and asked for a navbar, parallax and smooth motion, banners and carousels. Our users are mostly on low-end Android phones: CSS scroll timelines run off the main thread and cost no JavaScript, while smooth-scroll libraries hijack native scrolling and drop frames. Where scroll timelines are unsupported, content simply appears without animation.

**Impact:** All motion is off under `prefers-reduced-motion`. Sections that need data hide themselves when it is missing (no classes → no banner; fewer than 3 reviews → no review row). New kit parts: `Carousel`, `Marquee`, `Button size="sm"`; new utilities `reveal`, `parallax`, `lift`, `floaty`, `tilt`, `no-scrollbar`. UI merges wait for Farhan to see a preview first.


## D052 — Professional copy, English by default, sample content on the preview only

**Decision (2026-12-10, Farhan):**
- All site copy is professional, clear and warm, not casual or slangy. This replaces the "senior texting a junior" voice from earlier the same day.
- English is the default on every page, including For parents (previously Bangla first). Bangla returns later as a language setting. The earlier Bangla parents copy is in git history (PR 12) for that work.
- The preview can show labelled sample tutors, classes, reviews and stats from code (`src/server/demo/sample-content.ts`) when `SAMPLE_CONTENT=on`. It is never shown when `VERCEL_ENV=production`, and nothing is written to the database. Booking and joining are disabled for sample IDs, and a banner on every page says the content is sample data.
- The header shows an account avatar (initials) that opens a menu with the dashboard, profile links and log out. Signed-out phones get a profile icon that links to log in.
- Course banners and dark class cards get a subtle shimmer and glow (`.shimmer`, `.glow-orb`), off under reduced motion.
- Tutor stamps say "Verified tutor" (every public tutor passed uni-email and team review). Tutor cards show the full name, university line and a 3-line bio, with the rating above the price. The study line reads "Computer Science and Engineering" then "BUET (Year 4)" (`src/lib/academics.ts`). A margin-red rule sits under the header.
- Navigation: Tutors, Courses (new `/courses`, every taught course), Group classes, Teach on itakitaa, For parents, plus Dashboard first for signed-in users. The student dashboard is deliberately plain (Farhan found the ink hero and colour tiles too flashy): a page header with two actions, a three-number summary, Upcoming and Past sessions as list panels, and Account and Help panels (and first in the phone menu for everyone), and About, Support and FAQ (new `/about`, `/support`, `/faq`; shown on wide desktops and in the phone menu). FAQ content lives in `src/config/faqs.ts`, shared with the home page.
- On phones the bottom navigation ends with a Menu button that opens the drawer, which has a Settings section (Language: English, Bangla coming soon). The header hamburger now shows only on tablets.

**Why:** The preview and production share one Supabase database, so sample rows can't be seeded safely; serving them from code keeps production untouched while Farhan sees a populated site.

**Update 2026-12-11 (Farhan):** keep the samples on the live site as well, so he can show the project to others. The production guard was removed; the flag alone decides, and `SAMPLE_CONTENT=on` is set for Production in Vercel. **Turn it off before real launch**: while on, public pages show only the samples, not real tutors.

**Impact:** `SAMPLE_CONTENT=on` was first set in Vercel for the preview of branch `claude/project-thread-22g6nd` only. Remove it (or leave it off) for any real-data preview. Sample content does not satisfy the "no fake user-visible data" rule on production: it is a design aid only.
## D053 — "Continue with Google" next to email and password

**Decision:** NextAuth's Google provider is added beside Credentials, still with JWT sessions and no adapter. It only turns on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are both set; otherwise the button is hidden. Accounts link by email: on return from Google, `resolveGoogleSignIn` finds the user by `User.googleId` first, then by email, and stores the Google `sub` in `googleId` (new nullable unique column). Google must report the email as verified. An account already linked to a different Google id, or a banned or suspended account, is refused with a plain message on `/login`. If the matched account never verified its email, linking takes it over for the Google owner: email marked verified, password replaced with a random one, and older sessions ended (`sessionInvalidBefore`). Someone with no account lands on `/register/google` to choose student or tutor and give a phone number (tutors still need a university Google account, gender, department and year); the account is created verified with an unusable password, and the session is upgraded with a NextAuth session update. With `PHONE_VERIFICATION=signup_and_login`, a student who signs in with Google still enters the SMS code at `/login/phone` before `getCurrentUser` accepts the session. `/login/continue` routes people to whichever step they need.

**Why:** Farhan asked for Google sign-in on 2026-12-10. Most students already have a Google account, so it removes the password step without weakening the SMS check or the tutor university-email rule.

**Impact:** One additive migration (`20261210020000_google_sign_in`). Google-only users can set a password later with "Forgot password". The Google Cloud OAuth client must list `<NEXTAUTH_URL>/api/auth/callback/google` for every host that runs sign-in; preview branches need their own `NEXTAUTH_URL` in Vercel.


## D054 — Hand-drawn illustrations, traced to SVG

**Decision (2026-12-11, Farhan):** Use Farhan's hand-drawn illustration set in a few places, at most one per section: the home hero (two students studying), the group classes header, the verified-tutor badge (For tutors, For parents), the payment padlock (home refund section), an empty notebook for empty states (dashboard, search), coffee and calendar (home closing section, no-classes state) and the doodles on the 404 page. The bolder alternate set was chosen over the lighter "faceless" set because it stays readable at small sizes.

**How:** Each PNG was split into its blue and highlighter pixels and traced with vtracer into a two-colour SVG that uses the exact brand hex values (#2337C6, #DDF54A). Files live in `public/illustrations/` (15 to 70 KB each, smaller gzipped) and render through the kit `Illustration` component (decorative by default, lazy-loaded). `EmptyState` takes an optional `illustration`.

## D055 — Wordmark logo

**Decision (2026-12-11, Farhan):** Use Farhan's "itakitaa" wordmark (rounded lowercase, the last two a's joined like an infinity loop) as the logo. It was traced to a single vector path (`public/logo.svg`, `Wordmark` in `src/components/ui/Logo.tsx`) that fills with `currentColor`: ballpoint blue in the header, white in the ink footer. An oversized ballpoint wordmark, cropped at the bottom edge, closes the footer (decorative, aria-hidden). The favicon stays the blue square with the white "i" for now.

## D056 — Blueprint bands instead of gradients

**Decision (2026-12-11, Farhan):** The glowing gradient orbs on dark sections read as generic AI design. Dark bands (home group classes, tutor sign-up) are now a flat blueprint: deep blueprint blue (`--color-blueprint` #12307F) with a drafting grid (`.blueprint-grid`: fine lines every 24px, bolder ones every 96px). A matte black grid was tried first and Farhan preferred the blueprint. The footer and the dark course card are matte black (`--color-matte` #0C0C0D). The glass cards and the shimmer sweep stay; the coloured glows and blurred light spots are gone.

## D057 — Claude Code skills checked into the repo

**Decision (2026-12-11, Farhan):** Farhan asked for a set of public skill repos to be used here and across his chats. After a safety and overlap review, these are vendored into `.claude/skills` (each folder keeps its upstream text): Impeccable (design work, Apache 2.0), Ponytail (smallest complete change, MIT), i-have-adhd (action-first replies, manual `/i-have-adhd`, MIT), Unslop from pstack (cuts AI tells from prose, MIT), Caveman core skill (terse replies on request, Apache 2.0), and Grilling, grill-me and Handoff from Matt Pocock's skills (MIT). Impeccable's automatic hooks (SessionStart, PostToolUse, Stop) are left out on purpose and its anonymous usage data is switched off in `.impeccable/config.json`. Superpowers is not vendored because it is already installed as a plugin on Farhan's account. Skipped: taste-skill (fights the D050 brand direction), the full pstack and Caveman stacks (hooks that take over every session and overlap Superpowers), awesome-design-md (other brands' design systems, not skills), Composio's list (mostly copies of built-in Anthropic skills or tied to a Composio account), and vercel-labs/skills (its only skill installs unreviewed skills on the fly). `.claude/**` is excluded from ESLint.

## D058 — All skills from Farhan's list, not a shortlist

**Decision (2026-12-11, Farhan):** Farhan wants every skill from the repos he listed, leaving one out only when it clashes with something already installed. `.claude/skills` now holds 168 skills: all of Matt Pocock's (40), pstack (69), Caveman (27), Ponytail (6), the 26 top-level skills in ComposioHQ/awesome-claude-skills, Impeccable, taste-skill, a `design-md` skill that bundles VoltAgent's 134 brand DESIGN.md files, find-skills and i-have-adhd. Left out for clashes: Composio's `skill-creator` and `document-skills` (docx, pdf, pptx, xlsx), which duplicate built-in skills of the same names, and `template-skill`, an empty placeholder. Name clashes inside the set are renamed (`pstack-tdd`, `pstack-teach`, `matt-code-review`). No hooks are installed; pstack's and Caveman's session-start hooks and Ponytail's statusline stay off until Farhan decides. Composio's 832 app-automation skills (they need the third-party Rube MCP) and the roughly 40 outside repos the Composio list links to are not included yet, pending Farhan's choice. `.claude` is excluded from TypeScript and from Tailwind's source scan (`@source not`), because the skills ship `.ts` and HTML files. The same sets are packaged as hook-free plugin zips in project files `skills/plugins/` for Farhan's account.

## D059 — Admin panel, step 1: shell, search and settings centre

**Decision (2026-12-11, Farhan):** Build a full admin panel in six steps, following the approved plan (https://claude.ai/artifact/4fQ3YQg5feCLuybsW1tARu). Farhan accepted every recommendation: commission changes apply to new bookings only; weekly payout batches (step 5); admin two-step sign-in with an authenticator app (step 6); four team roles, Owner, Operations, Finance, and Support and safety (enforced per person in step 6).

**Step 1 (this change):**

- **Shell.** `src/app/(app)/admin/layout.tsx` adds a sidebar on wide screens (grouped sections with work-waiting badges) and, on phones, a search box plus a Sections button that opens the same list in a bottom sheet. The site's own bottom bar stays. Sections and badges are in `src/config/admin-nav.ts`.
- **Search.** `/admin/search` finds people by name, email or phone (Bangladeshi formats normalised), bookings and classes by code, and payments by bKash TrxID or sender number. Press `/` to focus the sidebar box.
- **Settings centre.** `/admin/settings` lists every setting in `src/config/settings.ts`: 1-on-1 commission (15%), group class commission (25%), maximum seats per class (10), sample content, and SMS login codes. Each change needs a reason, sensitive ones ask for a second confirmation, and the history (from `AuditLog` metadata `{ previous, next, reason }`) has one-click revert. No schema change: values live in the existing `PlatformSetting` table.
- **Environment becomes the default.** `SAMPLE_CONTENT` and `PHONE_VERIFICATION` still set the starting value; a stored setting overrides them, so the switches no longer need a redeploy. Turning SMS codes on is refused in production while `SMS_PROVIDER` is the console provider, because students could not log in.
- **Live commission everywhere.** New bookings and new classes snapshot the live rate (`readPlatformSettings` in `booking-service` and `cohort-service`; existing rows never change). The FAQ, Terms, home, About, For tutors and the earnings calculator quote the live rate (`studentFaqs(rates)`, `tutorFaqs(rates)`, `policyContent(rates)`).
- **Caching.** Pages read settings through `getPlatformSettings()` in `src/server/settings-cache.ts` (`unstable_cache`, tag `platform-settings`, 5-minute safety revalidate). A save calls `revalidateTag("platform-settings", { expire: 0 })`, so a change is live on the next request. Writes, money paths and login read the database directly.
- **Policy rules stay in code.** The cancellation ladder, no-show terms, ৳20 goodwill, 12-hour payment review and group class base seats, price step and 24-hour deadline are quoted word for word in the published policies. The settings centre shows them read-only; they change with the policy text in a code update.
- **Roles foundation.** `src/lib/admin-roles.ts` holds the role-to-permission map; `requireAdminPermission()` in `src/lib/admin-permissions.ts` guards the settings route, and nav items a role can't use are hidden. Until roles are stored per person (step 6) every admin is an Owner, so nothing changes for the current team.
- **Overview.** `/admin` shows health alerts (payments past the 12-hour review, classes below 3 seats within 24 hours, sample content on in production, SMS codes off), queues sorted by urgency with the oldest payment's age, and the last eight admin actions. The queue counts moved to `admin-overview-service.ts`; `make_interval` parameters are cast to `int`, which plain Postgres needs.
- **Launch check.** The existing `evaluateLaunchReadiness` checks show at the bottom of the settings page, without secret values.

**Next steps:** 2 operations (bookings and classes lists, payment timer, duplicate TrxID warning, bKash statement matching), 3 refunds and no-show decisions, 4 people and safety, 5 payouts, finance and analytics, 6 per-person roles, invites and two-step sign-in.

## D060 — Admin Design section

**Decision (2026-12-11, Farhan):** Farhan asked for a Design section in the admin panel to customise the site's look without a code change. It follows the pattern of Shopify's theme editor and Webflow's site settings: edit a draft beside a live preview, publish when ready, and keep a history.

- **Where.** `/admin/design` (permission `design.manage`, Owner for now), in the last sidebar group next to Settings.
- **What can change.** Brand colour (default ballpoint blue #2337C6), highlighter colour, dark band colour, corner style (sharp, soft, round), an announcement bar above the header (text up to 140 characters, an optional link, three tones), the home headline, highlighted words and subheading, and on/off switches for each home section below the hero. Each colour has curated presets plus a free hex input. All keys are in `DESIGN_KEYS` in `src/config/settings.ts`, in the same `PlatformSetting` table as D059. No schema change.
- **Guard rails.** The brand and band colours must keep 4.5:1 contrast with white text, and the highlighter 4.5:1 with dark ink (WCAG AA); the editor shows the ratio live and blocks publishing. Links must be a site path (`/classes`) or `https://`. The announcement can't be switched on without text. Text is trimmed and length-capped.
- **Draft, preview, publish.** Edits stay in the browser until Publish. The preview (`DesignPreview.tsx`) applies the same CSS variables as the real site. Publishing is all-or-nothing in one transaction, needs a short reason (as in D059), writes one `SETTING_UPDATED` audit row per changed key, and clears the settings cache. Recent changes are listed under the editor; "Set everything back to the original design" restores the defaults.
- **How the theme reaches the site.** `src/lib/theme.ts` turns the choices into CSS custom properties (`--color-ballpoint`, its dark and soft shades, the highlighter and its ink, `--color-blueprint`, `--radius-card`). The root layout adds them in a `<style>` tag only when they differ from `tokens.css`, so the default site is unchanged. Hover and tint shades are derived in `src/lib/color.ts`.
- **Illustrations follow the palette.** The hand-drawn SVGs (D054) use exactly the brand blue and the highlighter. With other colours, `<Illustration>` points at `/api/illustrations/[name]?b=…&h=…`, which swaps the two colours and is cached for a year (the colours are in the URL). The original colours still use the static files.
- **Not customisable (yet).** Fonts (set at build time by `next/font`), email templates, the logo file, the glass cards on dark bands and policy wording. The settings cache key moved to `platform-settings-v2` because the cached shape changed.

## D061 — Admin panel, step 2: operations

**Decision (2026-12-11, Farhan approved the plan in D059):** step 2 adds the daily operations screens. No schema change and no new environment variables.

- **Bookings list.** `/admin/bookings` (permission `bookings.manage`, new sidebar item under Operations) lists every session, 1-on-1 and group seats, with views (Needs action = payment to check or disputed, Upcoming, Past, All), type, status, a Dhaka date range and search (code, names, email, phone, course, class, TrxID). 30 per page. Rows open the existing booking page, which now links back to the list and to its group class.
- **Group class page.** `/admin/cohorts/[id]`: seat meter, paid against minimum and capacity, seat prices, money collected, every student with seat status and review clock, and the existing move and cancel-and-refund actions. The class list links here.
- **Payment review clock.** Every submitted payment shows the time left in its 12-hour review window (`src/lib/payment-review-timer.ts`), in margin red under 2 hours and when overdue. When it runs out the cron expires the booking and queues a full refund (unchanged).
- **One TrxID, one booking.** The queue and payment page warn when a TrxID is also on another payment, or on a refund or payout we sent (`src/server/services/trx-id-queries.ts`), and when the claimed amount differs from the amount due. `confirmPayment` now refuses such a payment (`TRX_ID_USED_ELSEWHERE`) unless the admin ticks "I checked the statement and this is a separate payment"; the override is recorded in the audit row. There is no unique index, because one legitimate case (a rejected payment resubmitted) shares a TrxID.
- **bKash statement matching.** `/admin/payments/statement`: upload the statement CSV; columns are found by header name (TrxID, credit or amount, sender, date) with a manual column picker when the guess fails. Rows typed as money out (cash out, send money, transfers) are skipped. A waiting payment is *ready* only when its TrxID is in the statement once, the amount matches to the paisa, the sender agrees (masked digits like `017XXXXX678` count as wildcards), and the TrxID is on no other record. Mismatches go under *Need a look*, missing TrxIDs under *Not in this statement*, and statement money no record claims under *Money in with no booking*. Matching only reads. Confirming re-parses and re-matches the same file on the server, confirms each ready payment through `confirmPayment` (emails as usual), tags its audit row `via: bkash-statement` with the statement line, and writes one `PAYMENT_STATEMENT_MATCHED` summary row keyed by a file fingerprint. The file itself is not stored.
- **Ready for the bKash API (milestone 11).** API payments never reach `SUBMITTED`, so they skip these screens; the bookings list shows them like any other.

## D062 — Admin panel, step 3: no-shows, refunds and disputes

**Decision (2026-12-12, Farhan asked to start step 3 of the D059 plan):** step 3 makes the money decisions after a session guided and checkable. One additive migration (`20261212000000_d062_dispute_statements`, new `DisputeStatement` table), no new environment variables.

- **Guided no-show decision.** `/admin/bookings/[id]/no-show` shows who opened the Meet link (from 15 minutes before the start until the end), chat activity from an hour before, and the transcript, then preselects the owner rule (D049): student absent and tutor present means no refund and the normal payout; tutor absent means a full refund plus ৳20 goodwill, or a new time, with a no-show strike either way. Logic: `src/lib/no-show.ts`, evidence loader `src/server/services/attendance-queries.ts`. In a group class the tutor's click on any seat counts for every seat.
- **The server checks the evidence too.** `markNoShow` recomputes the suggestion and refuses (`NO_SHOW_REASON_REQUIRED`) a decision that goes against the records, or is made with no records, unless the admin writes a reason of 10+ characters. The audit row stores the verdict and whether the suggestion was followed.
- **No-shows after the session.** `markNoShow` now also accepts `COMPLETION_PENDING`. Before, the cron moved a finished session to that status and a no-show could no longer be recorded, which is exactly when one is reported.
- **Whole group class, tutor absent.** For a class that already started, "refund every seat" runs the tutor no-show on each confirmed seat with one strike for the class (`markCohortTutorNoShow`). Seats that changed meanwhile are skipped and reported; a rerun only touches seats still confirmed. Before the start, cancel-and-refund (D049) still applies.
- **Refund queue.** One row per booking with the total to send (session refund and goodwill together), the bKash number to send to (the number the student paid from, else the account phone, else a warning), copy buttons and waiting time. One TrxID marks every pending refund on that booking (`markBookingRefundsPaid`, each row still goes through `markRefundPaid`). A refund TrxID already used on another booking's refund, any payout or any student payment is refused (`TRX_ID_ALREADY_USED`).
- **Disputes inbox.** The other person can give their side from the booking page (up to 3 statements each, only their own are shown back to them). Clock: 24 hours for the reply, decision due 72 hours after opening; the inbox sorts overdue, ready to decide, then waiting. The case page shows both sides as a conversation, the attendance evidence, and five ready-made outcomes (`src/config/dispute-templates.ts`) that fill the outcome, amounts and note; the evidence preselects one. The template used is written to the audit row.
- **Not covered:** file uploads as evidence (statements are text), email to the other person when a dispute opens (email sending is a launch fix), cancellation rules in the settings centre.

## D063 — Email that actually sends, and a change-password page

**Decision (2026-12-12, Farhan asked for the launch fixes):** production reset emails never arrived. Production sends through Resend from `hello@itakitaa.com`, and Resend only delivers from a domain verified in the account; no such domain is set up, and the failure was only logged to Vercel's one-hour runtime logs. No schema change.

- **Gmail option.** `EMAIL_PROVIDER=smtp` sends through SMTP with `nodemailer` (`src/lib/email/provider.ts`). `SMTP_HOST`/`SMTP_PORT` default to `smtp.gmail.com:465`, so `SMTP_USER` (the Gmail address) and `SMTP_PASS` (a Google app password; spaces are stripped) are enough. If `EMAIL_FROM` is on another domain, the display name is kept and the address becomes `SMTP_USER`, since Gmail rewrites it anyway. Gmail allows about 500 messages a day. Resend stays available for when a domain is bought and verified.
- **Auth emails are tracked.** Verification and reset emails now go through `sendTrackedEmail`, keyed by the token hash, so every attempt has an `EmailLog` row with its error, and the cron retry (M7) resends failed ones. Before, they bypassed `EmailLog` and a failure left no trace in the database.
- **Change password.** `/account/password` (linked as "Change password" in the account menu for every role) asks for the current password and a new one. `changePassword` checks the current password, refuses an unchanged one, stores the new hash, ends every session including this one (`sessionInvalidBefore`, rounded down to the second so the next login stays valid) and deletes unused reset links. The page then signs the person out to log in again. People who joined with Google don't know their random password, so the page offers to email them a link to set one (the reset flow).
- **Launch check.** `npm run check:launch` accepts `smtp` (with `SMTP_USER` and `SMTP_PASS`) or `resend` (with `RESEND_API_KEY`).

## D065 — Admin panel, step 4: people and safety

**Decision (2026-12-12, Farhan asked to start step 4 of the D059 plan):** step 4 gives the team one place to judge a person: who they are, what they did, and what is open against them. One additive migration (`20261213000000_d063_people_safety`: two nullable `User` columns and a new `AdminNote` table), no new environment variables.

- **Tutor checklist.** Approving needs five ticks a person makes by eye (photo and name, university email, demo watched, courses fit, no outside contact details) on top of the automatic checks. The server refuses an approval without them (`REVIEW_CHECKS_MISSING`) and stores the ticks in the audit row. List: `TUTOR_REVIEW_CHECKS` in `src/lib/people.ts`. The app collects no student ID or grade sheet, so those checks from the plan are not here.
- **Ask for changes** starts from six ready-made notes (`TUTOR_CHANGE_TEMPLATES`), editable before sending; the template key goes to the audit row.
- **Pause and reinstate a tutor** (`APPROVED` ⇄ `SUSPENDED`) with a reason and an email. Search and booking only accept `APPROVED`, so a paused tutor drops out at once; already booked sessions are left for the admin and counted in the reply.
- **Tutor page** (`/admin/tutors/[id]`): profile, teaching record (sessions, no-shows, rating, paid out, waiting, on hold), weekly availability, latest reviews, strikes and flags, team notes. `/admin/tutors` has views: waiting, live, changes asked, paused, drafts, with search.
- **Accounts.** `/admin/users` filters by role, account state (active, suspended, banned, fraud watch), phone verified, university and join dates, 30 a page. The account page adds a timeline (sign-up, verifications, bookings, payments, refunds, reports, flags, strikes, notes and admin actions; `buildUserTimeline`), private team notes (kept, never edited), resend the verification link (same cooldown as sign-up) and reset phone verification. Each writes an audit row.
- **Fraud watch** (`User.fraudWatchAt`, `fraudWatchReason`): a marker for the team that blocks nothing by itself. Admins raise or clear it with a reason. Three flagged chat messages in 30 days raise it automatically (`escalateRepeatFlagger`, called from `sendChatMessage`; audit row with no actor). This is the "repeat chat flags to a fraud flag" item from the old repo.
- **Safety inbox** (`/admin/safety`): one row per person with open flags, open reports against them, or low ratings (≤3) from the last 30 days, plus anyone on fraud watch. Order: fraud watch, repeat flaggers, then reports, low ratings, flags and strikes (`safetyCaseScore`). The case page shows every open item with its existing action (resolve or dismiss a flag or report, hide a review) and the chat of the booking with the most open items beside them, plus fraud watch and the warn, strike, suspend and ban actions. The single-type queues stay.
- **Not covered:** student ID or grade documents, a badge count on the Safety inbox nav item, emails to students on account actions.


## D064 — Emails follow the site's design

**Decision (2026-12-13, Farhan: the reset email doesn't follow the site design and logo):** every email now uses one shell that matches the site. No schema change, no new environment variables.

- **Look.** Wordmark at the top in the brand colour, a white card with the site's corner style, buttons in the brand colour, and a footer band in the band colour with the white wordmark, like the site footer. Headings use Anek Latin and body text Hind Siliguri where the mail app loads web fonts (Apple Mail, iOS); Gmail and Outlook fall back to Segoe UI, Roboto, Helvetica or Arial. Tables and inline styles only, for mail-app support.
- **Follows the Design section.** Templates contain placeholders (`src/lib/email/theme.ts`); `sendEmail` fills them from the published Design settings (brand and band colour, corner style) at send time, so a published design change reaches every email, retried ones too. If settings can't be read, the default look is used. Button text switches to ink on a light brand colour.
- **Logo.** Mail apps don't show SVG, so `/api/email/logo?c=<hex>` renders the wordmark path (`src/lib/wordmark.ts`, shared with the site logo) as a PNG with `next/og`, cached for a year per colour.

## D066 — Contact details are hidden in chat

**Decision (2026-12-14, Farhan asked for the suggested safety upgrades, researched against Airbnb, Upwork and Preply):** the booking chat now hides contact details from the other person instead of only flagging them. One additive migration (`20261214000000_d066_chat_contact_masking`: four new `FlagType` values), no new environment variables.

- **Masked on read, kept on write.** `Message.content` stores what was typed. `toChatMessageDto` (every participant read, the send reply and the Pusher payload) returns `maskContactDetails(content)`: phone numbers become `[phone number hidden]`, emails `[email hidden]`, outside links `[link hidden]`. Old messages are masked too. Admins see the original with a "Participants saw" line under it.
- **What counts.** BD mobiles with any spacing, dots or dashes, +880/880, Bangla digits, and digits spelled out in English or Bangla ("zero one seven ...", "শূন্য এক সাত ..."); international numbers written with `+`; plain and spelled-out emails ("rafi at gmail dot com"); any link except `ALLOWED_LINK_HOSTS` (itakitaa and Google Meet only; Farhan 2026-12-14: a shared doc can carry a phone number, so study files go through class materials instead). A number must be made of whole digit groups, so reference codes and dates are left alone.
- **New flag types.** `EMAIL`, `LINK`, `SOCIAL_APP` (Telegram, Imo, Messenger, Facebook, Instagram, Viber and others, English and Bangla) and `OFF_PLATFORM` ("pay directly", "outside the app", "avoid the fee", "সরাসরি টাকা"). bKash now also matches Nagad. Flags stay advisory and feed the existing queue, safety inbox and D065 fraud watch.
- **Warn before sending.** If a message would be hidden or mentions another app or paying outside, the composer shows what will happen with "Edit message" and "Send anyway" (`chatSendNudge`). A plain bKash mention gets no warning because students ask about paying the platform by bKash. A short note at the top of every chat says chats and payments stay on itakitaa.
- **Why:** Airbnb hides phone numbers, emails and links in messages and shows a placeholder; Upwork and Preply forbid moving lessons or payment off the platform and warn in the conversation. Hiding beats flagging alone because the other person never receives the detail, so a deal can't start from one message.
- **Chat redesign (2026-12-14, Farhan: "Better chat interface design").** The panel follows common messaging-app patterns: a header with the other person's photo, course and session time, and a menu for Report a problem; one quiet safety line; day dividers ("Today", "Yesterday") in Bangladesh time; messages from one person within 5 minutes grouped under one time stamp (`buildChatRows` in `src/lib/chat-view.ts`); hidden details drawn as small shield chips; allowed links clickable and shortened; a "new messages" button when the reader has scrolled up; the message shows at once while it sends; a growing composer with a round send button (Enter sends on a keyboard, not on phones); starter suggestions in an empty chat; a character count only near the limit.
- **Not covered:** messages before a booking (there is no pre-booking inquiry chat yet), images or files with numbers in them, numbers split across several messages. Changing the rules needs the unit tests in `tests/unit/flags.test.ts`.

## D067 — Class materials instead of links

**Decision (2026-12-14, Farhan):** chat now shows only Google Meet and itakitaa links (D066), because a shared document can carry a phone number. Tutors share study files on the booking page instead. One additive migration (`20261214010000_d067_class_materials`: `ClassMaterial` table, `MaterialStatus` enum, `FraudFlag.materialId`, `EmailType.MATERIALS_ADDED`), two small dependencies (`unpdf` to read PDF text, `fflate` to open Word and PowerPoint files), no new environment variables.

- **Who.** The tutor of a booking that is confirmed, waiting for completion, completed or disputed can share files; its student can see them. For a group class the files belong to the class, so every seat holder with one of those statuses sees them. Admins see every file, removed ones included, on `/admin/bookings/[id]`.
- **Files.** PDF, PowerPoint (.pptx), Word (.docx), JPG, PNG and WebP, up to 20 MB each and 10 active files per session or class (`src/lib/materials.ts`). Old .doc and .ppt files are refused because their text can't be checked.
- **Upload.** The browser uploads straight to R2 with a signed POST policy (Vercel functions can't take 20 MB bodies), then the server reads the file back, checks its bytes match its type, and scans it. The tutor must tick "no contact details" first.
- **Scan.** The text of PDF, Word and PowerPoint files, including hyperlink targets, goes through the chat rules. A phone number or email stops the upload with a message saying what was found. Links, app names and "pay outside" phrases let the file through but raise flags (with `materialId`) in the flag queue. Images and unreadable PDFs aren't scanned; the tick covers them and the admin view says so.
- **Download.** `/api/bookings/[id]/materials/[materialId]` checks who is asking, then redirects to a signed R2 link that works for 5 minutes (`buildR2SignedGetUrl`, verified against the AWS SigV4 test vector). The storage address is never shown on a page, and the dev media route refuses `class-materials/` keys.
- **Email.** Students get one "New class materials" email per session per hour.
- **Removing.** The tutor can remove a file from view; the row is kept for the team.
- **Not covered:** text inside images (no OCR); a file refused by the scan stays in R2 under a random, unlinked key; the R2 bucket is public, so anyone who already has a file's storage address could reuse it. A separate private bucket would close that.

## D068 — Quiet enforcement: hold, don't warn

**Decision (2026-12-14, Farhan):** telling people what is restricted, or that they've been caught, makes some of them curious and gives others ideas. Safety now works quietly: nothing in chat or on the materials panel lists the rules or reacts to a violation, and admins are alerted instead. Replaces the masking and warnings of D066 and the upload refusal and tick of D067. One additive migration (`20261214020000_d068_quiet_safety_holds`: `heldAt` and `releasedAt` on `Message` and `ClassMaterial`).

- **Messages.** A message with a phone number, email or outside link (`shouldHoldMessage` in `src/lib/flags.ts`, same detection as D066) is saved with `heldAt`. The sender sees it as sent, like any other. The other person doesn't see it and it isn't sent over Pusher (`visibleMessagesWhere`). Farhan chose holding the whole message over cutting the number out, because a half-sentence would give it away. Keyword-only flags (bKash or Nagad, WhatsApp, other apps, paying outside) are delivered as normal.
- **Removed from users' view:** the pre-send warning (`chatSendNudge`), the safety line under the chat header, the "Chat safety rules" menu link, the `[... hidden]` placeholders, the upload refusal and the "no contact details" tick. "Report a problem" stays. The Terms page keeps its line about keeping chat and payments on itakitaa, as the basis for strikes.
- **Files.** A PDF, Word or PowerPoint file with a phone number or email is saved with `heldAt`. The tutor sees it as shared and gets the usual "we've emailed them" note. Students don't see it, can't download it and get no email. Links and app names still only flag. Images can't be scanned, so they go live and are listed under "Images shared by tutors" on `/admin/flags`.
- **Admins.** Every flag still emails `ADMIN_EMAIL`. The Flagged messages badge in the admin menu is now red. Each held item shows "Held from the other person"; resolving or dismissing a flag with "Deliver" ticked releases it (`releaseHeld` on the resolve route): the message appears for the other person at its original time, or the file appears and students get the email. The release is audited as `MESSAGE_RELEASED` or `MATERIAL_RELEASED`.
- **Trade-off:** a harmless message that happens to contain a number or link waits until an admin delivers it, so the flag queue needs checking often.

## D069 — Session notes for students and parents

**Decision (2026-12-14, Farhan asked for the suggested upgrades, researched against professional practice):** after each session the tutor writes a short note, the student sees it on the booking and the dashboard and gets it by email, and a parent the student adds gets a copy once they confirm. Modelled on GoStudent's lesson summaries (objective, topics, feedback, homework, next steps; parents can opt out) and the usual tutor-to-parent update.

- **Model.** `SessionNote`, one per booking: `topics` (required), `progress`, `homework`, `nextSteps`. Written from the booking page (`/bookings/[id]#notes`) by the booking's tutor only, from the moment the session ends until 7 days later (`NOTE_EDIT_DAYS`); a cancelled or unpaid booking can't have one (`noteWindow` in `src/lib/session-notes.ts`).
- **Group classes.** The note form has "Send to the whole class" ticked by default; it copies the note to every seat that took place (`CONFIRMED`, `COMPLETION_PENDING`, `COMPLETED`, `DISPUTED`).
- **Emails.** The first save of a seat's note emails the student (`SESSION_NOTES`, dedupe `booking:<id>:session_notes_student`) and a confirmed parent (`...:session_notes_parent`). Edits never send a second email.
- **Parent opt-in.** `/account/parent` (students): name and email. The parent gets one confirmation email (`PARENT_CONFIRM`, link valid 7 days, at most 3 invitations a day) and nothing else until they press the button on `/parent-updates`. Every parent email has a one-click stop. Links are HMAC-signed with `NEXTAUTH_SECRET` and carry the email, so changing the address kills old links; no token table. Parents see notes only, never chat or payments.
- **Where it shows.** Student dashboard "Notes from your tutors" (latest 3), tutor dashboard "Session notes to write" (ended in the last 7 days without a note), and the booking page.
- **Not covered:** attendance data next to the note (the class-tracking plan reads `SessionNote` when that ships), Bangla email copy, SMS to parents.

## D070 — Invite a friend (referral codes)

**Decision (2026-12-14, same request):** a double-sided referral programme in the shape Airbnb, Uber and Preply use: the friend gets money off their first session, and the inviter is rewarded only after the friend has paid for and finished one. Farhan chose ৳50 each on 2026-12-14; both are admin settings.

- **Amounts (settings centre, "Invite a friend").** `referral.on` (default on), `referral.friendDiscount` (default ৳50), `referral.referrerReward` (default ৳50), each ৳0–150. A discount never takes more than half off a session (`MAX_DISCOUNT_PERCENT_OF_FEE`). Amounts are snapshotted on the `Referral` row at signup, so a later change only affects new friends.
- **Money.** The discount lowers `Payment.amountDue`; `Payment.amount` and the tutor's payout stay on the full `sessionFee`, so itakitaa funds the discount from commission. `Booking.discountAmount`, `discountSource` and `referralId` record it. Refunds already work on `amountDue`, so a refund never exceeds what was sent. One discount per booking; the friend's welcome discount goes first, then the oldest earned reward. 1-on-1 bookings and group class seats both apply it.
- **Codes.** Each student gets `FIRSTNAME-XXXX` (`User.referralCode`) on `/account/invite`, with copy, WhatsApp and share buttons and the friend list. Friends enter it on `/register` (prefilled from `/register?ref=CODE`) or later on `/account/invite` within 14 days of joining and before their first paid session (covers Google sign-ups).
- **Guards.** Students only, new accounts only, one inviter per person. Self-invites are refused by id, phone, and email (Gmail dots and `+tags` count as the same inbox). The welcome discount lasts 90 days; rewards last 180 days; at most 20 rewards per person. A discount is claimed with a compare-and-set on the referral row inside the booking transaction, so two bookings can't both use it; if that booking falls through with a full refund (hold expired, payment rejected, tutor or team cancelled, early student cancellation) it can be used again.
- **Qualifying.** The cron tick (`qualifyReferrals`) marks a referral `QUALIFIED` once the friend has a `COMPLETED` booking whose payment was accepted and not refunded, and emails the inviter (`REFERRAL_REWARD`). It goes `ON_HOLD` instead when the friend paid from a bKash number the inviter uses or has paid from, or either account is on fraud watch or the inviter is blocked.
- **Admin.** `/admin/referrals` (Money section, `payments.manage`): totals (on hold, waiting, earned, discount given), filters, both people, which bookings used each discount, hold reasons, and Release reward / Void with a required reason, each audited. Voiding stops unused discounts; a booking already priced keeps its price.
- **Migration** `20261214020000_d069_notes_referrals` (additive: two enums, three `EmailType` values, nullable `User` and `Booking` columns, `SessionNote` and `Referral` tables). No new environment variables.

## D071 — Class reminders by email and SMS, a working scheduler, and review prompts

**Decision (2026-12-14, Farhan: "reminders before each class by email and sms and rating and reviews after class"):** most of this already existed in code (T-24h/T-2h reminder emails since M7, reviews and moderation since M8), but production never ran the cron, so no reminder or review request was ever sent. This change makes them run and fills the gaps. One additive migration (`20261217000000_d071_sms_log`: a new `SmsLog` table), one optional variable (`SMS_REMINDERS`).

- **Scheduler.** `.github/workflows/cron-tick.yml` calls `/api/cron/tick` every 10 minutes with the `CRON_SECRET` repository secret (Vercel Hobby only allows a daily cron). It skips with a warning while the secret is missing. GitHub may start runs a few minutes late; the 24h and 2h windows absorb that.
- **Email reminders** (`src/server/services/reminder-service.ts`): about 24 hours and 2 hours before every confirmed 1-on-1 session and group-class seat. Students get one per booking. A group-class tutor now gets one per class ("your group (N students)", linking to `/tutor/classes`) instead of one per seat. Group classes use the class title. Same dedupe keys as before for students and 1-on-1 tutors, so nothing already sent repeats.
- **SMS reminders.** One text at the 2-hour reminder to the student and the tutor when they have a Bangladeshi mobile number on file. Plain ASCII, one segment, links to the booking page (never to a meeting room, so it works whatever the classes run on). Off by default; the admin setting "SMS class reminders" (`features.smsReminders`, default from `SMS_REMINDERS=on`) switches it, and refuses to turn on in production while `SMS_PROVIDER` is console. Every text is logged in `SmsLog` with a unique dedupe key; a failed send is retried on later runs up to three tries. Only the 2-hour reminder is texted to keep cost (about ৳0.35 a text) and noise down.
- **Reviews.** The student dashboard shows "How did it go?" with completed sessions from the last 30 days that have no review, each linking to the review form (`/bookings/<id>#review`). The tutor dashboard shows "Your reviews": average (from 3 reviews, as on public pages), count and the latest three visible reviews with first name and last initial. Review requests by email, the 1–5 rating with an optional note, public profile reviews and admin moderation are unchanged.
- **Not covered:** an SMS review request, tutor replies to reviews, a review prompt for parents.

## D072 — Error and uptime alerts

**Decision (2026-12-14, Farhan asked for professional monitoring on free tiers):** spot crashes, downtime and a stalled scheduler before a student reports them. Alerts go to itakitaa.com@gmail.com. Three layers, each the free-tier standard for a Next.js app on Vercel:

- **Errors: Sentry** (free Developer plan: 5,000 errors a month, 1 cron monitor, 30-day history). `@sentry/nextjs` 11 with the Next.js 16 files: `src/instrumentation.ts` (server and edge, `onRequestError` for server components, route handlers and actions), `src/instrumentation-client.ts` (browser), `sentry.server.config.ts`, `sentry.edge.config.ts`, and `captureException` in `error.tsx` and `global-error.tsx`. Handled errors never reach `onRequestError` (route handlers catch them in `handleApiError`), so `logger.error` also reports to Sentry; every existing `logger.error` call is covered without touching the call sites.
- **Off until configured.** Nothing is sent without `NEXT_PUBLIC_SENTRY_DSN`, so dev, CI and tests stay silent. The DSN is public by design. Source-map upload for readable stack traces needs `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` at build time; without them the build skips it. Maps are deleted from the public build after upload.
- **Privacy.** `sendDefaultPii: false` (no IPs, cookies or headers), no session replay, no performance tracing (`tracesSampleRate: 0`, keeps the quota for errors). `scrubEvent` in `src/lib/monitoring.ts` masks emails and Bangladeshi phone numbers in messages and exceptions, keeps only the user id, and drops request bodies, cookies and query strings (the cron secret can be in a query string).
- **Same-origin tunnel.** Browser reports go to our own domain and the server forwards them to Sentry (`tunnel: true` plus `serveTunnelIntegration`, route `src/app/sentry-tunnel/route.ts`). Ad-blockers don't drop them and the CSP stays `connect-src 'self'`.
- **Scheduler heartbeat: Sentry Crons.** `/api/cron/tick` checks in as monitor `cron-tick` (every 10 minutes, 60-minute grace for late GitHub Actions runs, 5-minute max runtime). A failed run, or no run for over an hour, sends an alert. Only authorised runs check in.
- **Uptime: UptimeRobot** (free plan: 50 monitors, 5-minute checks, email alerts; its terms allow commercial use). Monitor `GET /api/health`, which already checks the database and answers 503 when it is down; it now sends `Cache-Control: no-store`. Better Stack and StatusCake were skipped because their free plans are for personal use only. The pings also keep the Supabase free project from pausing for inactivity.
- **Launch check.** `error-monitoring` warns (does not block) when the DSN is missing.
- **Not added (yet):** session replay, performance tracing, a public status page, SMS or WhatsApp alerts. Each is a setting away if wanted later.

## D073 — Subject and university landing pages for search engines

**Decision (2026-12-14, Farhan asked for the suggested SEO upgrade, built after looking at how Preply, Superprof and Wyzant do category pages and at Google's spam and structured data rules):** public landing pages per subject and per university, built from real tutor data, with strict rules on what search engines may index.

- **Why universities, not neighbourhoods.** Every session is online over Google Meet, so a page per Dhaka area ("Physics tutor Dhanmondi") would promise something we don't offer and reads as a doorway page. Our real "where" is the tutor's university: a SUST student wants a SUST senior. Each university has a slug and city in `src/config/universities.ts`.
- **Pages.** `/subjects` and `/universities` (hubs), `/subjects/[subject]`, `/subjects/[subject]/[university]` and `/universities/[university]`. Each shows breadcrumbs, our own intro, live facts (tutor count, rate range, review-weighted rating once 3+ reviews exist, sessions taught), up to 24 ranked tutor cards, the courses taught, links to related subjects or universities, open group classes, and four FAQs answered from the page's numbers. Unknown slugs 404.
- **Curated subjects.** Twelve subjects in `src/config/seo-subjects.ts`, each with keywords and course-code prefixes. A course belongs to a subject by whole-word keyword or exact code prefix (`EEE 101` → EEE); one course can sit in several subjects. We never generate pages from search phrases.
- **Index rules.** A landing page is indexed only with at least 2 real tutors (`MIN_TUTORS_TO_INDEX`); fewer gives `noindex, follow`. While sample content (D052) is on, every landing page, hub and sample tutor profile is `noindex` and the sitemap lists none of them. Filtered `/search` URLs are now `noindex, follow` (Google asks sites not to index internal search results); plain `/search` stays indexed.
- **Sitemap.** Adds the hubs and every indexable landing page, plus `/classes`.
- **Structured data.** `BreadcrumbList` on every landing page, `ItemList` of tutor profile URLs, and `ProfilePage` with a `Person` on real tutor profiles. No `aggregateRating` and no `FAQPage`: review markup about our own listings is self-serving, and FAQ rich results have been limited to government and health sites since 2023.
- **Internal links.** Footer links to both hubs, a "by subject / by university" line on `/courses`, and "More EEE tutors · More tutors from SUST" links under a tutor's courses.
- **Not yet.** Bangla versions with `hreflang` come with the language switch. City pages, and subject pages for school levels (SSC, HSC, O/A Level), wait until tutors teach them. No schema change and no new environment variables.

## D074 — "Did the class happen?" before payout, and holds when the tutor never joined

**Decision (2026-12-17, Farhan):** Classes keep running on each tutor's own Google Meet link for launch. A company Google Workspace account that creates a Meet room per class and reads real join and leave times waits until there are more users (plan: "How classes run and are tracked", thread of the same name). Recording is not needed.

- **The question.** When a class ends, the student is asked "Did your class happen?" on the booking page and by email. With the "SMS class reminders" setting on (D071), they also get one text (`SmsLog.kind = CLASS_CHECK`, one per booking). The tutor's email and booking page explain the rule below.
- **Silence means yes, with one exception.** At 12 hours after the end, a class still waiting is completed and the tutor paid, as before (D011), if the student said yes **or** the tutor clicked Join from 15 minutes before the start until the end. If the student stayed silent **and** the tutor never clicked Join, the payout is held. In a group class, the tutor's click on any seat counts for every seat (as in D062). A "no" from the student is the existing dispute (`TUTOR_NO_SHOW` preselected), which already stops the payout.
- **Held classes.** A held class stays `COMPLETION_PENDING` past its release time; that state is the hold, so there is no new column and no migration. It shows in the admin overview alerts and the bookings "Needs action" view. The admin either releases it ("The class happened", written reason, audit row `BOOKING_RELEASED_AFTER_CHECK`, one payout) or records a no-show. A late "yes" from the student also releases it on the next cron run.
- **Why:** a tutor who never showed up was paid automatically unless the student complained. The Join click is the only evidence we have today; asking the student covers tutors who opened a saved link.
- **Group classes over 60 minutes** were already guarded: free Google accounts end group calls at 60 minutes, so a longer class needs the tutor to confirm their Meet account allows it (D049). Unchanged.
- Logic: `src/lib/class-check.ts`; cron: `autoCompleteDueBookings` and `markCompletionPending` in `src/server/services/completion-service.ts`; admin route `POST /api/admin/bookings/[id]/release`.

## D075 — Small touches from the flyer-wall demo on the live design

**Decision:** Keep the live "senior's notes" design as the base and borrow only the parts of the flyer-wall demo (draft PR 20) that help people understand money and seats: the seat ladder (`SeatMeter` shows one perforated tab per seat, taken seats hatched, the next seat highlighted, each open seat's price when the class has 10 seats or fewer), a thermal-paper `Receipt` for the tutor profile's booking card, a rubber-ink `stamp`, dashed tear-off edges on `SlotPicker` time chips, paste strips (`tape`) on the home hero cards, and the footer line "Every tutor checked. Every taka held." Colours, fonts, layout and navigation are unchanged. A preview build may force sample content on with `SAMPLE_CONTENT=on`; production always follows the admin setting.

**Why:** Farhan (2026-12-18) wanted the demo's uniqueness without losing the familiar, user-friendly UI.**Update (same day):** A bolder flyer-card pass was tried and reverted; Farhan wants the subtle version. He also disliked the coloured course tiles (blue, yellow, black, lilac), so course cards on Home and /courses were tried as white notebook index cards (they blended into the page), then Farhan picked a blueprint drawing card from several mockups: dark teal (#0f3d4a) with a faint grid, a dashed inner frame, highlighter corner ticks, white title and highlighter arrow.

## D076 — Male or female tutor filter, and public/private university groups

**Decision:** Search offers a "Tutor" choice of Any, Male tutor or Female tutor (`gender=male|female`; old `female=1` links still mean female). `OTHER` or unset gender is never a filter value and gender is still never shown on profiles or used in ranking. The university filter lists "Public university" and "Private university" first (`university=public|private`), then each prominent university by name under Public and Private headings. Each entry in `src/config/universities.ts` now carries `kind: "PUBLIC" | "PRIVATE"`, and the list grew from 11 to 24 (added RU, CU, KU, JnU, BAU, MIST, BUP, EWU, IUB, UIU, AUST, DIU, ULAB). A group filter matches profiles whose stored university is a listed name or short name of that kind; "Other university" matches only "All universities". IUT is counted as public (OIC-funded, not a private university). No schema change.

**Why:** Farhan (2026-12-18) asked for male and female tutor options and for prominent universities listed separately with public and private as the top two options. This replaces D018's "female-only, no general gender filter" rule.

**Impact:** `src/config/universities.ts` owns the groups and `matchesUniversityFilter`; `src/lib/search.ts` parses `gender`; `search-service.ts` and the sample search apply both. New universities also get landing pages and email-domain suggestions, which stay noindex until they have 2+ real tutors (D073).

## D077 — Public copy doesn't quote rates or commission; no For parents page

**Decision (2026-12-18, Farhan):** no public page states how much a tutor should charge or what percentage itakitaa keeps. The Terms say the commission, the allowed rate range and other fees may change at itakitaa's discretion, with detailed rules to come later. The For parents page is removed, because the users are university students.

- **Removed:** the hero "৳150 to ৳350 an hour" card text, the earnings calculator (home and `/for-tutors`), commission percentages on home, `/for-tutors`, `/about`, the FAQs and the Terms, and the rate range hint in search filters. The Terms gain a "Fees and commission" section; a booking keeps the commission and price it was made with.
- **Kept on purpose:** the commission logic and admin settings; the rate range on the tutor's own profile form and its validation errors (a tutor needs it to save the form); payout amounts in taka on tutor emails and the group-class form; the search filter's out-of-range error on hand-edited URLs.
- **For parents:** page, header, footer, support and sitemap links and the home parents block are gone, along with its admin Design toggle. `/for-parents` redirects permanently to `/`. Nothing else in the app linked only from that page.

## D078 — Wider page column, no red margin line, roomier hero headline

**Decision (2026-12-18, Farhan):** the shared page column (`container-page`) widens from 1024px to 1280px with 40px side padding on large screens, so wide monitors don't show big empty sides. The red margin line in the `ruled` background and the red rule under the header are removed; the faint ruled lines stay, a little lighter, and the header has a normal hairline. Display headings get line height 1.15 (was 1.05), and the home hero headline gets 1.12 with a wider 18ch measure and more space above the subheading.

**Why:** Farhan asked why the border was there, why both sides were empty, and said the hero headline lines were too close.

**Impact:** CSS only (`globals.css`, `tokens.css`, `HeaderBar.tsx`, home page). Every public page using `container-page` gets the wider column; admin and dashboard pages keep their own widths.

## D079 — Admin quick safety fixes (admin review step 1)

**Decision (2026-12-19, Farhan):** approved the step 1 plan from the admin review.

- **Storage never crashes a page.** `storageDriver()` in `src/server/storage` returns null when production storage isn't set up (local disk in production, or R2 settings missing). Photo links then come back empty and pages show initials; uploads and class-material links answer a warm 503 (`STORAGE_UNAVAILABLE`); the admin Overview shows "File storage is not set up". Production switches to Cloudflare R2 once Farhan's keys arrive.
- **Login lock.** Still 10 wrong passwords → 15 minutes, but failures older than an hour stop counting (uses `User.updatedAt`, no migration). Only someone who types the right password learns the account is locked ("Wait, reset your password, or log in with Google"); guessers keep seeing the usual message. The owner gets an email on each lock, and an admin lock writes an `ADMIN_LOGIN_LOCKED` audit row. Google sign-in and a password reset still get the owner in.
- **Payout TrxID guard.** A payout TrxID may be shared by payouts to the same tutor (one bKash transfer for several classes), never with another tutor's payout, any refund, or any student payment. Checked inside the payout transaction behind a per-TrxID advisory lock.
- **Permissions everywhere.** Every admin API route uses `requireAdminPermission(...)` and every admin page `adminCan(...)` with the permission of its menu item; a unit test fails if one is missed.
- **Supabase.** `EXECUTE` on `public.rls_auto_enable()` revoked from `public`, `anon`, `authenticated` in production (script in project files `migrations/2026-12-19_prod_revoke_rls_auto_enable.sql`); the `ensure_rls` event trigger still enables RLS on new tables.

**Why:** the 2026-12-19 admin review found production storage set to local disk (pages with media erroring), a sole-admin lockout risk, no payout TrxID guard, and admin routes that only checked "is an admin".

## D080 — Admin two-factor login, 12-hour admin sessions, backup admin (admin review step 2)

**Decision (2026-12-22, Farhan):** approved the step 2 plan with the recommended choices (code at every login, Google sign-in kept with the code after it, 10 recovery codes, a fixed 12 hours).

- **Two-factor.** Every admin login, password or Google, stops at `/login/admin` for a 6-digit code from an authenticator app (TOTP, RFC 6238, SHA-1, 30 s, ±1 step), written on Node crypto in `src/lib/totp.ts` and checked against the RFC test values. A used code can't be replayed (`User.totpLastStep`). Five wrong codes pause the code step for 15 minutes.
- **Setup.** The first admin login shows a QR code, 10 recovery codes to save, and asks for the first code. The secret is AES-256-GCM encrypted with `ADMIN_TOTP_KEY` (`src/server/secret-box.ts`); recovery codes are stored as keyed hashes in `AdminRecoveryCode` and work once each.
- **12 hours.** The JWT carries `authAt` (password/Google step) and `adminVerifiedAt` (code accepted). `adminSessionState` in `src/lib/admin-session.ts` is checked by the proxy (pages) and `getCurrentUser` (pages and APIs); admin logins end 12 hours after the code, however active. Sessions from before D080 end once. Students and tutors keep 7 days.
- **Security page** (`/admin/security`, every admin): status, recovery codes left, when this login ends, new recovery codes and moving to a new phone (both need a current code), sign out everywhere (compares `authAt` with `sessionInvalidBefore`, so a refreshed cookie can't escape it), and for owners the list of admin accounts with their two-factor status.
- **Reset by another admin.** Owners (new permission `security.manage`) can reset another admin's two-factor from Admin > Users with their own code and a reason; the account is signed out everywhere and sets up again at the next login.
- **Trail.** Audit rows `ADMIN_2FA_ENABLED`, `ADMIN_2FA_RECOVERY_USED`, `ADMIN_2FA_RECOVERY_REPLACED`, `ADMIN_2FA_PHONE_CHANGED`, `ADMIN_2FA_RESET`, `ADMIN_2FA_PAUSED`, `ADMIN_SIGNED_OUT_EVERYWHERE`; each change also emails the account.
- **Backup admin and new admins.** Team invites (D082) open with this change: an invited admin is sent to two-factor setup on their first visit. A backup admin can come through an invite.
- **Migration** `20261222000000_d080_admin_two_factor`: six optional `User` columns and the `AdminRecoveryCode` table. Additive.

**Why:** the 2026-12-19 admin review found one admin account protected only by a password or a Google login, with a 7-day session.

## D081 — Weekly payout batches, a confirmed bKash payout number, and a Finance page

**Decision (2026-12-22, Farhan):** approved step 3 of the admin review plan with every recommended answer: pay on Sunday, confirm the number by email (no paid SMS), hold 72 hours after a change, no minimum payout, allow a wallet in another person's name (recorded and shown), and show tutors a "Next payout" card. Builds on the weekly batch approved on 2026-12-11 (D059 plan, step 5).

- **Payout number.** Tutors add a bKash number (typed twice), the name on the account and a tick that it's a personal wallet at `/tutor/payouts`. Nothing changes until they press Confirm on the page our emailed link opens (24 hours; a newer request cancels an older one; 5 requests a day). A replaced number holds that tutor's payouts for 72 hours and emails them "your payout number changed". Every confirmed change is kept in `PayoutAccountChange` with the device. The first send to any new number or name asks the admin to tick that the name bKash showed matches.
- **Weekly batch.** The week runs Sunday to Saturday in Dhaka. On Sunday the cron tick puts every waiting payout created before Sunday 00:00 into one `PayoutTransfer` per tutor (number and name snapshotted). It only builds on Sunday itself; an admin can build one early. Left out, with the reason shown: an open dispute, a suspended or banned account, a paused profile, fraud watch, no confirmed number, or a number changed in the last 72 hours.
- **Sending.** One bKash Send Money and one TrxID per tutor. Marking sent re-checks today's total, refuses a TrxID used for another tutor's payout or batch send, any refund or any student payment (D079 guard), refuses if the tutor's number changed since the batch was built, pays every payout in the send and releases each booking's held payment as a single payout would. One email per tutor lists each class. "Didn't go through" needs a reason and puts the payouts back to wait for next week. Every step writes an audit row.
- **Pay now.** Paying one payout outside the batch still works but needs a written reason, kept on the payout, and is refused while the payout sits in an open batch.
- **Finance** (`/admin/finance`, new permission `finance.view` for Owner and Finance): right-now balances (held for classes not finished, owed to tutors, refunds to send, itakitaa's money) with a check line that every taka since launch adds up, and period figures by week or month (received, paid to tutors, refunds paid, referral discounts, commission on completed classes). CSV downloads, each audited: ledger for a date range, one per batch, and a tutor statement from the tutor's admin page. Cells that look like spreadsheet formulas are defused.
- **bKash limits.** The batch page warns when the amount still to send passes ৳20,000 (80% of an assumed ৳25,000 daily personal-wallet send limit in `src/lib/payouts.ts`); check bKash's current limits and adjust the constant.
- **Not covered:** SMS confirmation of the number (swap in when SMS is switched on), bulk bKash disbursement upload, paying tutors from a Personal Retail Account (still to confirm with bKash).

## D082 — Admin team roles, invites and an admin-only layout (admin review step 4)

**Decision (2026-12-22, Farhan):** approved the step 4 plan with its recommended answers: four stored roles with the existing permission map, invite links that run out after 3 days, staff use a separate email (an existing student or tutor account can't become an admin), and invites stay closed until admin two-factor sign-in (D080) is live.

- **Stored roles.** `User.adminRole` (`OWNER`, `OPERATIONS`, `FINANCE`, `SUPPORT`). The migration sets every existing admin to Owner. An ADMIN account with no stored role gets no access. A new `team.manage` permission (Owner only) guards the Team page.
- **Invites.** `AdminInvite` rows store only the hash of a one-time link to `/join-team`. The invitee sets a name and a 12+ character password; the account is created as ADMIN with the invited role and a verified email. At most 10 invites wait at once. Resending issues a new link and a fresh 3 days, and the old link stops working. Owners can copy the link when the email doesn't arrive. `TEAM_INVITES_OPEN` in `src/config/admin-team.ts` stays `false` until two-factor setup is required for invited admins; flip it in that change.
- **Guardrails.** Only Owners manage the team; nobody changes their own access; the team always keeps at least one Owner (Owner rows are locked with `FOR UPDATE` during changes). Removing an admin turns the account into a plain student account and ends its sessions. Every invite, resend, cancel, acceptance, role change and removal writes an audit row.
- **Layout.** On `/admin` paths the public menu, banners, footer and phone bottom bar are hidden (`PublicChrome`), and the admin shell shows a slim top bar with View site and Log out. Overview alerts show only when the admin's role can open their link.

**Why:** the 2026-12-19 admin review: roles existed only in code (every admin was an Owner), there was no safe way to add a teammate, and the admin panel sat inside the public site.

**Impact:** migration `20261222020000_d082_admin_team` (additive). No new environment variables.

## D083 — R2 uploads use presigned PUT, class materials get a private bucket

**Date:** 2026-12-22

**Decision:** Uploads are presigned PUTs. R2 does not support the S3 POST form uploads the app used before, so they would all have failed. The signature fixes the content type and exact size and sends `If-None-Match: *`, so a link cannot replace a file that already passed the contact scan. Class materials go to `R2_PRIVATE_BUCKET`, which has no public access. If it is unset or equals `R2_BUCKET`, material sharing pauses; it never falls back to the public bucket.

**Impact:** Both buckets need a CORS rule allowing `PUT` with `content-type` and `if-none-match`. The media bucket uses its `r2.dev` URL for now, which is rate-limited; move to a custom domain once one exists (only `R2_PUBLIC_BASE_URL` changes).

## D084 — Approved tutors edit their profile; every change is reviewed

**Decision (2026-12-22, Farhan: "Tutors cannot edit their profile. And each edit will reach the admins for review."):** an approved tutor edits on the same profile page and sends the change for review. The live profile stays as it was until an admin approves. One additive migration (`20261222030000_d084_tutor_profile_edits`), no new environment variables.

- **Storage.** `TutorProfileEdit` holds the whole proposed profile. One waiting row per tutor (partial unique index). Sending again marks the old row `REPLACED` and adds a new one, so an admin approves exactly what they read. Sending the live values takes the change back.
- **Admin.** Live tutors with a waiting change appear in the Waiting view and the nav badge. The tutor page shows old and new side by side; approving needs the D065 checks that match what changed. "Ask for changes" emails the reason. Both write an audit row.
- **Meet link.** An approved new link also moves the tutor's confirmed classes that haven't ended.
- **Courses.** A removed course that a booking or group class uses stays listed; the admin is told. The sync now also keeps courses used by group classes.
- **Unchanged.** Draft and rejected profiles save directly as before; a first review still locks the form; paused tutors can't edit.
- **Not covered:** no email to admins when a change arrives.

## D085 — Pages use nearly the full screen width

**Decision (2026-12-22, Farhan):** `container-page` has a 60px gap on each side on large screens (capped at 1920px wide), and app pages (dashboard, tutor, admin, FAQ) drop their own narrower page caps so their edges line up with the header. Text paragraphs, login and sign-up cards, and small single-message or single-form screens keep their narrow measure.

**Why:** Farhan asked for less space on both sides everywhere, not just the home page (follows D078).

**Impact:** CSS class changes only.

## D086 — No decorative red lines; brighter footer wordmark; rights line

**Decision (2026-12-22, Farhan: "Remove that red line forever"):** red is never used as a decorative line, rule or bar (footer margin line, tutor-bio bar and admin design preview header removed). Red stays for warnings and errors. The big footer wordmark is 25% white, so it reads on the dark footer whatever brand colour is set. "Made in Bangladesh" is removed from the footer and emails; the footer says "All rights reserved".

**Impact:** class and copy changes only.

Same change set (Farhan, 2026-12-23): home featured-tutor cards are a fixed 288px wide instead of a share of the row, the bio is two lines and long unbroken words wrap. The "Verified tutor" stamp is removed everywhere, with no replacement for now. Ratings show as five amber stars filled to the score (still only after 3 reviews). Navbar links are 16px in full ink with wider gaps, centred. Profile courses are small cards with price and a Book button that preselects the course. The "More tutors" links under the courses are removed (the footer still links the subject and university pages). Profile page redesigned: large portrait beside name, rating and bio; course cards, demo, classes and reviews below; booking card stays on the right. The empty demo-video message no longer shows. The desktop booking receipt card is removed; the right column lists the courses vertically under "Courses" (phones keep the sticky booking bar).


## D087 — Videos offer no download

**Decision (2026-12-23, Farhan: "No one should be able to download the demo video."):** every player is `ProtectedVideo`: no download, cast, speed or picture-in-picture options and no right-click menu. A unit test bans a plain `<video>` elsewhere.

- **Not covered:** the file sits at a permanent public address, so someone who reads it in developer tools can still save it, and nothing stops screen recording. Short-lived signed links from a private bucket would stop shared links working; it is not built.

## D088 — Tutor profile page redesign

**Decision (2026-12-23, Farhan: "Redesign Tutor profile dashboard. Proper design and user friendly."):** merged on his "Merge" (2026-12-23). A summary rail (identity, ready checklist, public page) beside short titled sections; the save or send button stays in reach; leaving with unsaved edits warns. No API or schema change.

## D089 — Student and tutor dashboard redesign

**Decision (2026-12-23, Farhan: "Redesign tutor and Student dashboard."):** merged on his "Merge" (2026-12-23). Both lead with the next session and a single "To do" list (pay, confirm, disputes, ratings, session notes); tutors also get a setup checklist until the profile is approved, weekly hours are set and the bKash number is confirmed. The student's three count tiles are gone. A group class is one row for the tutor, not one per seat. Join shows only in the 15-minutes-before-to-end window that counts for payout release (D074). No schema or API change.

## D090 — A dropped course is removed, even if it was booked before

D084 kept a course listed forever once any booking or group class had used it, including cancelled ones. Now the tutor's course list is exactly what they saved. Bookings and classes hold their own copy of the course name, and their `courseId` empties (`ON DELETE SET NULL`), so sessions already made still go ahead under that name. The admin is told before approving when a dropped course has sessions still to come.

## D091 — Admins ask for changes section by section

The tutor admin page has "Ask for changes" at the top, for live profiles and first reviews. The admin ticks sections (photo, about, studies, courses, rate, Meet link, demo video), each with an editable note. A live profile stays live; a first review goes back to the tutor. The tutor gets an email, sees each note next to its section, has a to-do on the dashboard, and sees it in the notification bell. A request stays open until a fix is approved or sent for first review, or an admin cancels it. Asking again replaces it. Stored in `TutorChangeRequest` (one open per tutor).

## D092 — The server runs in Sydney, next to the database

**Problem (2026-12-23, Farhan: admin pages take a long time to load):** Vercel's default region is Washington (`iad1`) and the database is in Sydney, so each database call took 209ms and a new connection 1.8s. Pages make 4 to 31 calls, one after another on a single connection. The queries themselves take a few milliseconds.
**Decision:** `vercel.json` pins functions to `syd1` (Hobby allows one region). The admin panel gets its own `loading.tsx`, because the shared one sits above the admin menu and never showed on a section click. Each list with item pages has one too.
**Why not Singapore or Mumbai:** closer to users, but only one trip per page crosses that distance; the 4 to 31 database trips matter more. Moving the database there as well would be faster still, and needs a data migration.

## D093 — Notification bell, read from existing records
**Decision:** A bell left of the account button for signed-in users. No notification table: the feed is read from the email log, unread chat messages, disputes, tutor review results and, for admins, the queues their role can act on. `User.notificationsSeenAt` is the only new state. It refreshes on page changes, on return to the tab and every 2 minutes.
**Why:** Every important event is already recorded, so nothing new has to be written at each event, and the bell cannot drift from the emails.
**Impact:** A new user-facing email type needs a line in `src/lib/notifications.ts` to appear. Seen is per account, not per item. Not shown: tutor meet-link changes. The admin console has its own layout without the navbar, so the bell is not inside it.

## D094 — Launch test fixes: no money moves at the wrong time, no double booking

**Decision (2026-12-24, from "test the whole website"):**
- A student or tutor can't cancel a confirmed session once it has started, and a no-show can't be recorded before the start. Admins can still cancel.
- A payment can't be confirmed once the session's start time has passed. The admin rejects it with "money received", which queues the refund.
- A discounted student no-show pays the tutor from the full fee, as a completed session does (D070).
- A tutor's time is locked while a 1-on-1 hold or a group class is created, and a refund TrxID is checked under the same lock as payouts.
- Each cron task runs on its own; the run still fails (and Sentry alerts) if any task failed.
- The weekly batch warns when a tutor was blocked, paused or put on fraud watch after it was built.
- A full release on a discounted dispute pays the whole normal payout.
- NUL characters are stripped from JSON bodies and search filters (Postgres refuses them).

## D095 — The live app uses Supabase's transaction pooler

**Decision (2026-12-24):** production rewrites a `DATABASE_URL` on the session pooler (port 5432) to the transaction pooler (6543, `pgbouncer=true`) in `src/lib/database-url.ts`. Supabase's session pooler allows 15 clients, and the live site logged `EMAXCONNSESSION` errors on 2026-12-23 when more functions than that were warm. Every lock in the code is transaction-scoped, so nothing depends on a session. This replaces D031's choice for runtime only; `DIRECT_URL` (migrations) is unchanged. To go back, revert that file.

## D096 — Backend security review fixes
**Decision:**
- Session cutoffs (password change or reset, ban, suspension) compare with the login time (`authAt`), not the JWT `iat`. NextAuth re-issues the token on every session read, so `iat` moved past the cutoff and old sessions survived. This fixes D027.
- While password login is locked the password is not checked, and every try gets the lock message. Before, only the right password got it, so guessing carried on through the lock. This replaces that part of D079.
- Wrong password, SMS code and admin code tries are counted before the check, so parallel requests share one limit.
- SMS codes: the daily limit also counts per phone number. Password reset emails: one a minute per account. The NextAuth login endpoint has a per-connection limit.
- A student can have 5 unpaid or unchecked bookings at once, so one account can't block a tutor's week.
- Sent sign-in, reset, parent and payout-number emails drop their stored body, so the database holds no usable links.
- The "next page" address after login refuses backslashes, tabs and newlines.
**Impact:** Anyone signed in before 2026-12-22 whose account had a password change or restriction logs in again. Accounts that haven't verified a shared phone number share its daily SMS limit.

## D097 — No phone numbers in public reviews and tutor bios

**Decision (2026-12-24, Farhan):** a phone number in public text lets people arrange classes outside the site, so it doesn't go public. Quiet, as in D068: nothing tells the writer about a rule.
- A review note with a number is saved hidden with a fixed reason. It stays out of the profile and the rating, the student sees their review as usual, and admins get an email. Unhiding it on `/admin/reviews` publishes it as written.
- A bio with a number can't be approved, for new tutors and for edits. Admins see why on the tutor page and ask the tutor to change it.
**Detection:** the chat phone finder (`containsPhoneNumber`, Bangla and spelled-out digits included), also inside links and email addresses. Emails and links on their own are not covered, nor are course names or class titles.
**Impact:** no migration. The live database had no bio or review with a number on 2026-12-24.

## D098 — Nightly database backup to private R2

**Decision (2026-12-24, Farhan):** Supabase's free plan has no automatic backups, so GitHub Actions (`.github/workflows/backup.yml`, 02:17 Dhaka) dumps the `public` schema with `pg_dump`, encrypts it with a password only the owner keeps, and stores it in the private R2 bucket `itakitaa-backups`.
- Each run downloads the stored copy, decrypts it, restores it into a throwaway Postgres 17 and compares every table's row count with the same snapshot.
- Reads use `backup_reader` (read-only, bypasses RLS), not the app's password.
- `daily/` copies: locked 30 days, deleted after 35. `monthly/`: locked 90, deleted after 100. Set as bucket rules in Cloudflare.
- Failures: GitHub emails on a failed run; the cron tick logs an error (Sentry email) when the last success is over 36 hours old.
- Runs outside the app, so a problem with the website or its keys does not take the backups with it. The same dump loads into any Postgres.
**Impact:** no migration. Off until the repository variable `BACKUP_ENABLED` is `true`. Not covered: R2 files, Vercel environment variables, the Supabase `pg_cron` job and Vault secret.

## D100 — One codebase that also runs on Cloudflare Workers

**Decision (2026-12-24, Farhan):** prepare the code to move from Vercel to Cloudflare Workers before paying for Workers. Vercel stays the live host until a test copy passes. Database (Supabase) and files (R2) stay where they are. Steps and differences are in `docs/CLOUDFLARE.md`.
- **Adapter:** OpenNext (`@opennextjs/cloudflare`), which needs Next.js 16.5.2 or newer.
- **Prisma 6 with two engines.** Vercel keeps the native engine. Workers can't run it, so their build uses the engine-free client over `pg`, one client per request. Sharing one driver would have changed the live site's database connection for no gain today.
- **No page cache on Cloudflare.** Every page renders on request, so the only cached value is the platform settings, now read each time there.
- **Found while testing:** Pusher's HTTP client and Sentry's browser tunnel fail on Workers; the `pg` driver saves wrong times unless the database is in UTC, and reports unique violations in another shape; `x-forwarded-for` can be faked on Cloudflare; Hyperdrive caches reads by default and must have that off.
**Impact:** no migration. One new variable, `NEXT_PUBLIC_DEPLOY_ENV`, used only on Cloudflare.

## D101 — Hardening round

**Decision (2026-12-26, Farhan: "fix the security issues"):**
- Links that stay visible in chat are read the way a browser reads them; on Google Meet only meeting-room links are allowed.
- The D097 and D068 contact rules also cover group class titles and descriptions, session notes and class file names.
- Flag alerts to admins are limited to one per booking and sender each hour (changes D068).
- Pending admin invites end when the inviter stops being an Owner. A password reset or change discards an unfinished two-factor setup.
- A payment rejected after money arrived can refund the amount actually received. A refund queued because review ran out says the payment was never checked. The D008 behaviour is unchanged.
- A concern can be opened only once the class has started.
**Impact:** no migration.

## D102 — Payout, confirmation and approval checks

**Decision (2026-12-26, Farhan: "fix the security issues"):**
- "Pay now" and batch sending recheck payout holds on the server. Paying a held payout needs a tick, which is logged.
- Confirming a payment for a restricted tutor warns the admin and needs a tick; statement bulk confirm skips it.
- Only tutor cancellations count against a tutor's completion rate. Past counts are not changed.
- Tutor approval applies only to the profile version the admin was looking at.
**Impact:** no migration.

## D103 — Admin cancel for a student or tutor

**Decision (2026-12-26):** "Cancel — student asked" and "Cancel — tutor can't join" work for admins. They apply the same refund and completion-rate rules as if that person had cancelled; before this they always failed. A single group-class seat can't be cancelled as "tutor can't join"; the whole class is cancelled instead.
**Impact:** no migration.
