import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { CancelBookingButton } from "@/components/booking/CancelBookingButton";
import { CancelConfirmedBooking } from "@/components/booking/CancelConfirmedBooking";
import { BookingReviewCard } from "@/components/booking/BookingReviewCard";
import { ChatPanel } from "@/components/booking/ChatPanel";
import { CompletionPanel } from "@/components/booking/CompletionPanel";
import { HoldCountdown } from "@/components/booking/HoldCountdown";
import { PaymentInstructions } from "@/components/booking/PaymentInstructions";
import { ReviewForm } from "@/components/booking/ReviewForm";
import { ArrowLeft, Check, VideoCamera } from "@phosphor-icons/react/dist/ssr";
import { Badge, Price } from "@/components/kit";
import { HOLD_MINUTES } from "@/config/booking";
import {
  BOOKING_PROGRESS_STEPS,
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_TONE,
  bookingProgressStep,
  type DashboardBookingStatus,
} from "@/lib/dashboard";
import { AUTO_RELEASE_HOURS, disputeReasonLabel } from "@/config/completion";
import { PAYMENT_REVIEW_HOURS } from "@/config/payments";
import { getCurrentUser } from "@/lib/current-user";
import { getPusherClientConfig, getSupportWhatsapp } from "@/lib/env";
import { holdSecondsRemaining, isHoldExpired } from "@/lib/booking";
import { chatChannelName, getChatAccess } from "@/lib/chat";
import {
  cancellationRuleLabel,
  computeCancellationAmounts,
  refundTotals,
  studentCancellationTerms,
} from "@/lib/money";
import { getManualPaymentInstructions } from "@/server/payments/provider";
import { getBookingForParticipant } from "@/server/services/booking-service";
import { listChatMessages } from "@/server/services/chat-service";

export const metadata: Metadata = {
  title: "Your booking",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const fullDateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const timeOnly = new Intl.DateTimeFormat("en-BD", {
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const headings: Record<string, string> = {
  PENDING_PAYMENT: "Your time is held",
  PAYMENT_SUBMITTED: "We're checking your payment",
  CONFIRMED: "Your session is confirmed",
  COMPLETION_PENDING: "This session has finished",
  COMPLETED: "Session complete",
  DISPUTED: "A question is open",
  CANCELLED: "Booking cancelled",
  EXPIRED: "This booking ended",
};

const descriptions: Record<string, string> = {
  PENDING_PAYMENT:
    "Send the exact amount by bKash, then submit the transaction ID. Nothing has been charged yet.",
  PAYMENT_SUBMITTED:
    "We received your payment details. A human will check them and update this page.",
  CONFIRMED:
    "Payment is confirmed and held safely by itakitaa. Your Meet link is below.",
  COMPLETION_PENDING:
    "Both sides can confirm the session so the tutor can be paid.",
  COMPLETED: "Thanks for learning with itakitaa.",
  DISPUTED:
    "Our team is looking at this booking. Payouts are paused until it's resolved.",
  CANCELLED: "This booking was cancelled.",
  EXPIRED:
    "This booking ended before it could be confirmed. Any money received is refunded.",
};

function cancellationCopy(reason: string | null): string | null {
  switch (reason) {
    case "PAYMENT_REVIEW_EXPIRED":
      return "Our 12-hour review window ended before we could verify the payment. A full refund is being arranged — you don't need to do anything.";
    case "PAYMENT_REJECTED":
      return "We couldn't confirm the payment that was submitted. If money reached us, a full refund is being arranged.";
    case "HOLD_EXPIRED":
      return "The 15-minute hold ran out before payment details were submitted. Nothing was charged.";
    case "TUTOR_NO_SHOW":
      return "The tutor didn't join this session. You get a full refund plus ৳20 goodwill from itakitaa.";
    case "STUDENT_NO_SHOW":
      return "This session was marked as a student no-show. Under the cancellation policy, no refund is due and the tutor is paid as for a completed session.";
    case "TUTOR_CANCELLED":
      return "The tutor cancelled this confirmed session. You get a full refund and the tutor isn't paid.";
    case "STUDENT_EARLY":
    case "STUDENT_4_24H":
    case "STUDENT_1_4H":
    case "STUDENT_LATE":
      return "You cancelled this confirmed session. The refund shown below follows the cancellation policy.";
    case "ADMIN_CANCELLED":
      return "The itakitaa team cancelled this session. You get a full refund.";
    default:
      return null;
  }
}

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/bookings/${id}`);

  const booking = await getBookingForParticipant(id, user.id);
  if (!booking) notFound();

  const isStudent = booking.student.id === user.id;
  const tutorFirstName =
    booking.tutor.user.name.split(/\s+/)[0] || booking.tutor.user.name;
  const studentFirstName =
    booking.student.name.split(/\s+/)[0] || booking.student.name;
  const now = new Date();
  const holdActive =
    booking.status === "PENDING_PAYMENT" &&
    !isHoldExpired(booking.holdExpiresAt, now);
  const amountDue = booking.payment?.amountDue ?? booking.sessionFee;
  const refunds = refundTotals(booking.refunds);

  const instructions =
    booking.status === "PENDING_PAYMENT" && isStudent
      ? getManualPaymentInstructions({
          amount: amountDue,
          reference: booking.code,
        })
      : null;

  const cancellationQuote =
    booking.status === "CONFIRMED" && isStudent && booking.endAt > now
      ? (() => {
          const terms = studentCancellationTerms(booking.startAt, now);
          const amounts = computeCancellationAmounts({
            amountDue,
            sessionFee: booking.sessionFee,
            terms,
          });
          return {
            ...amounts,
            label: cancellationRuleLabel(terms),
          };
        })()
      : null;

  const completionAvailable =
    (booking.status === "CONFIRMED" ||
      booking.status === "COMPLETION_PENDING") &&
    booking.endAt <= now;
  const initiallyConfirmed = isStudent
    ? Boolean(booking.studentConfirmedAt)
    : Boolean(booking.tutorConfirmedAt);
  const autoReleaseAt = new Date(
    booking.endAt.getTime() + AUTO_RELEASE_HOURS * 60 * 60 * 1000,
  );

  const meetLinkVisible =
    ["CONFIRMED", "COMPLETION_PENDING", "COMPLETED", "DISPUTED"].includes(
      booking.status,
    ) && Boolean(booking.meetLink);
  const cancelCopy = cancellationCopy(booking.cancellationReason);
  const chatAccess = getChatAccess(
    {
      status: booking.status,
      endAt: booking.endAt,
      completedAt: booking.completedAt,
      cancelledAt: booking.cancelledAt,
    },
    now,
  );
  const chatMessages = chatAccess.readable
    ? await listChatMessages(booking.id)
    : [];
  const pusherClientConfig = getPusherClientConfig();
  const progressStep =
    holdActive || booking.status !== "PENDING_PAYMENT"
      ? bookingProgressStep(booking.status)
      : null;

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/dashboard"
        className="flex min-h-11 w-fit items-center gap-1.5 text-small font-semibold text-ballpoint hover:text-ballpoint-dark"
      >
        <ArrowLeft aria-hidden weight="bold" className="size-4" />
        Back to dashboard
      </Link>

      <div className="mt-2 space-y-4">
        <header className="overflow-hidden rounded-[1.25rem] border border-rule bg-paper shadow-card">
          <div className="ruled px-5 pb-5 pt-5 sm:px-6">
            <Badge
              tone={
                BOOKING_STATUS_TONE[booking.status as DashboardBookingStatus] ??
                "neutral"
              }
            >
              {BOOKING_STATUS_LABEL[booking.status as DashboardBookingStatus] ??
                booking.status.replaceAll("_", " ").toLowerCase()}
            </Badge>
            <h1 className="mt-2 text-[1.75rem] font-bold motion-safe:animate-[reveal-up_500ms_var(--ease-out)_both] sm:text-[2.25rem]">
              {headings[booking.status] ?? "Your booking"}
            </h1>
            <p className="mt-1 text-muted">
              {descriptions[booking.status] ??
                "Here are the details of this booking."}
            </p>
            {progressStep !== null ? (
              <ol
                className="mt-5 grid grid-cols-4 gap-1.5"
                aria-label="Booking progress"
              >
                {BOOKING_PROGRESS_STEPS.map((label, i) => {
                  const done = i < progressStep;
                  const current = i === progressStep;
                  return (
                    <li key={label} aria-current={current ? "step" : undefined}>
                      <span
                        className={`block h-1.5 rounded-full ${
                          done
                            ? "bg-ballpoint"
                            : current
                              ? "bg-highlighter"
                              : "bg-rule"
                        }`}
                      />
                      <span
                        className={`mt-1.5 flex items-center gap-1 text-[0.8125rem] font-semibold ${
                          done || current ? "text-ink" : "text-muted"
                        }`}
                      >
                        {done ? (
                          <Check
                            aria-hidden
                            weight="bold"
                            className="size-3.5 text-ballpoint"
                          />
                        ) : null}
                        {label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : null}
          </div>
          <div className="px-5 pb-5 sm:px-6">
            <dl className="space-y-3 border-t border-rule pt-4 text-small">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Booking code</dt>
                <dd className="font-mono font-semibold">{booking.code}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Course</dt>
                <dd className="text-right font-medium">{booking.courseName}</dd>
              </div>
              {booking.cohort ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Group class</dt>
                  <dd className="text-right font-medium">
                    <Link
                      href={`/classes/${booking.cohort.code}`}
                      className="text-brand hover:text-brand-dark"
                    >
                      {booking.cohort.title}
                    </Link>
                    <span className="block text-xs font-normal text-muted">
                      One seat · everyone shares the same Meet
                    </span>
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">When</dt>
                <dd className="text-right font-medium">
                  {fullDateTime.format(booking.startAt)}
                  <span className="block text-xs font-normal text-muted">
                    Dhaka time · ends {timeOnly.format(booking.endAt)}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">
                  {isStudent ? "Tutor" : "Student"}
                </dt>
                <dd className="text-right font-medium">
                  {isStudent ? (
                    <Link
                      href={`/tutors/${booking.tutor.slug}`}
                      className="text-brand hover:text-brand-dark"
                    >
                      {booking.tutor.user.name}
                    </Link>
                  ) : (
                    booking.student.name
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Session fee</dt>
                <dd className="text-right">
                  <Price amount={booking.sessionFee} />
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Length</dt>
                <dd className="text-right font-medium">
                  {booking.durationMinutes} minutes
                </dd>
              </div>
            </dl>
          </div>
        </header>

        {meetLinkVisible ? (
          <section className="rounded-[1.25rem] bg-ink p-5 text-white sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-title font-bold">
              <VideoCamera
                aria-hidden
                weight="bold"
                className="size-6 text-highlighter"
              />
              Your Google Meet link
            </h2>
            <p className="mt-1 text-small leading-6 text-white/70">
              This is the link your tutor saved for this session. Join a minute
              early. We record that the link was opened so support can help if
              something goes wrong.
            </p>
            <a
              href={`/api/bookings/${booking.id}/join`}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-card bg-highlighter px-5 font-semibold text-ink transition-transform active:scale-[0.97] sm:w-auto"
            >
              Open Google Meet
            </a>
            <p className="mt-2 break-all font-mono text-xs text-white/55">
              {booking.meetLink}
            </p>
          </section>
        ) : null}

        {booking.status === "CONFIRMED" && !booking.meetLink ? (
          <div className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm leading-6">
            Your tutor&apos;s meeting link isn&apos;t on file. Please contact
            support and we&apos;ll connect you before the session.
          </div>
        ) : null}

        {holdActive && booking.holdExpiresAt ? (
          <HoldCountdown
            expiresAtIso={booking.holdExpiresAt.toISOString()}
            initialSeconds={holdSecondsRemaining(booking.holdExpiresAt, now)}
          />
        ) : null}

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-bold">Payment</h2>

          {booking.status === "PENDING_PAYMENT" ? (
            isStudent ? (
              holdActive && instructions ? (
                <div className="mt-3">
                  <PaymentInstructions
                    bookingId={booking.id}
                    amount={amountDue}
                    bookingCode={booking.code}
                    platformBkashNumber={instructions.number}
                    steps={instructions.steps}
                    reviewHours={PAYMENT_REVIEW_HOURS}
                    holdExpiresAtIso={
                      booking.holdExpiresAt?.toISOString() ??
                      new Date(
                        now.getTime() + HOLD_MINUTES * 60_000,
                      ).toISOString()
                    }
                    supportWhatsapp={getSupportWhatsapp()}
                  />
                </div>
              ) : (
                <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
                  <p>
                    This hold has ended, so the time was released. Nothing has
                    been charged. Book another slot when you&apos;re ready.
                  </p>
                  <Link
                    href={`/tutors/${booking.tutor.slug}`}
                    className="btn-primary mt-1 w-full sm:w-auto"
                  >
                    Book another time with {tutorFirstName}
                  </Link>
                </div>
              )
            ) : (
              <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
                <p>
                  {studentFirstName} is holding this time. Payment instructions
                  and the bKash details are visible only to the student.
                </p>
                <p>
                  If payment isn&apos;t submitted in time, the time releases
                  automatically and you can be booked again.
                </p>
              </div>
            )
          ) : booking.status === "PAYMENT_SUBMITTED" ? (
            <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
              <p>
                Your payment details are with our team.{" "}
                {booking.paymentReviewExpiresAt
                  ? `Your slot is reserved until ${fullDateTime.format(
                      booking.paymentReviewExpiresAt,
                    )} (Dhaka time).`
                  : `Your slot is reserved for ${PAYMENT_REVIEW_HOURS} hours.`}
              </p>
              <p>
                We&apos;ll confirm the exact amount and update this page. If we
                can&apos;t verify it in time, a refund is arranged automatically
                and you&apos;ll be emailed.
              </p>
              {isStudent && booking.payment?.trxId ? (
                <p className="text-xs">
                  You submitted transaction{" "}
                  <strong className="font-mono">{booking.payment.trxId}</strong>
                  {booking.payment.claimedAmount
                    ? ` for ৳${booking.payment.claimedAmount}`
                    : ""}
                  .
                </p>
              ) : null}
            </div>
          ) : [
              "CONFIRMED",
              "COMPLETION_PENDING",
              "COMPLETED",
              "DISPUTED",
            ].includes(booking.status) ? (
            <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
              {booking.status === "CONFIRMED" ? (
                <>
                  <p>
                    Your payment is confirmed and held by itakitaa until the
                    session is done. The tutor is paid after completion.
                  </p>
                  <p>
                    The Meet link above is the only place we&apos;ll share join
                    details.
                  </p>
                </>
              ) : null}
              {booking.status === "COMPLETION_PENDING" ? (
                <p>
                  Payment is confirmed and held safely. The tutor is paid after
                  completion.
                </p>
              ) : null}
              {booking.status === "COMPLETED" ? (
                <p>
                  This session is complete.{" "}
                  {booking.payout
                    ? `The ৳${booking.payout.amount} tutor payout is ${booking.payout.status
                        .replaceAll("_", " ")
                        .toLowerCase()}.`
                    : "The tutor payout is being prepared."}
                </p>
              ) : null}
              {booking.status === "DISPUTED" ? (
                <p>
                  Your payment is still held safely by itakitaa. Payouts are
                  paused while a person reviews this booking.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
              {cancelCopy ? <p>{cancelCopy}</p> : null}
              {refunds.sessionPending > 0 || refunds.goodwillPending > 0 ? (
                <p>
                  Refund being arranged:{" "}
                  <strong className="text-ink">
                    ৳{refunds.sessionPending + refunds.goodwillPending}
                  </strong>
                  . Our team sends refunds by bKash and records the transaction.
                </p>
              ) : null}
              {refunds.sessionPaid > 0 || refunds.goodwillPaid > 0 ? (
                <p>
                  Refund sent:{" "}
                  <strong className="text-ink">
                    ৳{refunds.sessionPaid + refunds.goodwillPaid}
                  </strong>
                  . Check your bKash messages for the transaction.
                </p>
              ) : null}
              {!cancelCopy &&
              refunds.sessionPending === 0 &&
              refunds.goodwillPending === 0 &&
              refunds.sessionPaid === 0 &&
              refunds.goodwillPaid === 0 ? (
                <p>Nothing was charged for this booking.</p>
              ) : null}
            </div>
          )}

          {booking.payment ? (
            <p className="mt-3 text-xs text-muted">
              Payment status:{" "}
              {booking.payment.status.replaceAll("_", " ").toLowerCase()} · ৳
              {booking.payment.amountDue}
            </p>
          ) : null}

          <p className="mt-3 text-xs leading-5 text-muted">
            Money is held by itakitaa until the session is settled.
            Cancellations and refunds follow the{" "}
            <Link
              href="/policies/refund"
              className="font-semibold text-brand hover:text-brand-dark"
            >
              Refund Policy
            </Link>{" "}
            and{" "}
            <Link
              href="/policies/terms"
              className="font-semibold text-brand hover:text-brand-dark"
            >
              Terms
            </Link>
            .
          </p>
        </section>

        {completionAvailable ? (
          <CompletionPanel
            bookingId={booking.id}
            isStudent={isStudent}
            otherName={
              isStudent ? booking.tutor.user.name : booking.student.name
            }
            autoReleaseAtIso={autoReleaseAt.toISOString()}
            initiallyConfirmed={initiallyConfirmed}
          />
        ) : null}

        {booking.status === "COMPLETED" && isStudent ? (
          booking.review ? (
            <BookingReviewCard review={booking.review} />
          ) : (
            <ReviewForm bookingId={booking.id} />
          )
        ) : null}

        {booking.status === "DISPUTED" && booking.dispute ? (
          <section className="card border-danger/30 p-5 sm:p-6">
            <h2 className="text-base font-bold">A concern is with our team</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {booking.dispute.openedById === user.id
                ? "You raised a concern"
                : "A concern was raised"}{" "}
              on {fullDateTime.format(booking.dispute.createdAt)} about:{" "}
              <strong className="text-ink">
                {disputeReasonLabel(booking.dispute.reason)}
              </strong>
              .
            </p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Payouts are paused while a person reads the chat and payment
              details. You can keep messaging in the chat below, and we&apos;ll
              email you when there&apos;s an update.
            </p>
          </section>
        ) : null}

        {chatAccess.readable ? (
          <ChatPanel
            bookingId={booking.id}
            channelName={chatChannelName(booking.id)}
            currentUserId={user.id}
            otherName={
              isStudent ? booking.tutor.user.name : booking.student.name
            }
            initialMessages={chatMessages}
            initialWritable={chatAccess.writable}
            closedAtIso={chatAccess.closedAt?.toISOString() ?? null}
            pusher={pusherClientConfig}
          />
        ) : null}

        {holdActive && isStudent ? (
          <section className="card p-5 sm:p-6">
            <h2 className="text-base font-bold">Changed your mind?</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Cancelling releases the time right away. Nothing has been charged.
            </p>
            <div className="mt-3">
              <CancelBookingButton bookingId={booking.id} />
            </div>
          </section>
        ) : null}

        {cancellationQuote ? (
          <section className="card p-5 sm:p-6">
            <h2 className="text-base font-bold">Cancel this session</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              This is the exact split if you cancel now. The server recalculates
              it when you confirm. The full rules are in the{" "}
              <Link
                href="/policies/refund"
                className="font-semibold text-brand hover:text-brand-dark"
              >
                Refund Policy
              </Link>
              .
            </p>
            <div className="mt-3">
              <CancelConfirmedBooking
                bookingId={booking.id}
                ruleLabel={cancellationQuote.label}
                refundAmount={cancellationQuote.refundAmount}
                goodwill={cancellationQuote.goodwill}
                tutorCompensation={cancellationQuote.tutorCompensation}
                platformRetained={cancellationQuote.platformRetained}
              />
            </div>
          </section>
        ) : null}

        {holdActive && !isStudent ? (
          <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
            {studentFirstName} is holding this time. If payment isn&apos;t sent
            in time, it releases automatically and you can be booked again.
          </div>
        ) : null}

        {booking.status === "CONFIRMED" && !isStudent && booking.endAt > now ? (
          <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
            Need to cancel? Contact support as soon as you can. The student gets
            a full refund and no payout is created for a tutor cancellation.
          </div>
        ) : null}

        {booking.status === "EXPIRED" || booking.status === "CANCELLED" ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href={`/tutors/${booking.tutor.slug}`}
              className="btn-primary"
            >
              Book another time with {tutorFirstName}
            </Link>
            <Link href="/search" className="btn-secondary">
              Find another tutor
            </Link>
          </div>
        ) : null}

        <p className="text-center text-xs leading-5 text-muted">
          Keep your booking code handy when you contact support.
        </p>
      </div>
    </div>
  );
}
