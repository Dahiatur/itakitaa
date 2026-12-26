import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminQueueSearch } from "@/components/admin/AdminQueueSearch";
import { AdminRefundSend } from "@/components/admin/AdminRefundSend";
import { CANCELLATION_TERMS_LABEL } from "@/config/payments";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { groupRefundsForSending } from "@/lib/refund-queue";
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

function waitingFor(since: Date, now: Date): string {
  const hours = Math.floor((now.getTime() - since.getTime()) / 3_600_000);
  if (hours < 1) return "under an hour";
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} days`;
}

const SOURCE_NOTE = {
  PAID_FROM: "the number they paid from",
  PROFILE: "the phone on their account (no payment number on file)",
  NONE: "",
} as const;

export default async function AdminRefundsPage(props: {
  searchParams: Promise<{ q?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/refunds");
  if (!adminCan(user, "refunds.manage")) notFound();

  const q = searchParams.q?.trim() ?? "";
  const [pending, recent] = await Promise.all([
    listPendingRefunds({ q }),
    listRecentRefunds(),
  ]);
  const now = new Date();
  const groups = groupRefundsForSending(
    pending.map((refund) => ({
      ...refund,
      senderPhone: refund.payment.senderPhone,
      studentPhone: refund.booking.student.phone,
    })),
  );
  const waitingTotal = groups.reduce((sum, g) => sum + g.total, 0);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Refunds to send
          </h1>
          <p className="mt-1 text-sm text-muted">
            Send each total by bKash, then record the TrxID here. A session
            refund and its goodwill go out together as one transfer.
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

      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-line bg-paper px-2 py-3">
          <dt className="text-xs text-muted">To send</dt>
          <dd className="text-xl font-extrabold">৳{waitingTotal}</dd>
        </div>
        <div className="rounded-xl border border-line bg-paper px-2 py-3">
          <dt className="text-xs text-muted">Students</dt>
          <dd className="text-xl font-extrabold">{groups.length}</dd>
        </div>
        <div className="rounded-xl border border-line bg-paper px-2 py-3">
          <dt className="text-xs text-muted">Oldest waiting</dt>
          <dd className="text-xl font-extrabold">
            {groups[0] ? waitingFor(groups[0].oldestAt, now) : "—"}
          </dd>
        </div>
      </dl>

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Waiting to be sent</h2>
          <span className="pill bg-cream text-muted">
            {groups.length} transfer{groups.length === 1 ? "" : "s"}
          </span>
        </div>

        {groups.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            {q
              ? `No pending refunds match “${q}”. Try a booking code, student name, phone or TrxID.`
              : "No refunds are waiting. Cancellations, no-shows, disputes and rejected payments create them automatically."}
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {groups.map((group) => {
              const first = group.items[0];
              const booking = first.booking;
              const unverified = group.items.some((refund) =>
                refund.reason.startsWith(
                  CANCELLATION_TERMS_LABEL.PAYMENT_REVIEW_EXPIRED,
                ),
              );
              return (
                <li key={group.bookingId} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-2xl font-extrabold tracking-tight">
                        ৳{group.total}
                      </p>
                      <p className="text-sm font-semibold">
                        to {booking.student.name}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Link
                        href={`/admin/bookings/${booking.id}`}
                        className="pill bg-accent-soft text-accent"
                      >
                        {booking.code}
                      </Link>
                      <span className="text-xs text-muted">
                        waiting {waitingFor(group.oldestAt, now)}
                      </span>
                    </div>
                  </div>

                  {unverified ? (
                    <p className="mt-3 rounded-xl border border-danger/30 bg-danger-soft/60 px-3 py-2 text-sm">
                      <strong>This payment was never verified.</strong> Check the
                      bKash statement for the amount that arrived before sending
                      anything.
                    </p>
                  ) : null}

                  {group.sendTo ? (
                    <p className="mt-3 rounded-xl border border-line bg-cream px-3 py-2 text-sm">
                      Send to bKash{" "}
                      <strong className="font-mono text-base">{group.sendTo}</strong>
                      <span className="block text-xs text-muted">
                        {SOURCE_NOTE[group.sendToSource]}
                      </span>
                    </p>
                  ) : (
                    <p className="mt-3 rounded-xl border border-danger/30 bg-danger-soft/60 px-3 py-2 text-sm">
                      No bKash number on file. Ask {booking.student.name} (
                      {booking.student.email}) which number to send to.
                    </p>
                  )}

                  <ul className="mt-3 space-y-1 text-sm">
                    {group.items.map((refund) => (
                      <li
                        key={refund.id}
                        className="flex flex-wrap justify-between gap-2"
                      >
                        <span className="text-muted">
                          {refund.kind === "GOODWILL" ? "Goodwill" : "Session refund"}
                          {": "}
                          {refund.reason}
                        </span>
                        <span className="font-semibold">৳{refund.amount}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted">
                    {booking.courseName} with {booking.tutor.user.name}
                    {booking.cohortId ? " (group class)" : ""} ·{" "}
                    {unverified ? "amount due" : "student paid"} ৳
                    {first.payment.amountDue}
                    {first.payment.trxId ? ` (TrxID ${first.payment.trxId})` : ""}
                    {first.payment.refundedAmount > 0
                      ? ` · already refunded ৳${first.payment.refundedAmount}`
                      : ""}
                    {" · "}requested {dateTime.format(group.oldestAt)}
                  </p>

                  <AdminRefundSend
                    bookingId={group.bookingId}
                    refundIds={group.refundIds}
                    total={group.total}
                    sendTo={group.sendTo}
                  />
                </li>
              );
            })}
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
