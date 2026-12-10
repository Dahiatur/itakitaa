import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminChatTranscript } from "@/components/admin/AdminChatTranscript";
import { AdminDisputeResolution } from "@/components/admin/AdminDisputeResolution";
import {
  disputeOutcomeLabels,
  disputeReasonLabel,
  type DisputeOutcomeValue,
} from "@/config/completion";
import { getCurrentUser } from "@/lib/current-user";
import { getAdminChatData } from "@/server/services/chat-service";
import { getDisputeById } from "@/server/services/dispute-queries";
import { getAdminBookingDetail } from "@/server/services/payment-queries";

export const metadata: Metadata = {
  title: "Dispute case",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function AdminDisputeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/admin/disputes/${id}`);
  if (user.role !== "ADMIN") notFound();

  const dispute = await getDisputeById(id);
  if (!dispute) notFound();

  const booking = await getAdminBookingDetail(dispute.booking.id);
  if (!booking) notFound();

  const chat = await getAdminChatData(booking.id);
  const open = dispute.status === "OPEN" && booking.status === "DISPUTED";
  const payment = booking.payment;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-danger-soft text-danger">Dispute</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            {booking.code}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {disputeReasonLabel(dispute.reason)} · opened{" "}
            {dateTime.format(dispute.createdAt)} by {dispute.openedBy.name} (
            {dispute.openedBy.role.toLowerCase()})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/bookings/${booking.id}`}
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Full booking
          </Link>
          <Link
            href={`/admin/audit?entityType=Dispute&entityId=${dispute.id}`}
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Audit trail
          </Link>
          <Link
            href="/admin/disputes"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Dispute queue
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <section className="card border-danger/30 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">The concern</h2>
              <span className="pill bg-danger-soft text-danger">
                {dispute.status.toLowerCase()}
              </span>
            </div>
            <p className="mt-3 whitespace-pre-wrap wrap-break-word text-sm leading-6">
              {dispute.details}
            </p>
            <p className="mt-3 text-xs text-muted">
              {booking.student.name} with {booking.tutor.user.name} ·{" "}
              {booking.courseName} · session{" "}
              {dateTime.format(booking.startAt)} (Dhaka)
            </p>
          </section>

          <section className="card p-5">
            <h2 className="text-base font-bold">Evidence</h2>
            <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Payment</dt>
                <dd className="font-medium">
                  {payment
                    ? `${payment.status.replaceAll("_", " ").toLowerCase()} · ৳${payment.amountDue}`
                    : "No payment row"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Normal tutor payout</dt>
                <dd className="font-medium">
                  {payment ? `৳${payment.tutorPayout}` : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Student confirmation</dt>
                <dd className="font-medium">
                  {booking.studentConfirmedAt
                    ? dateTime.format(booking.studentConfirmedAt)
                    : "not yet"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Tutor confirmation</dt>
                <dd className="font-medium">
                  {booking.tutorConfirmedAt
                    ? dateTime.format(booking.tutorConfirmedAt)
                    : "not yet"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Meet link</dt>
                <dd className="break-all font-medium">
                  {booking.meetLink || "not saved"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Payout row</dt>
                <dd className="font-medium">
                  {booking.payout
                    ? `${booking.payout.status.toLowerCase()} · ৳${booking.payout.amount}`
                    : "none created"}
                </dd>
              </div>
            </dl>

            <h3 className="mt-5 text-sm font-semibold">Meet-link clicks</h3>
            {booking.joinLogs.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-line bg-cream/60 px-3 py-3 text-sm leading-6 text-muted">
                No clicks recorded. This does not prove attendance either way —
                ask both people what happened before deciding.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm">
                {booking.joinLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
                  >
                    <span>
                      <strong>{log.user.name}</strong>{" "}
                      <span className="text-muted">
                        ({log.role.toLowerCase()}) opened the link
                      </span>
                    </span>
                    <span className="text-xs text-muted">
                      {dateTime.format(log.clickedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs leading-5 text-muted">
              A click only records that the saved Meet link was opened. It does
              not prove the session happened or how long anyone stayed.
            </p>
          </section>

          <AdminChatTranscript messages={chat.messages} reports={chat.reports} />
        </div>

        <div className="space-y-4">
          {open && payment ? (
            <AdminDisputeResolution
              disputeId={dispute.id}
              amountDue={payment.amountDue}
              tutorPayout={payment.tutorPayout}
            />
          ) : (
            <section className="card p-5">
              <h2 className="text-base font-bold">Resolution</h2>
              {dispute.status === "RESOLVED" ? (
                <>
                  <div className="mt-3 rounded-xl border border-brand/20 bg-brand-soft/50 px-3 py-2.5 text-sm">
                    <p className="font-semibold">
                      {dispute.outcome
                        ? disputeOutcomeLabels[
                            dispute.outcome as DisputeOutcomeValue
                          ]
                        : "Dispute closed"}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Refund ৳{dispute.refundAmount ?? 0} · payout ৳
                      {dispute.payoutAmount ?? 0}
                    </p>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap wrap-break-word text-sm leading-6">
                    {dispute.resolutionNote}
                  </p>
                  <p className="mt-2 text-xs text-muted">
                    Closed{" "}
                    {dispute.resolvedAt
                      ? dateTime.format(dispute.resolvedAt)
                      : "—"}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm leading-6 text-muted">
                  This case can&apos;t be resolved from here because the booking
                  or payment is no longer in the expected state. Open the full
                  booking for the current picture.
                </p>
              )}
            </section>
          )}

          <div className="card p-5 text-sm leading-6 text-muted">
            <h2 className="text-base font-bold text-ink">How the money moves</h2>
            <p className="mt-2">
              A full release pays the tutor their normal payout. A full refund
              returns everything the student paid. Partial outcomes split the
              held money, and any refund or payout waits in its own queue until
              bKash is actually sent.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
