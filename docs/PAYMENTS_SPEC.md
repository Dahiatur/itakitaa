# Payments & Booking Spec

Authoritative for money and booking state. All amounts are integer BDT. All timestamps UTC, rendered Asia/Dhaka.

## 1. Constants (one config file: `src/config/policy.ts`)

| Constant | Value |
|---|---|
| `COMMISSION_PERCENT` | 15 |
| `MIN_HOURLY_RATE` | 150 |
| `MAX_HOURLY_RATE` | 350 |
| `SESSION_MINUTES` | 60 |
| `MIN_LEAD_MINUTES` | 120 |
| `BOOKING_HORIZON_DAYS` | 30 |
| `PAYMENT_HOLD_MINUTES` | 15 |
| `PAYMENT_REVIEW_HOURS` | 12 |
| `AUTO_RELEASE_HOURS` | 12 |
| `TUTOR_NO_SHOW_GOODWILL_BDT` | 20 |
| `TIMEZONE` | `Asia/Dhaka` |

Cancellation table lives in the same file as data, not `if` statements.

## 2. Booking state machine

Statuses: `PENDING_PAYMENT`, `PAYMENT_SUBMITTED`, `CONFIRMED`, `COMPLETION_PENDING`, `COMPLETED`, `DISPUTED`, `CANCELLED`, `EXPIRED`.

| From | Event | To | Guard / side effect |
|---|---|---|---|
| — | Student selects a valid slot | `PENDING_PAYMENT` | Transaction inserts booking + `Payment(PENDING)`; `holdExpiresAt = now + 15m`; unique active-slot index guards conflict |
| `PENDING_PAYMENT` | Student submits trx evidence | `PAYMENT_SUBMITTED` | `submittedAt`, `paymentReviewExpiresAt = now + 12h`; admin email |
| `PENDING_PAYMENT` | Student cancels | `CANCELLED` | No money moved; payment `FAILED` |
| `PENDING_PAYMENT` | Hold expires | `EXPIRED` | Cron; slot freed; payment `FAILED` |
| `PAYMENT_SUBMITTED` | Admin confirms money | `CONFIRMED` | Payment `HELD`; Meet link snapshotted; both parties emailed |
| `PAYMENT_SUBMITTED` | Admin rejects | `EXPIRED` | Payment `FAILED`; if money was received, create `Refund(PENDING)` for full amount |
| `PAYMENT_SUBMITTED` | 12h review expires | `EXPIRED` | Cron; slot freed; create refund task + urgent admin alert |
| `CONFIRMED` | Student cancels | `CANCELLED` | Apply cancellation table; create refund/payout rows as needed |
| `CONFIRMED` | Tutor cancels | `CANCELLED` | Full refund; admin strike review |
| `CONFIRMED` | Session end reached | `COMPLETION_PENDING` | Cron; both parties prompted to confirm |
| `CONFIRMED` / `COMPLETION_PENDING` | Either party disputes | `DISPUTED` | Payment stays `HELD`; payout blocked; admin queue |
| `COMPLETION_PENDING` | Both parties confirm | `COMPLETED` | Create `Payout(PENDING)`; review prompt |
| `CONFIRMED` / `COMPLETION_PENDING` | 12h after session end, no dispute | `COMPLETED` | Cron auto-release; create `Payout(PENDING)` |
| `DISPUTED` | Admin resolves | `COMPLETED` or `CANCELLED` | Apply `Dispute.outcome`; adjust refund/payout |
| `CONFIRMED` | Admin marks no-show | `CANCELLED` | Cancellation reason + table; strike for tutor no-show |
| any terminal | — | — | No further transitions. Never delete. |

`COMPLETED`, `CANCELLED`, `EXPIRED` are terminal.

### Active-slot uniqueness

SQL migration:

```sql
CREATE UNIQUE INDEX "Booking_active_tutor_start_key"
ON "Booking" ("tutorId", "startAt")
WHERE "status" IN (
  'PENDING_PAYMENT', 'PAYMENT_SUBMITTED', 'CONFIRMED',
  'COMPLETION_PENDING', 'DISPUTED'
);
```

Creation runs in a transaction that re-checks the slot, then inserts. A `P2002` on this index returns: "Hmm, that slot was just taken — here are the tutor's other available times."

Cancelled/expired bookings free the slot automatically because they leave the index predicate.

## 3. Payment state machine

Statuses: `PENDING`, `SUBMITTED`, `HELD`, `RELEASED`, `REFUND_PENDING`, `PARTIALLY_REFUNDED`, `REFUNDED`, `FAILED`.

| From | Event | To |
|---|---|---|
| — | Booking created | `PENDING` |
| `PENDING` | Student submits trx ID | `SUBMITTED` |
| `PENDING` | Hold expires / student cancels | `FAILED` |
| `SUBMITTED` | Admin confirms | `HELD` |
| `SUBMITTED` | Admin rejects, no money received | `FAILED` |
| `SUBMITTED` | Admin rejects, money received | `REFUND_PENDING` |
| `HELD` | Refund due | `REFUND_PENDING` |
| `HELD` | Partial refund recorded | `PARTIALLY_REFUNDED` |
| `HELD` | Tutor payout marked paid, no refund | `RELEASED` |
| `REFUND_PENDING` | Admin marks refund paid | `REFUNDED` (or `PARTIALLY_REFUNDED` if amount < paid) |
| `PARTIALLY_REFUNDED` | Additional refund completes | `REFUNDED` if total refunded >= amountDue |

`HELD` means "platform has the student's money and owes either a payout or a refund." It does **not** mean the tutor has been paid.

### Payment fields

- `amount` — session fee (gross).
- `amountDue` — amount the student must send by bKash (equals `amount` at launch; kept for future discounts).
- `commission` — `floor(amount * 15 / 100)`.
- `tutorPayout` — `amount - commission` by default; adjusted by cancellation/dispute.
- `refundedAmount` — sum of `SESSION` refunds actually paid (excludes goodwill).
- `senderPhone`, `trxId`, `claimedAmount`, `studentNote` — manual evidence.
- `provider` — `MANUAL` at launch, `BKASH` later.

## 4. Payout state machine

Statuses: `PENDING`, `PAID`, `ON_HOLD`, `CANCELLED`.

- `PENDING` created only when a booking becomes `COMPLETED`, or when a cancellation/no-show rule grants tutor compensation.
- One payout per booking (`bookingId` unique).
- Admin sends bKash manually and marks `PAID` with a transaction ID; this moves the payment to `RELEASED` (unless a refund exists, then `PARTIALLY_REFUNDED`).
- `ON_HOLD` when a dispute/refund is open. `CANCELLED` when no tutor money is owed.
- No payout is created for a full refund, payment rejection, hold expiry, or tutor no-show.

## 5. Refund state machine

Statuses: `PENDING`, `PAID`, `FAILED`.

- `kind`: `SESSION` (part of the cancellation table) or `GOODWILL` (the ৳20 tutor-no-show extra).
- Admin sends bKash manually and marks `PAID` with a transaction ID.
- When a `SESSION` refund is paid: update `Payment.refundedAmount`; set payment to `REFUNDED` when it covers `amountDue`, otherwise `PARTIALLY_REFUNDED`.
- Goodwill refunds do not reduce `amountDue` accounting.
- Multiple partial refunds are allowed, but their sum may not exceed `amountDue` for `SESSION` refunds.

## 6. Cancellation & refund table

Refund basis is `amountDue` (cash the student actually sent). Tutor compensation basis is `sessionFee` (gross). All percentages floor to whole taka.

| Situation | Student refund | Tutor compensation | Platform action |
|---|---|---|---|
| Student cancels `>= 24h` before start | 100% | 0 | Slot freed |
| Student cancels `>= 4h` and `< 24h` | 90% | 0 | Slot freed |
| Student cancels `>= 1h` and `< 4h` | 70% | 10% | Slot freed; admin notified |
| Student cancels `< 1h` | 50% | 30% | Slot freed; strike consideration |
| Student no-show (admin-declared) | 0% | 50% | Student warning |
| Tutor no-show (admin-declared) | 100% + ৳20 goodwill | 0 | Auto `NO_SHOW` strike; admin review |
| Tutor cancels confirmed session | 100% | 0 | Admin decides strike |
| Payment rejected, money received | 100% | 0 | Refund |
| Payment review expired, money received | 100% | 0 | Refund + urgent admin alert |
| Dispute | Admin sets 0–100% | `max(0, tutorPayout - refund)` by default; admin can adjust | Booking `COMPLETED` or `CANCELLED` |

### Rounding examples (220 BDT fee)

| Rule | Refund | Tutor comp | Platform keeps |
|---|---|---|---|
| >= 24h | 220 | 0 | 0 |
| 4–24h | 198 | 0 | 22 |
| 1–4h | 154 | 22 | 44 |
| < 1h | 110 | 66 | 44 |
| Student no-show | 0 | 110 | 110 |
| Tutor no-show | 220 + 20 | 0 | -20 (goodwill cost) |

Commission on a completed 220 BDT session: `floor(220 * 15 / 100) = 33`; tutor payout `187`.

Invariant: `SESSION refund + tutor compensation + platform retained = amountDue` for cancellation rows, except tutor-no-show goodwill which the platform funds.

## 7. PaymentProvider interface

All booking logic calls the service layer, never a gateway directly. The manual provider is the only implementation at launch.

```ts
export interface PaymentProvider {
  readonly id: "manual" | "bkash";

  createCharge(input: {
    bookingId: string;
    paymentId: string;
    amount: number;
    reference: string;
  }): Promise<{
    redirectUrl?: string;
    instructions?: string;
    providerRef?: string;
  }>;

  verifyCharge(input: {
    paymentId: string;
    providerRef: string;
    payload?: unknown;
  }): Promise<{
    status: "paid" | "failed" | "pending";
    paidAmount?: number;
    providerTrxId?: string;
    raw?: unknown;
  }>;

  refund(input: {
    paymentId: string;
    amount: number;
    reason: string;
  }): Promise<{
    status: "pending" | "paid" | "failed";
    providerRef?: string;
  }>;

  disburse(input: {
    payoutId: string;
    amount: number;
    tutorBkashNumber: string;
  }): Promise<{
    status: "pending" | "paid" | "failed";
    providerRef?: string;
  }>;
}
```

Manual provider behavior:
- `createCharge` returns instructions to pay the platform bKash number with the booking code.
- `verifyCharge` is invoked by the admin confirm action with the submitted trx ID.
- `refund` / `disburse` return `pending`; admin marks them paid after sending money.

bKash milestone only adds a provider + callback route + `PaymentEvent` table. It must not change booking transitions.

## 8. Manual payment UX

1. Booking page shows: amount, platform bKash number, booking code (`ITK-XXXXXX`), and "Send money" steps.
2. Student sends exact amount, then submits: sender phone, bKash trx ID, claimed amount, optional note.
3. Page switches to "We're checking your payment — your slot is held for 12 hours." Show deadline.
4. Admin queue shows booking, student, tutor, amount, trx ID, sender phone; confirm/reject.
5. Confirm → booking confirmed, Meet link visible, emails sent.
6. Reject → reason required; if money was received, refund task created.

Student copy on failure: "Your payment didn't go through. Your slot is held for 15 minutes — try again." Never blame the student.

## 9. Admin ops runbook

**Confirm a payment**
- Match sender phone + trx ID + amount against the bKash statement.
- Confirm only the exact amount. If mismatched, reject with a human reason and create a refund if money arrived.
- Confirming sets payment `HELD`; it does not pay the tutor.

**Refund**
- Send bKash to the student's registered phone (verify on support call if changed).
- Mark refund `PAID` with the bKash trx ID. Never mark paid before sending.

**Payout**
- Pay only after booking is `COMPLETED` and payout is `PENDING`.
- Send to the tutor's bKash number from their profile.
- Mark `PAID` with trx ID. This releases the held payment.

**Tutor no-show**
- Verify join logs/chat/reports.
- Mark no-show in admin booking screen. System refunds 100% + 20 goodwill, creates a `NO_SHOW` strike, cancels payout.

**Dispute**
- Review both confirmation timestamps, join logs, chat transcript, and payment.
- Choose full release, full refund, or custom refund. Add a resolution note.
- Partial refund default payout: `max(0, tutorPayout - refund)`.

## 10. Cron rules (`/api/cron/tick`, every 5 min)

All tasks are idempotent and safe to run twice.

1. Expire `PENDING_PAYMENT` where `holdExpiresAt <= now`; set `EXPIRED`, payment `FAILED`.
2. Expire `PAYMENT_SUBMITTED` where `paymentReviewExpiresAt <= now`; set `EXPIRED`, create refund task, alert admin.
3. Move `CONFIRMED` to `COMPLETION_PENDING` where `endAt <= now`.
4. Auto-complete `CONFIRMED`/`COMPLETION_PENDING` where `endAt <= now - 12h` and no open dispute; create payout once.
5. Send T-24h reminder when `startAt - now <= 24h` and `> 2h`.
6. Send T-2h reminder when `startAt - now <= 2h` and `> 0`.
7. Send completion prompts once per booking.
8. Retry failed emails up to 3 attempts.

Email uniqueness uses `EmailLog.dedupeKey` (e.g. `booking:{id}:reminder_24h`). Status changes use `updateMany` with the current status in the `where` clause.

## 11. Test matrix (must exist before launch)

- Commission floor: 150, 220, 350.
- Refund table at exactly 24h, 4h, 1h and just inside each boundary.
- Rounding: odd fees (e.g. 151, 199, 349).
- Booking: two concurrent creates for same tutor/start → one succeeds.
- Booking: cancelled booking frees the slot; expired hold frees the slot.
- Payment: every allowed transition; every illegal transition rejected.
- Completion: both confirm; one confirms + auto-release; dispute blocks auto-release.
- Cron: run twice → no duplicate emails, payouts, or refunds.
- Payout: marking paid sets payment `RELEASED`; partial refund sets `PARTIALLY_REFUNDED`.
