import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminBookingActions } from "@/components/admin/AdminBookingActions";
import { AdminChatTranscript } from "@/components/admin/AdminChatTranscript";
import { AdminMaterials } from "@/components/admin/AdminMaterials";
import { AdminReasonAction } from "@/components/admin/AdminReasonAction";
import { AdminRescheduleForm } from "@/components/admin/AdminRescheduleForm";
import { DateTime } from "luxon";
import { TIMEZONE } from "@/config/booking";
import { disputeReasonLabel } from "@/config/completion";
import { isHeldForCheck } from "@/lib/class-check";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { getAdminChatData } from "@/server/services/chat-service";
import { listMaterials } from "@/server/services/materials-service";
import {
  getAdminBookingDetail,
  type AdminBookingDetail,
} from "@/server/services/payment-queries";

export const metadata: Metadata = {
  title: "Admin booking",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const statusStyle: Record<string, string> = {
  PENDING_PAYMENT: "bg-accent-soft text-accent",
  PAYMENT_SUBMITTED: "bg-accent-soft text-accent",
  CONFIRMED: "bg-brand-soft text-brand-dark",
  COMPLETION_PENDING: "bg-brand-soft text-brand-dark",
  COMPLETED: "bg-brand-soft text-brand-dark",
  DISPUTED: "bg-danger-soft text-danger",
  CANCELLED: "bg-cream text-muted",
  EXPIRED: "bg-cream text-muted",
};

type TimelineEvent = {
  at: Date;
  label: string;
  detail?: string;
  tone?: "brand" | "danger";
};

function bookingTimeline(booking: AdminBookingDetail): TimelineEvent[] {
  const events: TimelineEvent[] = [
    { at: booking.createdAt, label: "Booking created" },
  ];

  if (booking.payment?.submittedAt) {
    events.push({
      at: booking.payment.submittedAt,
      label: "Payment proof submitted",
      detail: booking.payment.trxId
        ? `Trx ID ${booking.payment.trxId}`
        : undefined,
    });
  }

  if (booking.payment?.confirmedAt) {
    events.push({
      at: booking.payment.confirmedAt,
      label: "Payment confirmed, Meet link shared",
    });
  }

  for (const log of booking.joinLogs) {
    events.push({
      at: log.clickedAt,
      label: `${log.role === "STUDENT" ? "Student" : "Tutor"} opened the Meet link`,
      detail: `${log.user.name} · ${log.user.email}`,
    });
  }

  if (booking.studentConfirmedAt) {
    events.push({
      at: booking.studentConfirmedAt,
      label: "Student confirmed the session",
    });
  }

  if (booking.tutorConfirmedAt) {
    events.push({
      at: booking.tutorConfirmedAt,
      label: "Tutor confirmed the session",
    });
  }

  if (booking.dispute) {
    events.push({
      at: booking.dispute.createdAt,
      label: "Concern opened, payout paused",
      detail: disputeReasonLabel(booking.dispute.reason),
      tone: "danger",
    });
  }

  if (booking.completedAt) {
    events.push({
      at: booking.completedAt,
      label: "Booking completed",
      tone: "brand",
    });
  }

  if (booking.cancelledAt) {
    events.push({
      at: booking.cancelledAt,
      label: "Booking cancelled",
      detail: booking.cancellationReason
        ? booking.cancellationReason.replaceAll("_", " ").toLowerCase()
        : undefined,
    });
  }

  for (const refund of booking.refunds) {
    events.push({
      at: refund.createdAt,
      label: `Refund requested · ৳${refund.amount}`,
      detail: refund.reason,
    });

    if (refund.processedAt) {
      events.push({
        at: refund.processedAt,
        label: `Refund ${refund.status.toLowerCase()} · ৳${refund.amount}`,
        detail: refund.trxId ? `Trx ID ${refund.trxId}` : undefined,
      });
    }
  }

  if (booking.payout) {
    events.push({
      at: booking.payout.createdAt,
      label: `Payout created · ৳${booking.payout.amount}`,
    });

    if (booking.payout.paidAt) {
      events.push({
        at: booking.payout.paidAt,
        label: `Payout paid · ৳${booking.payout.amount}`,
        detail: booking.payout.trxId
          ? `Trx ID ${booking.payout.trxId}`
          : undefined,
        tone: "brand",
      });
    }
  }

  if (booking.review) {
    events.push({
      at: booking.review.createdAt,
      label: `Student review · ${booking.review.rating} / 5`,
      detail: booking.review.isHidden ? "Hidden from the public profile" : undefined,
    });
  }

  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export default async function AdminBookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/admin/bookings/${id}`);
  if (!adminCan(user, "bookings.manage")) notFound();

  const booking = await getAdminBookingDetail(id);
  if (!booking) notFound();

  const chat = await getAdminChatData(booking.id);
  const materials = await listMaterials(booking.id, user);
  const timeline = bookingTimeline(booking);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            {booking.code}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {booking.courseName} ·{" "}
            <span
              className={`pill ${statusStyle[booking.status] ?? "bg-cream text-muted"}`}
            >
              {booking.status.replaceAll("_", " ").toLowerCase()}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {booking.payment ? (
            <Link
              href={`/admin/payments/${booking.payment.id}`}
              className="btn-secondary min-h-10 px-3 py-2 text-sm"
            >
              Payment detail
            </Link>
          ) : null}
          <Link
            href={`/admin/audit?entityType=Booking&entityId=${booking.id}`}
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Audit trail
          </Link>
          <Link
            href="/admin/bookings"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            All bookings
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="text-base font-bold">Session</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">When (Dhaka)</dt>
                <dd className="text-right font-medium">
                  {dateTime.format(booking.startAt)}
                  <span className="block text-xs font-normal text-muted">
                    ends {dateTime.format(booking.endAt)}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Fee</dt>
                <dd className="font-medium">৳{booking.sessionFee}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Student</dt>
                <dd className="text-right font-medium">
                  {booking.student.name}
                  <span className="block text-xs font-normal text-muted">
                    {booking.student.email}
                    {booking.student.phone ? ` · ${booking.student.phone}` : ""}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Tutor</dt>
                <dd className="text-right font-medium">
                  {booking.tutor.user.name}
                  <span className="block text-xs font-normal text-muted">
                    {booking.tutor.user.email}
                    {booking.tutor.user.phone ? ` · ${booking.tutor.user.phone}` : ""}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Meet link</dt>
                <dd className="break-all text-right font-medium">
                  {booking.meetLink || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Confirmations</dt>
                <dd className="text-right font-medium">
                  Student:{" "}
                  {booking.studentConfirmedAt
                    ? dateTime.format(booking.studentConfirmedAt)
                    : "not yet"}
                  <span className="block text-xs font-normal text-muted">
                    Tutor:{" "}
                    {booking.tutorConfirmedAt
                      ? dateTime.format(booking.tutorConfirmedAt)
                      : "not yet"}
                  </span>
                </dd>
              </div>
              {booking.cancellationReason ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Cancellation reason</dt>
                  <dd className="text-right font-medium">
                    {booking.cancellationReason.replaceAll("_", " ").toLowerCase()}
                  </dd>
                </div>
              ) : null}
              {booking.cancellationNote ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Note</dt>
                  <dd className="text-right font-medium">
                    {booking.cancellationNote}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Timeline</h2>
              <span className="pill bg-cream text-muted">
                {timeline.length} event{timeline.length === 1 ? "" : "s"}
              </span>
            </div>
            <ol className="mt-3 space-y-3">
              {timeline.map((event, index) => (
                <li key={`${event.at.toISOString()}-${index}`} className="flex gap-3">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      event.tone === "danger"
                        ? "bg-danger"
                        : event.tone === "brand"
                          ? "bg-brand"
                          : "bg-line"
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{event.label}</p>
                    {event.detail ? (
                      <p className="mt-0.5 wrap-break-word text-xs text-muted">
                        {event.detail}
                      </p>
                    ) : null}
                    <time className="mt-0.5 block text-xs text-muted">
                      {dateTime.format(event.at)}
                    </time>
                  </div>
                </li>
              ))}
            </ol>
            {booking.joinLogs.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-line bg-cream/60 px-3 py-2 text-xs leading-5 text-muted">
                No Meet-link clicks recorded. A click only tells us the link was
                opened, not whether either person stayed for the session.
              </p>
            ) : null}
          </section>

          {booking.payment ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Payment</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">Status</dt>
                  <dd className="font-medium">
                    {booking.payment.status.replaceAll("_", " ").toLowerCase()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Amount due</dt>
                  <dd className="font-medium">৳{booking.payment.amountDue}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Commission</dt>
                  <dd className="font-medium">৳{booking.payment.commission}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Tutor payout</dt>
                  <dd className="font-medium">৳{booking.payment.tutorPayout}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Refunded</dt>
                  <dd className="font-medium">৳{booking.payment.refundedAmount}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Trx ID</dt>
                  <dd className="font-mono font-medium">
                    {booking.payment.trxId ?? "—"}
                  </dd>
                </div>
              </dl>
            </section>
          ) : null}

          {booking.refunds.length > 0 ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Refunds</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {booking.refunds.map((refund) => (
                  <li
                    key={refund.id}
                    className="flex items-start justify-between gap-2"
                  >
                    <span>
                      <span className="font-medium">৳{refund.amount}</span>{" "}
                      <span className="text-xs text-muted">
                        {refund.kind.toLowerCase()}
                      </span>
                      <span className="block text-xs text-muted">
                        {refund.reason}
                      </span>
                    </span>
                    <span className="pill bg-cream text-muted">
                      {refund.status.toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                href="/admin/refunds"
                className="mt-3 inline-block text-sm font-semibold text-brand"
              >
                Open refund queue →
              </Link>
            </section>
          ) : null}

          {booking.payout ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Payout</h2>
              <p className="mt-2 text-sm">
                ৳{booking.payout.amount} ·{" "}
                {booking.payout.status.replaceAll("_", " ").toLowerCase()}
              </p>
              <Link
                href="/admin/payouts"
                className="mt-2 inline-block text-sm font-semibold text-brand"
              >
                Open payout queue →
              </Link>
            </section>
          ) : null}

          {booking.dispute ? (
            <section className="card border-danger/30 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">Dispute</h2>
                <span className="pill bg-danger-soft text-danger">
                  {booking.dispute.status.toLowerCase()}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium">
                {disputeReasonLabel(booking.dispute.reason)}
              </p>
              <p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm leading-6 text-muted">
                {booking.dispute.details}
              </p>
              <p className="mt-2 text-xs text-muted">
                Opened by {booking.dispute.openedBy.name} (
                {booking.dispute.openedBy.role.toLowerCase()}) ·{" "}
                {dateTime.format(booking.dispute.createdAt)} · payout{" "}
                {booking.payout ? booking.payout.status.toLowerCase() : "none"}
              </p>
              <Link
                href={
                  booking.dispute.status === "OPEN"
                    ? `/admin/disputes/${booking.dispute.id}`
                    : "/admin/disputes"
                }
                className="mt-3 inline-block text-sm font-semibold text-brand"
              >
                {booking.dispute.status === "OPEN"
                  ? "Review dispute case →"
                  : "Open dispute queue →"}
              </Link>
            </section>
          ) : null}

          <AdminChatTranscript
            messages={chat.messages}
            reports={chat.reports}
          />

          <AdminMaterials bookingId={booking.id} rows={materials.rows} />

          {booking.strikes.length > 0 ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Strikes</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {booking.strikes.map((strike) => (
                  <li key={strike.id}>
                    <span className="pill bg-danger-soft text-danger">
                      {strike.type.replaceAll("_", " ").toLowerCase()}
                    </span>
                    <span className="mt-1 block text-xs text-muted">
                      {strike.reason} · {dateTime.format(strike.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="space-y-4">
          {isHeldForCheck(booking, new Date()) ? (
            <section className="card border-accent/40 p-5">
              <span className="pill bg-accent-soft text-accent">Waiting for a check</span>
              <p className="mt-2 text-sm leading-6 text-muted">
                The tutor never clicked Join during this class and the student
                hasn&apos;t said whether it happened, so the payout is on hold.
                Ask the student (or the tutor for proof), then either mark it as
                happened or record a no-show below.
              </p>
              <div className="mt-3">
                <AdminReasonAction
                  title="The class happened"
                  description="Completes the class and puts the tutor's normal payout in the payouts queue."
                  url={`/api/admin/bookings/${booking.id}/release`}
                  buttonLabel="Release payout"
                  placeholder="How you checked, e.g. student confirmed by phone at 3 pm"
                />
              </div>
            </section>
          ) : null}
          {(booking.status === "CONFIRMED" ||
            booking.status === "COMPLETION_PENDING") ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Reschedule</h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                {booking.cohortId
                  ? "This is a seat in a group class. Move the whole class from the group classes page."
                  : "If the tutor didn't show and the student would rather have a new time than a refund, move the session here."}
              </p>
              <div className="mt-3">
                {booking.cohortId ? (
                  <Link href={`/admin/cohorts/${booking.cohortId}`} className="btn-secondary min-h-10 px-3 py-2 text-sm">
                    Open this group class
                  </Link>
                ) : (
                  <AdminRescheduleForm
                    endpoint={`/api/admin/bookings/${booking.id}/reschedule`}
                    minDate={DateTime.now().setZone(TIMEZONE).toISODate() ?? ""}
                  />
                )}
              </div>
            </section>
          ) : null}
          {booking.status === "CONFIRMED" ||
          booking.status === "COMPLETION_PENDING" ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Someone didn&apos;t turn up?</h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                The no-show decision shows who opened the Meet link and the
                chat side by side, then suggests the outcome under the rules.
              </p>
              <Link
                href={`/admin/bookings/${booking.id}/no-show`}
                className="btn-primary mt-3 min-h-10 px-3 py-2 text-sm"
              >
                Decide a no-show
              </Link>
            </section>
          ) : null}
          {booking.status === "CONFIRMED" ? (
            <AdminBookingActions bookingId={booking.id} />
          ) : booking.status === "COMPLETION_PENDING" ? null : (
            <div className="card p-5 text-sm leading-6 text-muted">
              <h2 className="text-base font-bold text-ink">
                No action available
              </h2>
              <p className="mt-2">
                Cancellation and no-show actions only apply to confirmed
                sessions. This one is{" "}
                <strong className="text-ink">
                  {booking.status.replaceAll("_", " ").toLowerCase()}
                </strong>
                .
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
