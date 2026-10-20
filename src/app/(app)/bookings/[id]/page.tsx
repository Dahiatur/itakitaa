import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { CancelBookingButton } from "@/components/booking/CancelBookingButton";
import { HoldCountdown } from "@/components/booking/HoldCountdown";
import { getCurrentUser } from "@/lib/current-user";
import { holdSecondsRemaining, isHoldExpired } from "@/lib/booking";
import { getBookingForParticipant } from "@/server/services/booking-service";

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
  EXPIRED: "This hold ended",
};

const descriptions: Record<string, string> = {
  PENDING_PAYMENT:
    "The time is reserved while the hold lasts. Payment comes next; nothing has been charged.",
  PAYMENT_SUBMITTED:
    "We received your payment details. A human will check them and update this page.",
  CONFIRMED:
    "Payment is confirmed. Join details arrive by email before the session.",
  COMPLETION_PENDING:
    "Both sides can confirm the session so the tutor can be paid.",
  COMPLETED: "Thanks for learning with itakitaa.",
  DISPUTED:
    "Our team is looking at this booking. Payouts are paused until it's resolved.",
  CANCELLED: "This booking was cancelled. Nothing is owed.",
  EXPIRED:
    "The hold ran out before payment, so the time was released. Nothing was charged.",
};

const statusStyles: Record<string, string> = {
  PENDING_PAYMENT: "bg-accent-soft text-accent",
  PAYMENT_SUBMITTED: "bg-accent-soft text-accent",
  CONFIRMED: "bg-brand-soft text-brand-dark",
  COMPLETION_PENDING: "bg-brand-soft text-brand-dark",
  COMPLETED: "bg-brand-soft text-brand-dark",
  DISPUTED: "bg-danger-soft text-danger",
  CANCELLED: "bg-cream text-muted",
  EXPIRED: "bg-cream text-muted",
};

export default async function BookingDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/bookings/${params.id}`);

  const booking = await getBookingForParticipant(params.id, user.id);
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

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/dashboard"
        className="text-sm font-semibold text-brand hover:text-brand-dark"
      >
        ← Back to dashboard
      </Link>

      <div className="mt-4 space-y-4">
        <header className="card p-5 sm:p-6">
          <span
            className={`pill ${
              statusStyles[booking.status] ?? "bg-cream text-muted"
            }`}
          >
            {booking.status.replaceAll("_", " ").toLowerCase()}
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {headings[booking.status] ?? "Your booking"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            {descriptions[booking.status] ??
              "Here are the details of this booking."}
          </p>

          <dl className="mt-5 space-y-3 border-t border-line pt-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Booking code</dt>
              <dd className="font-mono font-semibold">{booking.code}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Course</dt>
              <dd className="text-right font-medium">{booking.courseName}</dd>
            </div>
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
              <dd className="text-right font-medium">৳{booking.sessionFee}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Length</dt>
              <dd className="text-right font-medium">
                {booking.durationMinutes} minutes
              </dd>
            </div>
          </dl>
        </header>

        {holdActive && booking.holdExpiresAt ? (
          <HoldCountdown
            expiresAtIso={booking.holdExpiresAt.toISOString()}
            initialSeconds={holdSecondsRemaining(booking.holdExpiresAt, now)}
          />
        ) : null}

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-bold">Payment</h2>

          {booking.status === "PENDING_PAYMENT" ? (
            <div className="mt-2 space-y-2 text-sm leading-6 text-muted">
              <p>
                Payment instructions aren&apos;t open yet, so there&apos;s
                nothing to send and nothing has been charged. We&apos;ll never
                ask you to send money to a personal number without an itakitaa
                instruction.
              </p>
              <p>
                If the hold runs out, the time is released automatically and you
                can book again. No money is owed either way.
              </p>
            </div>
          ) : booking.status === "PAYMENT_SUBMITTED" ? (
            <p className="mt-2 text-sm leading-6 text-muted">
              Your payment details are with our team. We&apos;ll update this page
              as soon as they&apos;re checked, and the time stays reserved in the
              meantime.
            </p>
          ) : booking.status === "CONFIRMED" ? (
            <p className="mt-2 text-sm leading-6 text-muted">
              Payment is confirmed. Join details arrive by email before the
              session — we never show the meeting link early.
            </p>
          ) : (
            <p className="mt-2 text-sm leading-6 text-muted">
              Nothing was charged for this booking.
            </p>
          )}

          {booking.payment ? (
            <p className="mt-3 text-xs text-muted">
              Payment status:{" "}
              {booking.payment.status.replaceAll("_", " ").toLowerCase()} · ৳
              {booking.payment.amountDue}
            </p>
          ) : null}
        </section>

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

        {holdActive && !isStudent ? (
          <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
            {studentFirstName} is holding this time. If payment isn&apos;t sent
            in time, it releases automatically and you can be booked again.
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
