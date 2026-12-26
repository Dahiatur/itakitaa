import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminPaymentActions } from "@/components/admin/AdminPaymentActions";
import { ReviewTimerBadge } from "@/components/admin/ReviewTimerBadge";
import { adminCan } from "@/lib/admin-permissions";
import { tutorRestriction } from "@/lib/booking";
import { getCurrentUser } from "@/lib/current-user";
import { completionSplit } from "@/lib/money";
import { getPaymentDetail } from "@/server/services/payment-queries";
import { findOtherTrxIdUses } from "@/server/services/trx-id-queries";

export const metadata: Metadata = {
  title: "Review payment",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const statusStyle: Record<string, string> = {
  PENDING: "bg-cream text-muted",
  SUBMITTED: "bg-accent-soft text-accent",
  HELD: "bg-brand-soft text-brand-dark",
  RELEASED: "bg-brand-soft text-brand-dark",
  REFUND_PENDING: "bg-accent-soft text-accent",
  PARTIALLY_REFUNDED: "bg-accent-soft text-accent",
  REFUNDED: "bg-cream text-muted",
  FAILED: "bg-danger-soft text-danger",
};

export default async function AdminPaymentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/admin/payments/${id}`);
  if (!adminCan(user, "payments.manage")) notFound();

  const payment = await getPaymentDetail(id);
  if (!payment) notFound();
  const otherUses = (await findOtherTrxIdUses([payment])).get(payment.id) ?? [];

  const isSubmitted = payment.status === "SUBMITTED";
  const booking = payment.booking;
  const preview = completionSplit(payment.amount, booking.commissionPercent);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            {booking.code}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {booking.student.name} · {booking.tutor.user.name} ·{" "}
            <span
              className={`pill ${statusStyle[payment.status] ?? "bg-cream text-muted"}`}
            >
              {payment.status.replaceAll("_", " ").toLowerCase()}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/bookings/${booking.id}`}
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Booking detail
          </Link>
          <Link
            href="/admin/payments"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Back to queue
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="text-base font-bold">Money</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Session fee</dt>
                <dd className="font-semibold">৳{payment.amount}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Amount due</dt>
                <dd className="font-semibold">৳{payment.amountDue}</dd>
                {payment.amountDue < payment.amount ? (
                  <dd className="text-xs text-muted">
                    ৳{payment.amount - payment.amountDue} referral discount, paid by itakitaa
                  </dd>
                ) : null}
              </div>
              <div>
                <dt className="text-xs text-muted">Commission now</dt>
                <dd className="font-medium">৳{payment.commission}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Payout now</dt>
                <dd className="font-medium">৳{payment.tutorPayout}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Refunded so far</dt>
                <dd className="font-medium">৳{payment.refundedAmount}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Provider</dt>
                <dd className="font-medium">{payment.provider}</dd>
              </div>
            </dl>

            {isSubmitted ? (
              <div className="mt-4 rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
                Confirming will set commission to{" "}
                <strong className="text-ink">৳{preview.commission}</strong> (
                {booking.commissionPercent}% floored
                {booking.cohort ? ", group class rate" : ""}) and the tutor payout to{" "}
                <strong className="text-ink">৳{preview.tutorPayout}</strong>.
              </div>
            ) : null}
          </section>

          <section className="card p-5">
            <h2 className="text-base font-bold">Submitted evidence</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Sender phone</dt>
                <dd className="font-medium">{payment.senderPhone ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Transaction ID</dt>
                <dd className="font-mono font-medium">{payment.trxId ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Claimed amount</dt>
                <dd className="font-medium">
                  {payment.claimedAmount !== null
                    ? `৳${payment.claimedAmount}`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Submitted</dt>
                <dd className="font-medium">
                  {payment.submittedAt
                    ? dateTime.format(payment.submittedAt)
                    : "—"}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-muted">Student note</dt>
                <dd className="whitespace-pre-wrap wrap-anywhere font-medium">
                  {payment.studentNote || "—"}
                </dd>
              </div>
              {payment.rejectionReason ? (
                <div className="col-span-2">
                  <dt className="text-xs text-muted">Rejection reason</dt>
                  <dd className="font-medium text-danger">
                    {payment.rejectionReason}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="card p-5">
            <h2 className="text-base font-bold">Booking</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Status</dt>
                <dd className="font-medium">
                  {booking.status.replaceAll("_", " ").toLowerCase()}
                </dd>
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
                      href={`/admin/cohorts#${booking.cohort.code}`}
                      className="text-brand-dark underline"
                    >
                      {booking.cohort.title}
                    </Link>
                    {booking.cohort.status === "CANCELLED" ? (
                      <span className="block text-xs font-normal text-danger">
                        Cancelled. Reject this payment with money received.
                      </span>
                    ) : null}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Start (Dhaka)</dt>
                <dd className="text-right font-medium">
                  {dateTime.format(booking.startAt)}
                </dd>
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
                  {booking.meetLink || "Not snapshotted yet"}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="space-y-4">
          {isSubmitted ? (
            <div className="card flex items-center justify-between gap-3 p-4 text-sm">
              <span className="text-muted">Review time</span>
              <ReviewTimerBadge
                submittedAt={payment.submittedAt}
                expiresAt={booking.paymentReviewExpiresAt}
              />
            </div>
          ) : null}
          {isSubmitted ? (
            <AdminPaymentActions
              paymentId={payment.id}
              amount={payment.amountDue}
              claimedAmount={payment.claimedAmount}
              otherUses={otherUses.map((use) => use.label)}
              tutorRestriction={tutorRestriction(booking.tutor, new Date())}
            />
          ) : (
            <div className="card p-5 text-sm leading-6 text-muted">
              <h2 className="text-base font-bold text-ink">No decision needed</h2>
              <p className="mt-2">
                This payment is{" "}
                <strong className="text-ink">
                  {payment.status.replaceAll("_", " ").toLowerCase()}
                </strong>
                . Money actions stay in their own queues.
              </p>
            </div>
          )}

          {payment.refunds.length > 0 ? (
            <div className="card p-5 text-sm">
              <h2 className="text-base font-bold">Refunds</h2>
              <ul className="mt-2 space-y-2">
                {payment.refunds.map((refund) => (
                  <li
                    key={refund.id}
                    className="flex items-start justify-between gap-2"
                  >
                    <span>
                      <span className="font-medium">৳{refund.amount}</span>
                      <span className="block text-xs text-muted">
                        {refund.kind.toLowerCase()} · {refund.reason}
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
            </div>
          ) : null}

          {payment.booking.payout ? (
            <div className="card p-5 text-sm">
              <h2 className="text-base font-bold">Payout</h2>
              <p className="mt-2">
                ৳{payment.booking.payout.amount} ·{" "}
                {payment.booking.payout.status.replaceAll("_", " ").toLowerCase()}
              </p>
              <Link
                href="/admin/payouts"
                className="mt-2 inline-block text-sm font-semibold text-brand"
              >
                Open payout queue →
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
