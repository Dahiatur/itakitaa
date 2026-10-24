import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminQueueSearch } from "@/components/admin/AdminQueueSearch";
import { AdminRefundAction } from "@/components/admin/AdminRefundAction";
import { getCurrentUser } from "@/lib/current-user";
import {
  listPendingRefunds,
  listRecentRefunds,
} from "@/server/services/payment-queries";

export const metadata: Metadata = {
  title: "Refund queue",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function AdminRefundsPage(props: {
  searchParams: Promise<{ q?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/refunds");
  if (user.role !== "ADMIN") notFound();

  const q = searchParams.q?.trim() ?? "";
  const [pending, recent] = await Promise.all([
    listPendingRefunds({ q }),
    listRecentRefunds(),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Refunds to send
          </h1>
          <p className="mt-1 text-sm text-muted">
            Send the money by bKash first, then record the real transaction ID
            here. Goodwill is paid as cash and never reduces the session amount.
          </p>
        </div>
        <Link
          href="/admin"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to console
        </Link>
      </div>

      <AdminQueueSearch
        action="/admin/refunds"
        q={q}
        placeholder="Search booking, student, trx ID, or reason"
      />

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Waiting to be sent</h2>
          <span className="pill bg-cream text-muted">
            {pending.length} refund{pending.length === 1 ? "" : "s"}
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            {q
              ? `No pending refunds match “${q}”. Try a booking code, student name, or trx ID.`
              : "No refunds are waiting. Cancellations and rejected payments create them automatically."}
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {pending.map((refund) => (
              <li key={refund.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      ৳{refund.amount}{" "}
                      <span className="text-xs font-semibold text-muted">
                        {refund.kind === "GOODWILL" ? "goodwill" : "session refund"}
                      </span>
                    </p>
                    <p className="text-sm text-muted">
                      {refund.booking.student.name} ·{" "}
                      {refund.booking.tutor.user.name}
                    </p>
                  </div>
                  <Link
                    href={`/admin/payments/${refund.payment.id}`}
                    className="pill bg-accent-soft text-accent"
                  >
                    {refund.booking.code}
                  </Link>
                </div>

                <p className="mt-2 text-sm leading-6 text-muted">
                  {refund.reason}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Requested {dateTime.format(refund.createdAt)} · student paid ৳
                  {refund.payment.amountDue} · already refunded ৳
                  {refund.payment.refundedAmount}
                </p>
                {refund.booking.student.phone ? (
                  <p className="mt-1 text-xs text-muted">
                    Student phone on file: {refund.booking.student.phone}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-muted">
                    No phone on file — verify the refund number on a support call.
                  </p>
                )}

                <AdminRefundAction
                  refundId={refund.id}
                  amount={refund.amount}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {recent.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Recently processed</h2>
          <ul className="mt-3 space-y-2">
            {recent.map((refund) => (
              <li
                key={refund.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {refund.booking.code} · ৳{refund.amount} (
                    {refund.kind.toLowerCase()})
                  </p>
                  <p className="text-xs text-muted">
                    {refund.booking.student.name} ·{" "}
                    {refund.processedAt
                      ? dateTime.format(refund.processedAt)
                      : "—"}
                    {refund.trxId ? ` · ${refund.trxId}` : ""}
                  </p>
                </div>
                <span
                  className={`pill ${
                    refund.status === "PAID"
                      ? "bg-brand-soft text-brand-dark"
                      : "bg-danger-soft text-danger"
                  }`}
                >
                  {refund.status.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
