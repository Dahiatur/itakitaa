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
  PENDING_PAYMENT: "Your slot is on hold",
  PAYMENT_SUBMITTED: "Got it, we're checking",
  CONFIRMED: "You're booked!",
  COMPLETION_PENDING: "How did it go?",
  COMPLETED: "All done",
  DISPUTED: "We're looking into it",
  CANCELLED: "Booking cancelled",
  EXPIRED: "This hold ran out",
};

const descriptions: Record<string, string> = {
  PENDING_PAYMENT:
    "Send the amount by bKash and paste the transaction ID below. You haven't paid anything yet.",
  PAYMENT_SUBMITTED:
    "We're checking your payment now. This page updates as soon as it's confirmed.",
  CONFIRMED: "Payment confirmed. Your Google Meet link is below.",
  COMPLETION_PENDING:
    "Once you both confirm the session happened, the tutor gets paid.",
  COMPLETED: "Thanks for learning with itakitaa. Hope it helped!",
  DISPUTED:
    "Someone on our team is checking this booking. The payment stays on hold until it's sorted.",
  CANCELLED: "This booking was cancelled.",
  EXPIRED:
    "It ended before it was confirmed. If any money reached us, you'll get it back.",
};

function cancellationCopy(reason: string | null): string | null {
  switch (reason) {
    case "PAYMENT_REVIEW_EXPIRED":
      return "We couldn't check your payment within 12 hours, so we're refunding you in full. You don't need to do anything.";
    case "PAYMENT_REJECTED":
      return "We couldn't match that payment. If any money reached us, we're sending it back.";
    case "HOLD_EXPIRED":
      return "The 15 minutes ran out before you sent the payment details, so you weren't charged.";
    case "TUTOR_NO_SHOW":
      return "Your tutor didn't show up. You get a full refund, plus ৳20 from us for the trouble.";
    case "STUDENT_NO_SHOW":
      return "This session was marked as a no-show on the student's side. Under our refund policy there's no refund, and the tutor is paid for the hour.";
    case "TUTOR_CANCELLED":
      return "Your tutor cancelled, so you get a full refund.";
    case "STUDENT_EARLY":
    case "STUDENT_4_24H":
    case "STUDENT_1_4H":
    case "STUDENT_LATE":
      return "You cancelled this session. Your refund below follows the refund policy.";
    case "ADMIN_CANCELLED":
      return "We cancelled this session on our side, so you get a full refund.";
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
                    ends at {timeOnly.format(booking.endAt)}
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
              Join a minute or two early. We note when the link is opened, which
              helps us sort things out if anything goes wrong.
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
            Your tutor&apos;s Meet link is missing. Message support and
            we&apos;ll get you connected before the session.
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
                    Your 15 minutes ran out, so the slot was released. You
                    weren&apos;t charged.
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
                  {studentFirstName} is holding this time and paying now. Only
                  they can see the bKash details.
                </p>
                <p>
                  If they don&apos;t pay in time, the slot opens up again on its
                  own.
                </p>
              </div>
            )
          ) : booking.status === "PAYMENT_SUBMITTED" ? (
            <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
              <p>
                We&apos;ve got your payment details.{" "}
                {booking.paymentReviewExpiresAt
                  ? `The slot stays yours until ${fullDateTime.format(
                      booking.paymentReviewExpiresAt,
                    )} while we check.`
                  : `The slot stays yours for ${PAYMENT_REVIEW_HOURS} hours while we check.`}
              </p>
              <p>
                Once it checks out, this page updates and we&apos;ll email you.
                If we can&apos;t match it in time, you get a full refund.
              </p>
              {isStudent && booking.payment?.trxId ? (
                <p className="text-xs">
                  You sent transaction{" "}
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
                    Paid and confirmed. We hold the money until the session is
                    done, then pay your tutor.
                  </p>
                  <p>
                    We&apos;ll only ever share the join link here, so ignore
                    anyone sending you a different one.
                  </p>
                </>
              ) : null}
              {booking.status === "COMPLETION_PENDING" ? (
                <p>
                  Your payment is safe with us. The tutor gets paid once the
                  session is confirmed.
                </p>
              ) : null}
              {booking.status === "COMPLETED" ? (
                <p>
                  Session done.{" "}
                  {booking.payout
                    ? `The ৳${booking.payout.amount} tutor payout is ${booking.payout.status
                        .replaceAll("_", " ")
                        .toLowerCase()}.`
                    : "The tutor payout is being prepared."}
                </p>
              ) : null}
              {booking.status === "DISPUTED" ? (
                <p>
                  Your money is still safe with us. Nobody gets paid until
                  we&apos;ve sorted this out.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
              {cancelCopy ? <p>{cancelCopy}</p> : null}
              {refunds.sessionPending > 0 || refunds.goodwillPending > 0 ? (
                <p>
                  Refund on the way:{" "}
                  <strong className="text-ink">
                    ৳{refunds.sessionPending + refunds.goodwillPending}
                  </strong>
                  . We send refunds by bKash.
                </p>
              ) : null}
              {refunds.sessionPaid > 0 || refunds.goodwillPaid > 0 ? (
                <p>
                  Refund sent:{" "}
                  <strong className="text-ink">
                    ৳{refunds.sessionPaid + refunds.goodwillPaid}
                  </strong>
                  . Check your bKash messages.
                </p>
              ) : null}
              {!cancelCopy &&
              refunds.sessionPending === 0 &&
              refunds.goodwillPending === 0 &&
              refunds.sessionPaid === 0 &&
              refunds.goodwillPaid === 0 ? (
                <p>You weren&apos;t charged for this one.</p>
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
              Nobody gets paid while we go through the chat and payment. You
              can keep chatting below, and we&apos;ll email you when there&apos;s
              news.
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
              Cancel the hold and the slot goes back up right away. You
              haven&apos;t paid anything.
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
              Here&apos;s what you&apos;d get back if you cancel right now. It
              changes the closer you get to the session. Full rules in the{" "}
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
            {studentFirstName} is holding this time. If they don&apos;t pay in
            time, the slot opens up again on its own.
          </div>
        ) : null}

        {booking.status === "CONFIRMED" && !isStudent && booking.endAt > now ? (
          <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
            Need to cancel? Message support as soon as you can. The student gets
            a full refund, and you won&apos;t be paid for this one.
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
          Contacting support? Mention your booking code.
        </p>
      </div>
    </div>
  );
}
