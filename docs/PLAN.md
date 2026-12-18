# itakitaa — Build Plan (Phase 1)

Status: approved 2026-10-20. Milestone 1 is implemented; see `PROGRESS.md` for the live checklist.

Source of truth: `PROJECT_BRIEF.md` + `DECISIONS.md` + `PAYMENTS_SPEC.md`. This file is the execution plan.

## 1. Goal

Ship a working, launchable manual-payment marketplace for one dense niche (SUST EEE first), optimized for reliability and 50 real paid sessions — not elegance.

Success for v1:
- A student can find, book, pay for, attend, complete, and review a session.
- A tutor can onboard, set availability, get booked, chat, join, and get paid.
- An admin can verify tutors, confirm payments, handle refunds/payouts/disputes/flags without touching the database.
- Every money/state path is tested and auditable.

## 2. Architecture

```
Android browser / desktop
        │ HTTPS
        ▼
Next.js 14 on Vercel
├── App Router pages (server components for reads)
├── Route handlers /api/* (writes, webhooks, cron)
├── Service layer (booking, money, auth, chat, admin)
└── Integrations (Prisma, NextAuth, Pusher, R2, Resend)
        │
        ├── Supabase Postgres (pooled runtime + direct migrations)
        ├── Pusher Channels (chat realtime; polling fallback)
        ├── Cloudflare R2 (photos/videos; local fallback in dev)
        ├── Resend (email; console fallback in dev)
        └── bKash merchant API (LAST milestone only)
```

No Redis. No Express. No worker process. Vercel Cron hits one idempotent route.

### Why these choices

- **Server components for reads:** fewer API endpoints, faster mobile pages, SEO on tutor profiles.
- **Route handlers for writes:** one validation/authorization pattern, easy to test, usable by future mobile clients.
- **Service layer:** booking/payment state changes are called from both routes and cron; logic cannot live in a page.
- **JWT sessions + DB check:** Credentials auth in NextAuth v4 requires JWT; DB reload on protected actions keeps bans effective.
- **Integer taka + guarded transitions:** prevents the two classes of bugs that destroy marketplace trust.

## 3. Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 14 App Router | `src/` directory, TypeScript strict |
| Styling | Tailwind CSS | Mobile-first, no component library |
| DB | Supabase Postgres | `DATABASE_URL` pooled 6543, `DIRECT_URL` 5432 |
| ORM | Prisma 5.x | SQL migration for partial unique index |
| Auth | NextAuth v4 Credentials | bcryptjs, JWT 7d, email verification tokens |
| Chat | Pusher Channels | private booking channels + polling fallback |
| Storage | Cloudflare R2 | presigned POST, 50MB video / 5MB image |
| Email | Resend | plain HTML templates; console dev provider |
| Time | Luxon | UTC storage, Asia/Dhaka rendering |
| Validation | Zod | shared client/server schemas |
| Tests | Vitest | unit + Postgres integration in CI |
| CI | GitHub Actions | lint, typecheck, test with Postgres service |
| Hosting | Vercel | cron every 5 min (plan caveat below) |

## 4. Folder structure

```
itakitaa/
├── src/
│   ├── app/
│   │   ├── (public)/
│   │   │   ├── page.tsx                      # landing
│   │   │   ├── search/page.tsx
│   │   │   ├── tutors/[slug]/page.tsx
│   │   │   └── policies/{academic-integrity,terms,refunds,privacy}/page.tsx
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   ├── verify-email/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── reset-password/page.tsx
│   │   ├── (app)/
│   │   │   ├── dashboard/page.tsx            # student bookings + verify wall
│   │   │   ├── book/[slug]/page.tsx          # slot + course selection
│   │   │   ├── bookings/[id]/
│   │   │   │   ├── page.tsx                  # status, payment, chat, join, confirm
│   │   │   │   └── pay/page.tsx              # manual payment instructions
│   │   │   ├── tutor/
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── page.tsx                  # overview
│   │   │   │   ├── profile/page.tsx
│   │   │   │   ├── availability/page.tsx
│   │   │   │   ├── bookings/page.tsx
│   │   │   │   └── earnings/page.tsx
│   │   │   └── admin/
│   │   │       ├── layout.tsx                # role guard
│   │   │       ├── page.tsx                  # queue counts
│   │   │       ├── verifications/page.tsx
│   │   │       ├── payments/page.tsx
│   │   │       ├── payouts/page.tsx
│   │   │       ├── refunds/page.tsx
│   │   │       ├── bookings/page.tsx
│   │   │       ├── bookings/[id]/page.tsx    # transcript, join logs, actions
│   │   │       ├── disputes/page.tsx
│   │   │       ├── flags/page.tsx
│   │   │       ├── reports/page.tsx
│   │   │       └── users/page.tsx
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/route.ts
│   │   │   ├── auth/register/route.ts
│   │   │   ├── auth/verify-email/route.ts
│   │   │   ├── auth/resend-verification/route.ts
│   │   │   ├── auth/forgot-password/route.ts
│   │   │   ├── auth/reset-password/route.ts
│   │   │   ├── tutors/route.ts               # public search (optional; page queries service)
│   │   │   ├── tutors/[id]/slots/route.ts
│   │   │   ├── tutor/profile/route.ts
│   │   │   ├── tutor/courses/route.ts
│   │   │   ├── tutor/courses/[id]/route.ts
│   │   │   ├── tutor/availability/route.ts
│   │   │   ├── tutor/availability/[id]/route.ts
│   │   │   ├── uploads/presign/route.ts
│   │   │   ├── uploads/local/route.ts        # dev only
│   │   │   ├── files/[...key]/route.ts       # dev only
│   │   │   ├── bookings/route.ts
│   │   │   ├── bookings/[id]/route.ts
│   │   │   ├── bookings/[id]/payment/route.ts
│   │   │   ├── bookings/[id]/cancel/route.ts
│   │   │   ├── bookings/[id]/confirm/route.ts
│   │   │   ├── bookings/[id]/dispute/route.ts
│   │   │   ├── bookings/[id]/join/route.ts
│   │   │   ├── bookings/[id]/messages/route.ts
│   │   │   ├── bookings/[id]/report/route.ts
│   │   │   ├── bookings/[id]/review/route.ts
│   │   │   ├── chat/auth/route.ts
│   │   │   ├── admin/tutors/[id]/route.ts    # approve/reject
│   │   │   ├── admin/payments/[id]/route.ts  # confirm/reject
│   │   │   ├── admin/payouts/[id]/route.ts   # mark paid
│   │   │   ├── admin/refunds/[id]/route.ts   # mark paid
│   │   │   ├── admin/bookings/[id]/route.ts  # cancel/no-show/note
│   │   │   ├── admin/disputes/[id]/route.ts  # resolve
│   │   │   ├── admin/flags/[id]/route.ts
│   │   │   ├── admin/reports/[id]/route.ts
│   │   │   ├── admin/users/[id]/route.ts     # strike/suspend/ban
│   │   │   ├── cron/tick/route.ts
│   │   │   └── health/route.ts
│   │   ├── layout.tsx
│   │   ├── not-found.tsx
│   │   ├── error.tsx
│   │   ├── sitemap.ts
│   │   └── robots.ts
│   ├── components/
│   │   ├── ui/                               # Button, Input, Card, Badge, Modal, Tabs
│   │   ├── tutors/                           # TutorCard, TutorFilters, DemoVideo
│   │   ├── booking/                          # SlotPicker, PaymentForm, Countdown
│   │   ├── chat/                             # ChatPanel, MessageList, ReportButton
│   │   ├── admin/                            # QueueTable, ActionDialog
│   │   └── layout/                           # Header, BottomNav, Footer
│   ├── config/
│   │   ├── policy.ts                         # commission, cancellation table, holds
│   │   ├── universities.ts                   # domain allowlist + display names
│   │   └── quality.ts                        # search weights
│   ├── lib/
│   │   ├── db.ts                             # Prisma singleton
│   │   ├── auth.ts                           # NextAuth options + getCurrentUser
│   │   ├── api.ts                            # ok/fail, withAuth, origin check
│   │   ├── money.ts                          # commission, refunds, formatting
│   │   ├── time.ts                           # Luxon helpers, Dhaka
│   │   ├── slots.ts                          # pure slot generation
│   │   ├── validation/                       # Zod schemas
│   │   ├── email/                            # provider, templates, EmailLog
│   │   ├── storage/                          # provider, R2, local
│   │   ├── realtime/                         # Pusher + polling fallback
│   │   ├── flags.ts                          # keyword detection
│   │   └── logger.ts                         # redacted structured logs
│   ├── server/
│   │   └── services/
│   │       ├── auth-service.ts
│   │       ├── tutor-service.ts
│   │       ├── search-service.ts
│   │       ├── availability-service.ts
│   │       ├── booking-service.ts
│   │       ├── payment-service.ts
│   │       ├── payout-service.ts
│   │       ├── refund-service.ts
│   │       ├── completion-service.ts
│   │       ├── review-service.ts
│   │       ├── chat-service.ts
│   │       ├── admin-service.ts
│   │       ├── cron-service.ts
│   │       └── audit-service.ts
│   └── types/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── helpers/
├── docs/
├── public/
├── .env.example
├── .github/workflows/ci.yml
├── vercel.json
├── AGENTS.md
└── package.json
```

## 5. API conventions

Response shape:

```ts
{ ok: true, data: T }
{ ok: false, error: { code: string, message: string, fields?: Record<string,string> } }
```

- `message` is user-facing and warm; logs keep technical detail.
- Mutations require same-origin (`Origin`/`Host` check) plus session.
- `withAuth({ role?, verified? })` wraps handlers. Admin routes always re-check role from DB.
- Zod validates body/query. Unknown fields rejected.
- HTTP: 400 validation, 401 unauthenticated, 403 forbidden, 404 missing, 409 conflict, 422 business rule, 500 unexpected.
- No raw Prisma errors leave the server.

## 6. Booking & availability rules

- Weekly windows: `dayOfWeek` 0=Sunday, start/end minutes in Dhaka local time, 30-minute increments, no overlaps.
- Slots: 60-minute starts on the hour; generated for 30 days; must start >= now + 2h.
- Booking POST validates: tutor approved/active, course belongs to tutor, start is a currently valid slot, no active booking, Meet link exists.
- `startAt`/`endAt` stored UTC. Display via Luxon `Asia/Dhaka`.
- Hold: 15 minutes to submit payment. Then 12h review reservation. See `PAYMENTS_SPEC.md`.
- Meet link is snapshotted at confirmation; it is never shown before `CONFIRMED`.
- `/api/bookings/[id]/join` checks participant + status, writes `SessionJoinLog`, then 302 to the snapshotted Meet URL. Click is allowed from 30 min before start through 3h after end; outside that, redirect is still allowed but logged with `outsideWindow` in the user agent? No — simply allow and log; the admin can judge. (Keep it permissive; blocking a legitimate join is worse.)

## 7. Search & ranking

Eligible tutors: `APPROVED`, user not banned/suspended, photo, demo video, Meet link, rate 150–350, at least one course.

Filters:
- `q`: course name or university code (case-insensitive contains), or tutor name.
- `university`: exact name, or `public` / `private` for every listed university of that kind (D076).
- `gender=male|female`: male or female tutors only (D076; `female=1` still works).
- `minPrice`/`maxPrice`: optional; never the default sort.
- Page size 20.

Quality score (config weights):

```
ratingScore   = ratingAvg * 6                 // 0–30
sessionScore  = min(sessionsCompleted, 50) * 0.5 // 0–25
completion    = completed / (completed + cancelled), 0 if none
completionScore = completion * 20             // 0–20
demoScore     = demoVideoKey ? 10 : 0
newcomerBoost = ratingCount === 0 ? 5 : 0
score = sum
```

Tie-break: ratingCount desc, then createdAt desc. Newcomer boost is temporary and explained in code.

At launch, fetch up to 200 eligible matches, score in TypeScript, paginate in memory. Document the limit in code and revisit above 200 tutors.

## 8. Auth, safety, chat, email

### Auth
- Register with name, email, password, phone, optional gender; tutors also pick university/department/year and must use an allowlisted university email.
- Verify email via hashed token (24h, single use). Unverified users can log in but see a verification wall and cannot mutate.
- Password reset via hashed token (1h). Password change sets `sessionInvalidBefore`, invalidating older JWTs on protected actions.
- Login lockout: 10 failures → 15 minutes.
- Admin accounts only via `seed:admin`; no admin signup.

### Safety (P0)
- Gender filter on search.
- Tutors set their own weekly availability hours (this is their safety window).
- One-tap report in chat with categories: harassment, inappropriate, academic dishonesty, spam, other.
- All chat messages persisted. No deletion. Admin can read transcripts.
- Strikes: `WARNING`, `NO_SHOW`, `HARASSMENT`, `ACADEMIC_DISHONESTY`, `OTHER`. Tutor no-show auto-creates a `NO_SHOW` strike.
- Admin can suspend (until date) or ban. Both are checked on every protected action.
- Academic Integrity Policy and Terms are linked in the footer, signup, chat report dialog, and booking flow.
- Keyword flags are advisory only. No automatic punishment.

### Chat
- One private channel per booking: `private-booking-{bookingId}`.
- Persist message first, then trigger Pusher. Polling fallback every 8s if Pusher is absent.
- Participants only. Admin read-only access.
- Available from `PENDING_PAYMENT`; read-only after terminal states for 7 days (admin always).
- Keyword detection: BD phone numbers, `bkash`, `whatsapp`. Create `FraudFlag` rows; set `Message.flagged`.
- Rate limit: 20 messages/minute/user (in-memory per instance + DB timestamp check).

### Email events
Verification, password reset, tutor approved/rejected, payment submitted (admin), payment confirmed (both), payment rejected, T-24h, T-2h, completion prompt, review request, cancellation/refund, payout paid, report alert, flag alert.
All sends go through `EmailLog.dedupeKey`; failures retry up to 3 times in cron.

## 9. Cron

Single route `GET /api/cron/tick`, `Authorization: Bearer ${CRON_SECRET}`. Every task is idempotent:

1. Expire holds.
2. Expire payment reviews + create refund tasks.
3. `CONFIRMED` → `COMPLETION_PENDING` at session end.
4. Auto-release 12h after end if no dispute.
5. T-24h reminder.
6. T-2h reminder.
7. Retry failed emails.

`vercel.json` schedules `*/5 * * * *`. Vercel Hobby only supports daily cron, so if the project is on Hobby, use cron-job.org (or similar) against the same secret route. Documented in HANDOFF.

## 10. Environment & deployment

`.env.example` groups: database, auth, app URL, email, storage, Pusher, cron, payments, admin/support. No real values committed.

Supabase: pooled URL on 6543 with `pgbouncer=true&connection_limit=1`; direct URL on 5432 for migrations. Production migrations run with `prisma migrate deploy` from CI/manual, not during the Vercel build.

Production guards:
- `EMAIL_PROVIDER=console` refuses to boot in production.
- `STORAGE_DRIVER=local` refuses to boot in production.
- Dev seed refuses when `NODE_ENV=production` or `VERCEL_ENV=production`.
- `CRON_SECRET` required.
- Security headers via `next.config.js`.

## 11. Prisma data models

Exact draft schema for `prisma/schema.prisma`. Created in Milestone 1.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

enum Role {
  STUDENT
  TUTOR
  ADMIN
}

enum Gender {
  MALE
  FEMALE
  OTHER
}

enum TutorStatus {
  DRAFT
  PENDING_REVIEW
  APPROVED
  REJECTED
  SUSPENDED
}

enum BookingStatus {
  PENDING_PAYMENT
  PAYMENT_SUBMITTED
  CONFIRMED
  COMPLETION_PENDING
  COMPLETED
  DISPUTED
  CANCELLED
  EXPIRED
}

enum PaymentStatus {
  PENDING
  SUBMITTED
  HELD
  RELEASED
  REFUND_PENDING
  PARTIALLY_REFUNDED
  REFUNDED
  FAILED
}

enum PaymentProviderKind {
  MANUAL
  BKASH
}

enum PayoutStatus {
  PENDING
  PAID
  ON_HOLD
  CANCELLED
}

enum RefundStatus {
  PENDING
  PAID
  FAILED
}

enum RefundKind {
  SESSION
  GOODWILL
}

enum DisbursementMethod {
  BKASH_MANUAL
  BKASH_API
}

enum FlagType {
  PHONE_NUMBER
  BKASH
  WHATSAPP
}

enum FlagStatus {
  OPEN
  RESOLVED
  DISMISSED
}

enum ReportCategory {
  HARASSMENT
  INAPPROPRIATE
  ACADEMIC_DISHONESTY
  SPAM
  OTHER
}

enum ReportStatus {
  OPEN
  REVIEWING
  RESOLVED
  DISMISSED
}

enum StrikeType {
  WARNING
  NO_SHOW
  HARASSMENT
  ACADEMIC_DISHONESTY
  OTHER
}

enum DisputeStatus {
  OPEN
  RESOLVED
}

enum DisputeOutcome {
  RELEASE_FULL
  RELEASE_PARTIAL
  REFUND_FULL
  REFUND_PARTIAL
}

enum JoinRole {
  STUDENT
  TUTOR
}

enum EmailStatus {
  PENDING
  SENT
  FAILED
}

enum EmailType {
  VERIFY_EMAIL
  RESET_PASSWORD
  TUTOR_APPROVED
  TUTOR_REJECTED
  BOOKING_CREATED
  PAYMENT_SUBMITTED_ADMIN
  PAYMENT_CONFIRMED
  PAYMENT_REJECTED
  REMINDER_24H
  REMINDER_2H
  COMPLETION_PROMPT
  REVIEW_REQUEST
  BOOKING_CANCELLED
  REFUND_ISSUED
  PAYOUT_SENT
  REPORT_ALERT
  FLAG_ALERT
}

enum CancellationReason {
  STUDENT_EARLY
  STUDENT_4_24H
  STUDENT_1_4H
  STUDENT_LATE
  STUDENT_NO_SHOW
  TUTOR_CANCELLED
  TUTOR_NO_SHOW
  PAYMENT_REJECTED
  PAYMENT_REVIEW_EXPIRED
  HOLD_EXPIRED
  ADMIN_CANCELLED
  DISPUTE_REFUND
}

model User {
  id                  String    @id @default(cuid())
  email               String    @unique
  passwordHash        String
  name                String
  phone               String?
  gender              Gender?
  university          String?
  department          String?
  year                Int?
  role                Role      @default(STUDENT)
  avatarKey           String?
  emailVerifiedAt     DateTime? @db.Timestamptz(3)
  verificationSentAt  DateTime? @db.Timestamptz(3)
  failedLoginCount    Int       @default(0)
  lockedUntil         DateTime? @db.Timestamptz(3)
  sessionInvalidBefore DateTime? @db.Timestamptz(3)
  isBanned            Boolean   @default(false)
  bannedReason        String?
  suspendedUntil      DateTime? @db.Timestamptz(3)
  suspensionReason    String?
  createdAt           DateTime  @default(now()) @db.Timestamptz(3)
  updatedAt           DateTime  @updatedAt @db.Timestamptz(3)

  tutorProfile     TutorProfile?
  emailTokens      EmailVerificationToken[]
  passwordTokens   PasswordResetToken[]
  bookingsAsStudent Booking[]          @relation("StudentBookings")
  messages         Message[]
  reportsMade      ChatReport[]        @relation("ReportReporter")
  reportsAgainst   ChatReport[]        @relation("ReportReported")
  strikes          Strike[]
  reviewsGiven     Review[]            @relation("ReviewStudent")
  joinLogs         SessionJoinLog[]
  auditLogs        AuditLog[]          @relation("AuditActor")
  flags            FraudFlag[]         @relation("FlagSender")
  disputesOpened   Dispute[]           @relation("DisputeOpener")
  emailLogs        EmailLog[]

  @@index([role])
}

model EmailVerificationToken {
  id        String   @id @default(cuid())
  userId    String
  tokenHash String   @unique
  expiresAt DateTime @db.Timestamptz(3)
  usedAt    DateTime? @db.Timestamptz(3)
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId])
}

model PasswordResetToken {
  id        String   @id @default(cuid())
  userId    String
  tokenHash String   @unique
  expiresAt DateTime @db.Timestamptz(3)
  usedAt    DateTime? @db.Timestamptz(3)
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId])
}

model TutorProfile {
  id               String      @id @default(cuid())
  userId           String      @unique
  slug             String      @unique
  bio              String      @db.Text
  hourlyRate       Int         @default(150)
  demoVideoKey     String?
  meetLink         String?
  status           TutorStatus @default(DRAFT)
  rejectionReason  String?
  ratingAvg        Float       @default(0)
  ratingCount      Int         @default(0)
  sessionsCompleted Int        @default(0)
  sessionsCancelled Int        @default(0)
  noShowCount      Int         @default(0)
  approvedAt       DateTime?   @db.Timestamptz(3)
  approvedById     String?
  createdAt        DateTime    @default(now()) @db.Timestamptz(3)
  updatedAt        DateTime    @updatedAt @db.Timestamptz(3)

  user         User               @relation(fields: [userId], references: [id], onDelete: Cascade)
  courses      TutorCourse[]
  availability AvailabilityWindow[]
  bookings     Booking[]
  reviews      Review[]
  payouts      Payout[]

  @@index([status])
  @@index([hourlyRate])
}

model TutorCourse {
  id             String   @id @default(cuid())
  tutorId        String
  courseName     String
  universityCode String?
  subjectArea    String?
  createdAt      DateTime @default(now()) @db.Timestamptz(3)

  tutor    TutorProfile @relation(fields: [tutorId], references: [id], onDelete: Cascade)
  bookings Booking[]

  @@unique([tutorId, courseName])
  @@index([courseName])
}

model AvailabilityWindow {
  id          String   @id @default(cuid())
  tutorId     String
  dayOfWeek   Int      // 0 = Sunday ... 6 = Saturday, Asia/Dhaka
  startMinute Int      // minutes from midnight
  endMinute   Int
  createdAt   DateTime @default(now()) @db.Timestamptz(3)

  tutor TutorProfile @relation(fields: [tutorId], references: [id], onDelete: Cascade)

  @@unique([tutorId, dayOfWeek, startMinute])
  @@index([tutorId])
}

model Booking {
  id                    String             @id @default(cuid())
  code                  String             @unique
  studentId             String
  tutorId               String
  courseId              String?
  courseName            String
  university            String?
  startAt               DateTime           @db.Timestamptz(3)
  endAt                 DateTime           @db.Timestamptz(3)
  durationMinutes       Int                @default(60)
  hourlyRate            Int
  sessionFee            Int
  status                BookingStatus      @default(PENDING_PAYMENT)
  meetLink              String?
  holdExpiresAt         DateTime?          @db.Timestamptz(3)
  paymentReviewExpiresAt DateTime?         @db.Timestamptz(3)
  studentConfirmedAt    DateTime?          @db.Timestamptz(3)
  tutorConfirmedAt      DateTime?          @db.Timestamptz(3)
  studentJoinedAt       DateTime?          @db.Timestamptz(3)
  tutorJoinedAt         DateTime?          @db.Timestamptz(3)
  disputedAt            DateTime?          @db.Timestamptz(3)
  cancelledAt           DateTime?          @db.Timestamptz(3)
  completedAt           DateTime?          @db.Timestamptz(3)
  cancellationReason    CancellationReason?
  cancellationNote      String?
  createdAt             DateTime           @default(now()) @db.Timestamptz(3)
  updatedAt             DateTime           @updatedAt @db.Timestamptz(3)

  student    User          @relation("StudentBookings", fields: [studentId], references: [id], onDelete: Restrict)
  tutor      TutorProfile  @relation(fields: [tutorId], references: [id], onDelete: Restrict)
  course     TutorCourse?  @relation(fields: [courseId], references: [id], onDelete: SetNull)
  payment    Payment?
  payout     Payout?
  refunds    Refund[]
  messages   Message[]
  review     Review?
  dispute    Dispute?
  joinLogs   SessionJoinLog[]
  emailLogs  EmailLog[]
  flags      FraudFlag[]
  reports    ChatReport[]
  strikes    Strike[]

  @@index([studentId, startAt])
  @@index([tutorId, startAt])
  @@index([status, startAt])
  @@index([status, holdExpiresAt])
  @@index([status, paymentReviewExpiresAt])
  @@index([status, endAt])
}

model Payment {
  id              String              @id @default(cuid())
  bookingId       String              @unique
  provider        PaymentProviderKind @default(MANUAL)
  status          PaymentStatus       @default(PENDING)
  amount          Int
  amountDue       Int
  commission      Int
  tutorPayout     Int
  senderPhone     String?
  trxId           String?
  claimedAmount   Int?
  studentNote     String?
  providerRef     String?
  submittedAt     DateTime?           @db.Timestamptz(3)
  confirmedAt     DateTime?           @db.Timestamptz(3)
  confirmedById   String?
  rejectionReason String?
  refundedAmount  Int                 @default(0)
  createdAt       DateTime            @default(now()) @db.Timestamptz(3)
  updatedAt       DateTime            @updatedAt @db.Timestamptz(3)

  booking Booking  @relation(fields: [bookingId], references: [id], onDelete: Restrict)
  refunds Refund[]

  @@index([status])
}

model Payout {
  id              String             @id @default(cuid())
  bookingId       String             @unique
  tutorId         String
  amount          Int
  status          PayoutStatus       @default(PENDING)
  method          DisbursementMethod @default(BKASH_MANUAL)
  trxId           String?
  markedPaidById  String?
  paidAt          DateTime?          @db.Timestamptz(3)
  notes           String?
  createdAt       DateTime           @default(now()) @db.Timestamptz(3)
  updatedAt       DateTime           @updatedAt @db.Timestamptz(3)

  booking Booking      @relation(fields: [bookingId], references: [id], onDelete: Restrict)
  tutor   TutorProfile @relation(fields: [tutorId], references: [id], onDelete: Restrict)

  @@index([tutorId, status])
  @@index([status, createdAt])
}

model Refund {
  id            String             @id @default(cuid())
  bookingId     String
  paymentId     String
  kind          RefundKind         @default(SESSION)
  amount        Int
  status        RefundStatus       @default(PENDING)
  reason        String
  method        DisbursementMethod @default(BKASH_MANUAL)
  trxId         String?
  processedById String?
  processedAt   DateTime?          @db.Timestamptz(3)
  notes         String?
  createdAt     DateTime           @default(now()) @db.Timestamptz(3)

  booking Booking @relation(fields: [bookingId], references: [id], onDelete: Restrict)
  payment Payment @relation(fields: [paymentId], references: [id], onDelete: Restrict)

  @@index([status, createdAt])
  @@index([bookingId])
}

model Dispute {
  id             String         @id @default(cuid())
  bookingId      String         @unique
  openedById     String
  reason         String
  details        String         @db.Text
  status         DisputeStatus  @default(OPEN)
  outcome        DisputeOutcome?
  refundAmount   Int?
  payoutAmount   Int?
  resolutionNote String?
  resolvedById   String?
  resolvedAt     DateTime?      @db.Timestamptz(3)
  createdAt      DateTime       @default(now()) @db.Timestamptz(3)

  booking  Booking @relation(fields: [bookingId], references: [id], onDelete: Restrict)
  openedBy User    @relation("DisputeOpener", fields: [openedById], references: [id], onDelete: Restrict)

  @@index([status, createdAt])
}

model Message {
  id         String   @id @default(cuid())
  bookingId  String
  senderId   String
  content    String   @db.Text
  flagged    Boolean  @default(false)
  flagReason String?
  createdAt  DateTime @default(now()) @db.Timestamptz(3)

  booking Booking     @relation(fields: [bookingId], references: [id], onDelete: Restrict)
  sender  User        @relation(fields: [senderId], references: [id], onDelete: Restrict)
  flags   FraudFlag[]

  @@index([bookingId, createdAt])
}

model FraudFlag {
  id             String     @id @default(cuid())
  messageId      String?
  bookingId      String?
  senderId       String
  type           FlagType
  matchedText    String?
  status         FlagStatus @default(OPEN)
  reviewedById   String?
  resolvedAt     DateTime?  @db.Timestamptz(3)
  resolutionNote String?
  createdAt      DateTime   @default(now()) @db.Timestamptz(3)

  message Message? @relation(fields: [messageId], references: [id], onDelete: Restrict)
  booking Booking? @relation(fields: [bookingId], references: [id], onDelete: Restrict)
  sender  User     @relation("FlagSender", fields: [senderId], references: [id], onDelete: Restrict)

  @@index([status, createdAt])
}

model ChatReport {
  id             String        @id @default(cuid())
  bookingId      String
  reporterId     String
  reportedUserId String
  category       ReportCategory
  details        String        @db.Text
  status         ReportStatus  @default(OPEN)
  resolvedById   String?
  resolvedAt     DateTime?     @db.Timestamptz(3)
  resolutionNote String?
  createdAt      DateTime      @default(now()) @db.Timestamptz(3)

  booking      Booking @relation(fields: [bookingId], references: [id], onDelete: Restrict)
  reporter     User    @relation("ReportReporter", fields: [reporterId], references: [id], onDelete: Restrict)
  reportedUser User    @relation("ReportReported", fields: [reportedUserId], references: [id], onDelete: Restrict)

  @@index([status, createdAt])
}

model Review {
  id          String   @id @default(cuid())
  bookingId   String   @unique
  studentId   String
  tutorId     String
  rating      Int
  comment     String?  @db.Text
  isHidden    Boolean  @default(false)
  hiddenReason String?
  createdAt   DateTime @default(now()) @db.Timestamptz(3)

  booking Booking      @relation(fields: [bookingId], references: [id], onDelete: Restrict)
  student User         @relation("ReviewStudent", fields: [studentId], references: [id], onDelete: Restrict)
  tutor   TutorProfile @relation(fields: [tutorId], references: [id], onDelete: Restrict)

  @@index([tutorId, createdAt])
}

model Strike {
  id         String     @id @default(cuid())
  userId     String
  type       StrikeType
  reason     String
  bookingId  String?
  issuedById String?
  expiresAt  DateTime?  @db.Timestamptz(3)
  isActive   Boolean    @default(true)
  createdAt  DateTime   @default(now()) @db.Timestamptz(3)

  user    User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  booking Booking? @relation(fields: [bookingId], references: [id], onDelete: SetNull)

  @@index([userId, createdAt])
}

model SessionJoinLog {
  id        String   @id @default(cuid())
  bookingId String
  userId    String
  role      JoinRole
  clickedAt DateTime @default(now()) @db.Timestamptz(3)
  ipHash    String?
  userAgent String?

  booking Booking @relation(fields: [bookingId], references: [id], onDelete: Restrict)
  user    User    @relation(fields: [userId], references: [id], onDelete: Restrict)

  @@index([bookingId, clickedAt])
}

model EmailLog {
  id        String      @id @default(cuid())
  dedupeKey String      @unique
  type      EmailType
  status    EmailStatus @default(PENDING)
  to        String
  userId    String?
  bookingId String?
  attempts  Int         @default(0)
  lastError String?
  sentAt    DateTime?   @db.Timestamptz(3)
  createdAt DateTime    @default(now()) @db.Timestamptz(3)

  user    User?    @relation(fields: [userId], references: [id], onDelete: SetNull)
  booking Booking? @relation(fields: [bookingId], references: [id], onDelete: SetNull)

  @@index([status, createdAt])
}

model AuditLog {
  id         String   @id @default(cuid())
  actorId    String?
  action     String
  entityType String
  entityId   String?
  metadata   Json?
  createdAt  DateTime @default(now()) @db.Timestamptz(3)

  actor User? @relation("AuditActor", fields: [actorId], references: [id], onDelete: SetNull)

  @@index([entityType, entityId])
  @@index([createdAt])
}
```

### Non-Prisma migration

```sql
CREATE UNIQUE INDEX "Booking_active_tutor_start_key"
ON "Booking" ("tutorId", "startAt")
WHERE "status" IN (
  'PENDING_PAYMENT', 'PAYMENT_SUBMITTED', 'CONFIRMED',
  'COMPLETION_PENDING', 'DISPUTED'
);

ALTER TABLE "TutorProfile"
  ADD CONSTRAINT "TutorProfile_rate_range"
  CHECK ("hourlyRate" BETWEEN 150 AND 350);

ALTER TABLE "Review"
  ADD CONSTRAINT "Review_rating_range"
  CHECK ("rating" BETWEEN 1 AND 5);
```

## 12. Milestones

One milestone at a time. After each: run, test, update docs, report changes/verification/commit. Wait for "next".

### M1 — Foundation, schema, auth, email verification, CI

**Build**
- Scaffold Next.js 14 + TypeScript strict + Tailwind in `src/`.
- `.env.example`, env validation, Prisma singleton, full schema + migrations + SQL constraints.
- NextAuth Credentials: register, login, logout, JWT session, verification wall.
- Email verification (console provider), resend, forgot/reset password, login lockout.
- `getCurrentUser`, `withAuth`, role guard, admin seed script.
- App shell, dashboard placeholder, `/api/health`, 404/error pages, CI workflow, Vitest setup.
- Create the remaining docs (`PROGRESS`, `HANDOFF`).

**Definition of done**
- Register → verification email in console → verify → login → dashboard.
- Unverified user is gated; banned user is blocked; wrong password is rate-limited.
- Admin seed promotes `ADMIN_EMAIL`; admin route rejects students.
- Schema applies cleanly to Supabase; partial unique index and CHECK constraints exist.
- CI passes lint, typecheck, tests.
- No secrets committed.

**Verify**
- `npm run lint && npm run typecheck && npm run test`.
- Manual: register/verify/login/reset on a 390px viewport.
- SQL: `\d "Booking"` shows the partial unique index; `\d "TutorProfile"` shows the rate check.
- Run `npm run build` locally.

---

### M2 — Tutor profile, courses, media upload, admin approval

**Build**
- "Become a tutor" application: bio, university, department, year, gender, courses, rate, Meet link.
- Tutor profile editor + photo upload + demo video upload through storage provider (local fallback now, R2 later).
- Rate validation 150–350; Meet link must be `https://meet.google.com/...`.
- Submit for review → `PENDING_REVIEW`; owner preview page.
- Admin verification queue: approve/reject with reason; emails.
- Slug generation; approval requires photo, bio, >=1 course, demo video, Meet link, verified university email.

**Definition of done**
- A tutor can complete a profile, upload both files, submit, and see "under review".
- Admin sees the queue, approves, and the tutor is `APPROVED`.
- Oversized/wrong-type uploads rejected; rate/Meet-link validation blocks save.
- Rejected tutor sees the reason and can resubmit.

**Verify**
- Manual tutor + admin flow.
- Unit tests: rate bounds, Meet URL, slug, approval readiness.
- Upload tests: 51MB video and `text/html` rejected.
- Mobile smoke.

---

### M3 — Search, filters, public tutor profile

**Build**
- Search service + `/search`: course/university query, university filter, female-only filter, optional price range, pagination.
- Quality score + newcomer boost; default sort by score.
- Tutor profile page: photo, bio, courses, rate, rating, sessions, demo video, reviews placeholder, availability preview, Book CTA.
- SEO metadata, sitemap, robots; mobile cards; empty state written warmly.
- Dev seed (opt-in, marked `@example.test`) for local testing only.

**Definition of done**
- Only approved, complete, non-banned tutors appear.
- Female filter returns only female tutors; price filter works; ranking is score-based, not cheapest-first.
- Profile is server-rendered and shareable; zero-result page is honest and useful.
- No fake production data.

**Verify**
- Unit tests for score/tie-break/filters.
- Manual searches with seed data; check mobile 390px.
- `npm run build` confirms no client-side Prisma leak.

---

### M4 — Availability, slots, booking, hold expiry

**Build**
- Weekly availability CRUD with overlap validation.
- Slot generator (Luxon, Dhaka, 60-min, 2h lead, 30-day horizon), booked-slot exclusion.
- Booking creation transaction: validate slot/course/tutor, create booking + payment, 15m hold.
- Booking detail page with countdown, cancel-unpaid, payment instructions placeholder.
- `/api/cron/tick` skeleton with `expireHolds`, secret-protected.
- Warm conflict error on `P2002`.

**Definition of done**
- Tutor sets windows; student sees correct Dhaka slots.
- Two simultaneous bookings for one slot: exactly one succeeds.
- Hold expires and slot becomes bookable again.
- Booking outside windows/lead/horizon is rejected server-side.
- Cancelled unpaid booking frees the slot.

**Verify**
- Unit tests: slot generation across days, boundaries, timezone, lead time.
- Integration (CI Postgres): concurrent booking, hold expiry, cancel-frees-slot.
- Manual: create/cancel booking, wait out a short test hold (config override in test only).

---

### M5 — Manual payments, escrow, refunds, payouts

**Build**
- `PaymentProvider` interface + manual implementation.
- Payment instructions: platform bKash number, amount, booking code, 15m countdown.
- Student submits sender phone, trx ID, claimed amount, note → `PAYMENT_SUBMITTED` + 12h review.
- Admin payment queue: confirm → `CONFIRMED`/`HELD`, snapshot Meet link, emails; reject → refund task if money received.
- Cancellation table in config + `money.ts`; student cancel flow after confirmation.
- Refund queue and payout queue; admin marks paid with trx ID.
- Payment status transitions, audit logs, no-show admin actions.
- Emails: payment submitted (admin), confirmed (both), rejected, cancelled, refund issued.

**Definition of done**
- Full manual path works end to end: book → pay → submit → admin confirm → confirmed with Meet link.
- Cancel at each window produces the exact refund/tutor compensation from the table.
- Admin can mark refunds and payouts paid; statuses and `refundedAmount` are correct.
- Illegal transitions are rejected; no float arithmetic.

**Verify**
- Unit tests: commission, all cancellation boundaries, odd amounts, payment transitions.
- Integration: confirm/reject/refund/payout state changes; double-confirm is idempotent.
- Manual E2E with two accounts + admin.
- Compare every amount in DB to `PAYMENTS_SPEC.md`.

---

### M6 — Chat, keyword flags, harassment report

**Build**
- Persisted messages per booking; participant auth; Pusher trigger + polling fallback.
- Private channel auth route.
- Chat UI: message list, composer, 8s polling fallback, disabled/read-only states.
- Keyword flags: BD phone numbers, `bkash`, `whatsapp`; `FraudFlag` queue for admin.
- One-tap report dialog with categories; admin report queue + transcript view.
- Chat logs never deleted; admin read-only access.
- Basic rate limit.

**Definition of done**
- Student and tutor exchange messages in two browsers; a third user is denied.
- Messages survive reload and Pusher failure.
- Flagged messages appear in admin queue with matched text.
- Report reaches admin with booking context; reporter sees a human confirmation.
- No message editing/deletion by users.

**Verify**
- Unit tests: phone/bkash/whatsapp regex, false positives, participant authorization.
- Manual two-browser chat with Pusher absent (polling) and present.
- Admin transcript shows all messages in order.

---

### M7 — Completion, cron jobs, reminders, auto-release

**Build**
- Completion confirmation buttons for both parties.
- Dispute initiation (reason/details) → admin queue.
- Cron tasks: completion pending, both-confirm, auto-release at end+12h, T-24/T-2 reminders, email retries.
- Payout creation exactly once on completion.
- Reminder templates with Meet link + warm copy.
- Idempotent `EmailLog` handling.

**Definition of done**
- Both confirm → `COMPLETED` + one payout.
- One confirms, 12h passes → auto `COMPLETED` + one payout.
- Dispute blocks auto-release and payout.
- Reminders send once at the right windows; running cron twice changes nothing.
- Expired holds/reviews still work.

**Verify**
- Unit tests with injected `now` for each task.
- Integration: run cron twice; assert one email/payout/refund per booking.
- Manual: create a booking ending soon in a test DB, observe transition.

---

### M8 — Reviews, ratings, strikes

**Build**
- Review form after `COMPLETED`, one per booking, rating 1–5 + optional comment.
- Aggregate rating update transactionally; display on profile and search card.
- Review moderation: admin hide/unhide with reason + aggregate recompute.
- Strike records, admin issue, tutor no-show auto-strike, suspension/ban actions.
- Low-rating/warning queue (list only; no automatic punishment).
- Email: review request, tutor warning (admin-triggered).

**Definition of done**
- Only the student with a completed booking can review, once.
- Profile rating/count match visible reviews.
- Hidden review disappears and aggregate recalculates.
- Strike/suspension/ban blocks the user on the next protected action.
- No fake reviews possible through the API.

**Verify**
- Unit tests: eligibility, duplicate review, aggregate math, hidden review.
- Integration: banned user rejected from booking/chat.
- Manual review flow on mobile.

---

### M9 — Admin panel polish: disputes, flags, verification, audit

**Build**
- Unified admin dashboard with queue counts.
- Dispute resolution UI: evidence (confirmations, join logs, chat, payment), outcome, refund/payout amounts, notes.
- Flagged chat queue with resolve/dismiss + optional strike.
- Reports queue with suspend/ban/strike.
- Payment/payout/refund queues refined with filters and search.
- User detail: bookings, payments, strikes, reports, flags, suspension.
- Every admin mutation writes `AuditLog`; audit viewer page/filter.
- Booking detail with full timeline.

**Definition of done**
- Admin can handle every P0 exception without SQL.
- Full refund, partial refund, release, no-show, suspend, ban all work from UI.
- Audit log shows actor, action, entity, metadata, timestamp.
- Non-admins get 403 on every admin route.

**Verify**
- Role tests for all admin endpoints.
- Manual runbook dry-run: dispute → partial refund → payout; report → suspend.
- Check audit rows for each action.

---

### M10 — Landing, policies, mobile polish, launch

**Build**
- Landing page: hero + search, real trust numbers only, how it works, featured real tutors, tutor CTA, refund callout, FAQ.
- Policy pages: Academic Integrity, Terms, Refund, Privacy.
- Mobile polish: bottom nav, tap targets, forms, loading/error/empty states.
- Production integrations: Resend domain, R2 bucket/CORS, Pusher app, Vercel env.
- Security headers, rate limits review, 404/500 pages, sitemap, robots.
- Soft-launch checklist + admin runbook.

**Definition of done**
- Production deploy on Vercel with real Supabase, Resend, R2, Pusher.
- Console email and local storage are refused in production.
- Two real accounts complete a booking, payment confirmation, chat, completion, review.
- Cron runs on schedule (Pro or external scheduler) and reminders arrive.
- Policies linked from signup, booking, chat report, footer.
- No dev seed, no placeholder reviews, no fake numbers.
- Mobile Lighthouse: performance/accessibility reasonable; no horizontal scroll.

**Verify**
- Production smoke checklist (below).
- Test refund and payout with small real amounts.
- Check email deliverability (SPF/DKIM), R2 upload, Pusher auth.
- Verify `robots.txt`/sitemap and share preview.

---

### M11 — Optional: bKash merchant integration

**Build**
- Apply for merchant account early, but build last.
- `BkashPaymentProvider`: tokenized checkout create, callback verify/execute, refund, disbursement.
- `PaymentEvent` table for idempotent webhook processing.
- Feature flag `PAYMENT_PROVIDER=manual|bkash` per environment.
- Reconciliation report (provider trx vs payment rows).

**Definition of done**
- Sandbox checkout → callback → `HELD` → booking confirmed.
- Duplicate callbacks are idempotent.
- Refund/disbursement work in sandbox.
- Manual flow remains available; booking logic untouched.
- No card/bKash credentials in code.

**Verify**
- Sandbox E2E + replay duplicate callback.
- Compare provider payloads to local payment events.
- Run the full M5 test suite against both providers.

## 13. Test strategy

**Unit (fast, no DB)**
- `money.ts`: commission, cancellation table, boundaries, odd amounts, invariants.
- `slots.ts`: Dhaka timezone, DST-free assumptions, lead time, horizon, window edges.
- State transition functions: allowed/illegal matrix for booking/payment/payout/refund.
- Quality score, filters, slugs, validators.
- Keyword detection with real BD number formats and false positives.
- Auth token hashing/expiry/one-time use.

**Integration (Postgres in CI)**
- Prisma migrations + partial unique index.
- Concurrent booking: `Promise.allSettled` two creates → one success, one conflict.
- Hold expiry, payment review expiry, cancel frees slot.
- Payment confirm/reject/refund/payout transitions.
- Completion both-confirm and auto-release; dispute blocks.
- Cron run twice → idempotent.
- Role guards for admin routes.
- Banned user blocked.

**Manual smoke per milestone**
- 390px Android Chrome viewport.
- Two accounts + admin.
- Slow network / double-submit.
- Empty states and human error copy.

**Pre-launch production checklist**
1. `prisma migrate deploy` on production DB.
2. Seed admin; log in; change password.
3. Register real student + real tutor; verify emails.
4. Tutor uploads real photo/video; admin approves.
5. Student books; pays ৳150 to platform bKash; submits trx.
6. Admin confirms; both receive email; Meet link works via logged redirect.
7. Chat message + flag + report test.
8. Both confirm completion; payout appears.
9. Admin pays tutor; marks paid; review submitted.
10. Run cron manually twice; confirm no duplicates.
11. Check logs for secrets/PII.
12. Confirm support WhatsApp/email in footer.

## 14. Additional ideas (nice-to-have, NOT built unless approved)

- In-app reschedule (2 free, then ৳20 fee) — deliberately deferred.
- Reusable credit ledger for goodwill/promotions.
- Tutor tiers (Pro/Elite) and reduced commission.
- Google OAuth login.
- SMS reminders.
- Calendar invites (`.ics`) and Calendar API.
- Device fingerprinting / fraud scoring.
- Automated low-rating warnings and auto-suspension rules.
- Tutor replies to reviews; "value for money" rating.
- Saved tutors / favourites / waitlist for full slots.
- Package bookings (4 sessions) and weekly habit reminders.
- Course/university SEO landing pages and a blog.
- PWA install + offline shell.
- Admin analytics, CSV export, cohort metrics.
- Sentry/PostHog monitoring.
- Automated database backups + restore drill.
- bKash automatic disbursement (M11).
- Nagad, referrals, mobile app, AI recommendations, forums, in-app video, subscriptions — out of scope.

## 15. Decisions approved before build

Approved 2026-10-20. These are covered by `DECISIONS.md`; listed here for the record:

1. **৳20 tutor-no-show goodwill is paid as cash**, not stored credit (D012). Simpler money logic; student gets more.
2. **No in-app reschedule at launch** (D013). Cancel-and-rebook or admin exception.
3. **No tutor accept/decline step** (D007). Admin confirmation is the gate; matches your "use recommendations".
4. **One-hour sessions only**, 2h minimum lead, 30-day horizon (D005/D006).
5. **No Google OAuth at launch** (D003). Email/password only.

## 16. Known launch risks

- **Manual payment ops:** the 12h review reservation can strand slots if admin is asleep. Mitigation: admin email alerts + a daily stale-queue view; refund if review expires.
- **Vercel Hobby cron:** 5-minute schedule requires Pro or an external scheduler. Mitigation documented before launch.
- **Supabase connection limits:** use pooled URL at runtime, direct URL for migrations, `connection_limit=1`.
- **No-show disputes:** join logs only prove a click, not attendance. Admin judgment + chat evidence; state the limitation in the dispute UI.
- **Cold start:** search must look honest with zero results. Recruit tutors before student marketing.
- **Off-platform leakage:** flags are advisory; do not auto-punish. Use warm reminders first.
- **Scope creep:** bKash, reschedule, tiers, referrals are explicitly deferred.


