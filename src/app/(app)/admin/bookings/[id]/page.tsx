import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminBookingActions } from "@/components/admin/AdminBookingActions";
import { getCurrentUser } from "@/lib/current-user";
import { getAdminBookingDetail } from "@/server/services/payment-queries";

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

export default async function AdminBookingDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/admin/bookings/${params.id}`);
  if (user.role !== "ADMIN") notFound();

  const booking = await getAdminBookingDetail(params.id);
  if (!booking) notFound();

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
            href="/admin/payments"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Payment queue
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
          {booking.status === "CONFIRMED" ? (
            <AdminBookingActions bookingId={booking.id} />
          ) : (
            <div className="card p-5 text-sm leading-6 text-muted">
              <h2 className="text-base font-bold text-ink">
                No action available
              </h2>
              <p className="mt-2">
                Cancellation and no-show actions only apply to confirmed
                bookings. This one is{" "}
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
