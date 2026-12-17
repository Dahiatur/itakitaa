import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { CancelBookingButton } from "@/components/booking/CancelBookingButton";
import { CancelConfirmedBooking } from "@/components/booking/CancelConfirmedBooking";
import { BookingReviewCard } from "@/components/booking/BookingReviewCard";
import { ChatPanel } from "@/components/booking/ChatPanel";
import { MaterialsPanel } from "@/components/booking/MaterialsPanel";
import { bookingAllowsMaterials } from "@/lib/materials";
import { getMediaUrl } from "@/server/storage";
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
import {
  AUTO_RELEASE_HOURS,
  DISPUTE_REPLY_HOURS,
  DISPUTE_STATEMENTS_PER_PERSON,
  disputeReasonLabel,
} from "@/config/completion";
import { DisputeStatementPanel } from "@/components/booking/DisputeStatementPanel";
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
import { SessionNoteCard } from "@/components/notes/SessionNoteCard";
import { SessionNoteForm } from "@/components/notes/SessionNoteForm";
import { noteWindow } from "@/lib/session-notes";
import {
  getParentContact,
  getSessionNote,
} from "@/server/services/session-note-service";
import {
  listMaterials,
  toMaterialDto,
} from "@/server/services/materials-service";

export const metadata: Metadata = {
  title: "Your booking",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const shortDateTime = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Dhaka",
});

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
  PAYMENT_SUBMITTED: "Payment under review",
  CONFIRMED: "Your session is confirmed",
  COMPLETION_PENDING: "Please confirm your session",
  COMPLETED: "Session completed",
  DISPUTED: "Under review",
  CANCELLED: "Booking cancelled",
  EXPIRED: "Booking expired",
};

const descriptions: Record<string, string> = {
  PENDING_PAYMENT:
    "Send the payment by bKash and submit the transaction ID below. You have not been charged yet.",
  PAYMENT_SUBMITTED:
    "We're verifying your payment. This page will update as soon as it's confirmed.",
  CONFIRMED: "Your payment is confirmed. Your Google Meet link is below.",
  COMPLETION_PENDING:
    "Once both of you confirm the session took place, the tutor will be paid.",
  COMPLETED: "Thank you for learning with itakitaa.",
  DISPUTED:
    "Our team is reviewing this booking. The payment is on hold until the matter is resolved.",
  CANCELLED: "This booking was cancelled.",
  EXPIRED:
    "This booking expired before it was confirmed. Any payment we received will be refunded.",
};

function cancellationCopy(reason: string | null): string | null {
  switch (reason) {
    case "PAYMENT_REVIEW_EXPIRED":
      return "We couldn't verify your payment within 12 hours, so a full refund is being arranged. You don't need to do anything.";
    case "PAYMENT_REJECTED":
      return "We couldn't verify the payment you submitted. If any money reached us, it will be refunded in full.";
    case "HOLD_EXPIRED":
      return "The 15-minute hold expired before payment details were submitted. You have not been charged.";
    case "TUTOR_NO_SHOW":
      return "Your tutor didn't attend this session. You will receive a full refund plus ৳20 from itakitaa.";
    case "STUDENT_NO_SHOW":
      return "This session was marked as a student no-show. Under the refund policy, no refund is due and the tutor is paid for the session.";
    case "TUTOR_CANCELLED":
      return "Your tutor cancelled this session. You will receive a full refund.";
    case "STUDENT_EARLY":
    case "STUDENT_4_24H":
    case "STUDENT_1_4H":
    case "STUDENT_LATE":
      return "You cancelled this session. Your refund below follows the refund policy.";
    case "ADMIN_CANCELLED":
      return "The itakitaa team cancelled this session. You will receive a full refund.";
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
    ? await listChatMessages(booking.id, user.id)
    : [];
  const materials = bookingAllowsMaterials(booking.status)
    ? await listMaterials(booking.id, user)
    : null;
  const pusherClientConfig = getPusherClientConfig();
  const [note, parent] = await Promise.all([
    getSessionNote(booking.id),
    isStudent ? getParentContact(user.id) : Promise.resolve(null),
  ]);
  const notesWindow = noteWindow({ status: booking.status, endAt: booking.endAt, now });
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
              {booking.discountAmount > 0 ? (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">
                      {booking.discountSource === "REFERRAL_REWARD"
                        ? "Invite reward"
                        : "Friend's invite discount"}
                    </dt>
                    <dd className="text-right font-medium text-ballpoint">
                      −৳{booking.discountAmount}
                      {!isStudent ? (
                        <span className="block text-xs font-normal text-muted">
                          Paid by itakitaa. You&apos;re paid on the full fee.
                        </span>
                      ) : null}
                    </dd>
                  </div>
                  {isStudent ? (
                    <div className="flex justify-between gap-4">
                      <dt className="font-semibold">You pay</dt>
                      <dd className="text-right">
                        <Price amount={amountDue} />
                      </dd>
                    </div>
                  ) : null}
                </>
              ) : null}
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
              {isStudent
                ? "Please join a minute or two early. We record when the link is opened so our team can help if anything goes wrong."
                : "Always open the class with this button, not a saved link. If we don't see you open it, your payout waits until the student confirms the class happened."}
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
            Your tutor&apos;s meeting link isn&apos;t available yet. Please
            contact support and we&apos;ll connect you before the session.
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
                    This hold has expired and the slot has been released. You
                    have not been charged.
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
                  {studentFirstName} is holding this time. Payment details are
                  visible only to the student.
                </p>
                <p>
                  If payment isn&apos;t submitted in time, the slot is released
                  automatically.
                </p>
              </div>
            )
          ) : booking.status === "PAYMENT_SUBMITTED" ? (
            <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
              <p>
                We&apos;ve received your payment details.{" "}
                {booking.paymentReviewExpiresAt
                  ? `Your slot is reserved until ${fullDateTime.format(
                      booking.paymentReviewExpiresAt,
                    )} while we verify it.`
                  : `Your slot is reserved for ${PAYMENT_REVIEW_HOURS} hours while we verify it.`}
              </p>
              <p>
                Once it&apos;s confirmed, this page will update and we&apos;ll
                email you. If we can&apos;t verify it in time, you&apos;ll receive
                a full refund.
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
                    session is complete. The tutor is paid afterwards.
                  </p>
                  <p>
                    We only share the meeting link on this page, so please ignore
                    links sent elsewhere.
                  </p>
                </>
              ) : null}
              {booking.status === "COMPLETION_PENDING" ? (
                <p>
                  Your payment is held securely. The tutor is paid once the
                  session is confirmed.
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
                  Your payment remains held by itakitaa. Payouts are paused
                  until our review is complete.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
              {cancelCopy ? <p>{cancelCopy}</p> : null}
              {refunds.sessionPending > 0 || refunds.goodwillPending > 0 ? (
                <p>
                  Refund in progress:{" "}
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
                  . Please check your bKash messages.
                </p>
              ) : null}
              {!cancelCopy &&
              refunds.sessionPending === 0 &&
              refunds.goodwillPending === 0 &&
              refunds.sessionPaid === 0 &&
              refunds.goodwillPaid === 0 ? (
                <p>You were not charged for this booking.</p>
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
            held={booking.status === "COMPLETION_PENDING" && autoReleaseAt <= now}
          />
        ) : null}

        {!isStudent && notesWindow.open ? (
          <SessionNoteForm
            bookingId={booking.id}
            studentFirstName={studentFirstName}
            isGroupClass={Boolean(booking.cohortId)}
            closesAtLabel={fullDateTime.format(notesWindow.closesAt)}
            initial={
              note
                ? {
                    topics: note.topics,
                    progress: note.progress ?? "",
                    homework: note.homework ?? "",
                    nextSteps: note.nextSteps ?? "",
                  }
                : null
            }
          />
        ) : note ? (
          <SessionNoteCard
            note={note}
            tutorName={booking.tutor.user.name}
            parentLink={
              isStudent
                ? parent?.confirmedAt
                  ? "on"
                  : parent?.email
                    ? null
                    : "add"
                : null
            }
          />
        ) : isStudent && notesWindow.open ? (
          <p
            id="notes"
            className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted"
          >
            {tutorFirstName}&apos;s notes on this session will appear here,
            and we&apos;ll email them to you.
          </p>
        ) : null}

        {booking.status === "COMPLETED" && isStudent ? (
          <div id="review" className="scroll-mt-24">
            {booking.review ? (
              <BookingReviewCard review={booking.review} />
            ) : (
              <ReviewForm bookingId={booking.id} />
            )}
          </div>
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
              Payouts are paused while our team reviews the chat and payment
              details. You can continue messaging below, and we&apos;ll email you
              with any updates.
            </p>
            <DisputeStatementPanel
              bookingId={booking.id}
              isOpener={booking.dispute.openedById === user.id}
              replyDueIso={new Date(
                booking.dispute.createdAt.getTime() +
                  DISPUTE_REPLY_HOURS * 3_600_000,
              ).toISOString()}
              mine={booking.dispute.statements
                .filter((s) => s.authorId === user.id)
                .map((s) => ({
                  id: s.id,
                  body: s.body,
                  at: fullDateTime.format(s.createdAt),
                }))}
              limit={DISPUTE_STATEMENTS_PER_PERSON}
            />
          </section>
        ) : null}

        {materials ? (
          <MaterialsPanel
            bookingId={booking.id}
            canUpload={materials.canUpload}
            isGroupClass={Boolean(booking.cohort)}
            initialMaterials={materials.rows.map(toMaterialDto)}
          />
        ) : null}

        {chatAccess.readable ? (
          <ChatPanel
            bookingId={booking.id}
            channelName={chatChannelName(booking.id)}
            currentUserId={user.id}
            viewerRole={isStudent ? "student" : "tutor"}
            otherName={
              isStudent ? booking.tutor.user.name : booking.student.name
            }
            otherPhotoUrl={getMediaUrl(
              isStudent
                ? booking.tutor.user.avatarKey
                : booking.student.avatarKey,
            )}
            contextLine={`${isStudent ? "Tutor" : "Student"} · ${booking.courseName} · ${shortDateTime.format(booking.startAt).replace(/\b(am|pm)\b/, (half) => half.toUpperCase())}`}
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
              Cancelling releases the slot immediately. You have not been
              charged.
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
              This is the refund you&apos;ll receive if you cancel now. The
              amount decreases closer to the session. See the{" "}
              <Link
                href="/policies/refund"
                className="font-semibold text-brand hover:text-brand-dark"
              >
                Refund Policy
              </Link>{" "}
              for details.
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
            {studentFirstName} is holding this time. If payment isn&apos;t
            submitted in time, the slot is released automatically.
          </div>
        ) : null}

        {booking.status === "CONFIRMED" && !isStudent && booking.endAt > now ? (
          <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
            Need to cancel? Please contact support as soon as possible. The
            student will receive a full refund and no payout is made for this
            session.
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
          Please include your booking code when contacting support.
        </p>
      </div>
    </div>
  );
}
