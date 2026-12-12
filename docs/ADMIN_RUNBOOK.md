# Admin runbook

Operational guide for the itakitaa admin console. Every action below runs
through a guarded service; none of it requires SQL. Use `/admin/audit` to review
what happened afterwards.

## Access and accounts

- Admin accounts are created with `npm run seed:admin` (reads `ADMIN_EMAIL`), not
  through signup. Set the password through the normal reset flow.
- Never share an admin account. If an admin leaves, ban or restore the account
  from `/admin/users/[id]` and rotate `NEXTAUTH_SECRET` if credentials may have
  leaked.
- A signed-in non-admin gets HTTP 403 on `/admin`. A signed-out visitor is sent
  to login. Every admin API still checks the role server-side.

## Daily routine (10–15 minutes)

1. Open `/admin`. Read the red alerts first, then the queue counts.
2. Clear tutor verifications first: a tutor cannot be booked until approved.
3. Confirm submitted payments next. Students are waiting on a held slot.
4. Send pending refunds and payouts, recording the real bKash transaction ID.
5. Read open disputes, reports, and flags. Safety before money if both are open.
6. Scan low-rated reviews and restricted accounts.
7. Confirm the cron ran (see the cron section).
8. Check `/api/health` if anything felt slow.

## Tutor verification

1. Open `/admin/tutors` and then the profile.
2. Read the bio, courses, rate, Meet link, photo, and demo video. The readiness
   checklist must be all green; approval re-checks it.
3. Reject only with a specific, kind reason. The tutor sees it and can resubmit.
4. Approve only when the profile is complete and the person looks genuine.
   Approval sends an email and writes `TUTOR_APPROVED`.
5. A tutor who edits after approval must go through review again by design.

## Payments

### Confirm

1. Open `/admin/payments/[id]`.
2. Compare the bKash sender number, transaction ID, and amount with the bKash
   statement. The app recomputes the exact amount, 15% commission, and tutor
   payout; the student's claimed amount is evidence only.
3. Confirm. This sets the booking to `CONFIRMED`, holds the money, snapshots the
   Meet link, emails both people, and writes an audit row.
4. A second confirm is idempotent and sends no second email. If the app says the
   booking is no longer waiting, stop and inspect the timeline.

Each payment shows its review clock. When the 12 hours run out the cron
expires the booking and queues a full refund, so work the red rows first.

If the page says the TrxID is already on another record, one bKash transfer is
being claimed twice. Reject unless the statement shows a separate payment; the
"separate payment" tick is recorded in the audit log.

### Confirm a batch from the bKash statement (D061)

1. Export the statement from the bKash app or portal as CSV for the last day or
   two. `docs/samples/bkash-statement-example.csv` shows a layout that works.
2. Open `/admin/payments/statement` and choose the file. If the columns are
   not recognised, pick the transaction ID and amount columns by hand.
3. Check the *Ready to confirm* list, untick anything you doubt, and confirm.
   Open each payment under *Need a look* and decide it by hand.
4. *Money in with no booking* lists statement money nobody has claimed. Ask the
   sender before refunding it.

### Reject

1. Require a written reason.
2. If no money arrived: the booking expires and the payment fails. Nothing is
   refunded.
3. If money arrived: the booking expires, the payment moves to refund pending,
   and a full session refund is queued. Never leave received money unaccounted
   for.
4. Send the refund from `/admin/refunds` with the real bKash transaction ID.

## Cancellations and no-shows

- Student cancellation uses the ladder: 100% at 24h+, 90% at 4–24h, 70% at
  1–4h, 50% under 1h. Tutor compensation is 0/0/10/30% of the session fee.
- Tutor cancel: 100% refund, no payout. Consider a strike.
- Tutor no-show: 100% refund + ৳20 platform goodwill, no payout, and a `NO_SHOW`
  strike.
- Student no-show: no refund, 50% tutor compensation, and a strike.
- Decide no-shows from the booking, chat, and Meet-link evidence. A join click is
  evidence, not proof of attendance.
- Cancelling or marking a no-show queues refunds/payouts; it never sends bKash
  money directly.

## Refunds and payouts

1. Open `/admin/refunds` or `/admin/payouts`.
2. Send the money in bKash first. Then record the real transaction ID.
3. Refunds update `refundedAmount` from session refunds only and never exceed
   `amountDue`. Goodwill is cash and separate.
4. A payout can only be paid from `PENDING`; paying it releases the held payment
   unless session refunds exist.
5. If you paid the wrong amount, do not edit or delete the row. Record the
   correction in a note, use the normal queue, and escalate.

## Disputes

1. `/admin/disputes` lists open cases. Open the case page.
2. Read everything: booking status, payment split, existing refunds/payouts,
   Meet-link join evidence, the full chat, reports, and both notes.
3. Choose one outcome:
   - `RELEASE_FULL` — tutor gets the full payout, no refund.
   - `RELEASE_PARTIAL` — both a payout and a refund; the split must not exceed
     `amountDue`.
   - `REFUND_FULL` — full refund, no payout.
   - `REFUND_PARTIAL` — a refund between ৳1 and `amountDue - ৳1`, no payout.
4. Resolution queues the money in the normal refund/payout queues. It does not
   send bKash money. Finish the money step there.
5. Resolution is one-way. A second resolution is refused. If you made a mistake,
   escalate; do not try to edit the dispute row.

## Keyword flags

- Flags are advisory and can be false positives, including a legitimate bKash
  refund conversation. Read the message and the transcript.
- Resolve or dismiss with a required note. A strike is a separate, explicit
  choice. A flag alone never punishes anyone.
- Never punish on the keyword alone.

## Safety reports

1. `/admin/reports` shows the category, both people, the note, and the booking.
2. Read the transcript before deciding.
3. Resolve with a note; optionally add a strike; optionally suspend (1–365 days)
   or ban the reported account in the same decision.
4. Dismiss with a note when the report does not hold up.
5. A report against an admin is blocked by the admin-target guard. Escalate
   outside the app if needed.
6. If someone may be in immediate danger, contact the appropriate authority
   first. The app is not an emergency service.

## Reviews

- One student review per completed booking. Admin can hide or unhide with a
  reason; hidden reviews disappear from the public profile and aggregate
  immediately.
- Low ratings are a list, not a punishment. Read context before acting.
- Never hide a review because it is negative. Hide it for abuse, personal data,
  or content unrelated to the session.

## Accounts

- `/admin/users` searches by name, email, or phone; `/admin/users/[id]` shows
  bookings, payments, disputes, reports, flags, strikes, join evidence, and audit
  history.
- Manual strikes need a type and reason. A tutor warning creates a `WARNING`
  strike and sends one email.
- Suspend for 1–365 days or ban with a reason. Restore only after the reason is
  resolved. Every action writes an audit row and invalidates older sessions.
- Never moderate yourself or another admin.

## Settings

- `/admin/settings` holds the rules you can change without a code release:
  commission rates, the group class seat limit, sample content and SMS login
  codes. Every change needs a reason and is written to the audit log.
- Commission changes apply to bookings and classes created after the change.
  Existing ones keep the rate they were made with.
- Turn **Sample tutors and classes** off before launch: while it is on, real
  tutors, classes and reviews are hidden from the public.
- **SMS login codes** can only be turned on in production once a real SMS
  provider (BulkSMSBD) is configured. Turning it on signs every student out
  once, so they log in again with a code.
- To undo a change, open History under the setting and use Revert.
- The cancellation ladder, no-show rules, goodwill and payment review time are
  in the published policies, so they change with the policy text in a code
  update, not here.

## Design

- `/admin/design` changes the site's look: brand, highlighter and dark band
  colours, how rounded corners are, the announcement bar above the header,
  the home headline, and which home sections show.
- Nothing goes live until you add a short reason and press **Publish**. The preview on the right (on
  a phone, at the top) shows the draft. **Discard** drops the draft.
- A colour that would make text hard to read is refused, and the ratio is
  shown under the colour. Pick a darker brand colour or a lighter highlighter.
- Announcement links must start with `/` (a page on the site) or `https://`.
- To go back, use **Set everything back to the original design**, then
  Publish. Every published change is in the audit log and under
  "Recent design changes".

## Audit

- `/admin/audit` is read-only and append-only. Filter by actor, action, entity
  type, or entity ID; 50 rows per page.
- There is no edit or delete route for audit, payments, refunds, payouts,
  messages, reports, reviews, or disputes. Use status fields.

## Cron

`GET /api/cron/tick` runs, in order: unpaid-hold expiry, payment-review expiry,
auto-release, completion prompts, T-24h/T-2h reminders, review requests, and
failed-email retries. Every task is idempotent.

Manual check:

```bash
curl -i -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/tick
```

Run it twice. The second run must add no payout, refund, or new email. A delayed
sweep never sells a held slot twice.

If cron stops:

1. Run the endpoint manually with the real secret.
2. Check Vercel cron logs or the external scheduler.
3. Remember Hobby cannot run a 5-minute cron; use Pro or an external scheduler.
4. Do not disable hold expiry or reminders in the database.

## Incidents

| Symptom | First check | Safe action |
|---|---|---|
| Pages are slow or 500 | `/api/health`, Vercel logs | Restart is not available on Vercel; promote the previous deployment if the new one is bad |
| Login says wrong password for everyone | Database connection, Prisma error in logs | Fix `DATABASE_URL`; do not reset passwords |
| No verification or reset email | Resend dashboard, domain verification, `EMAIL_PROVIDER` | Fix Resend; console email is refused in production |
| Photos/videos broken | `R2_PUBLIC_BASE_URL`, bucket CORS, CSP | Fix R2/public host; local storage is refused in production |
| Chat not live | Pusher keys and private-channel auth | Leave polling running while you fix Pusher |
| Double-booked slot | Active-booking unique index, timeline | Keep the later booking's money held; resolve with a refund/compensation decision and document it |
| Refund or payout paid twice | Money queues and audit | Escalate immediately; do not delete rows; record the correction |
| Suspected data loss or breach | Supabase backups, recent deploys, audit | SEV1: pause risky writes, preserve evidence, follow `docs/BACKUP_AND_RECOVERY.md` |
| Database restore needed | Latest dump and Supabase backup window | Restore into a scratch database first, verify, then cut over; never restore over production |

## Do not

- Do not run `seed:dev` against production.
- Do not edit booking, payment, refund, payout, review, message, report, flag, or
  audit rows directly in SQL.
- Do not send money outside bKash without a written exception.
- Do not reveal a student's identity or chat to a tutor, or vice versa, outside a
  support or safety need.
- Do not treat a keyword flag, a low rating, or a Meet-link click as proof of
  wrongdoing or attendance.
