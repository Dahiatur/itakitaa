import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminAttendanceEvidence } from "@/components/admin/AdminAttendanceEvidence";
import { AdminChatTranscript } from "@/components/admin/AdminChatTranscript";
import { DisputeClockBadge } from "@/components/admin/DisputeClockBadge";
import { AdminDisputeResolution } from "@/components/admin/AdminDisputeResolution";
import {
  disputeOutcomeLabels,
  disputeReasonLabel,
  type DisputeOutcomeValue,
} from "@/config/completion";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { disputeClock, suggestDisputeTemplate } from "@/lib/disputes";
import { getAttendanceEvidence } from "@/server/services/attendance-queries";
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
  if (!adminCan(user, "disputes.manage")) notFound();

  const dispute = await getDisputeById(id);
  if (!dispute) notFound();

  const booking = await getAdminBookingDetail(dispute.booking.id);
  if (!booking) notFound();

  const now = new Date();
  const [chat, evidence] = await Promise.all([
    getAdminChatData(booking.id),
    getAttendanceEvidence(booking.id, now),
  ]);
  if (!evidence) notFound();
  const open = dispute.status === "OPEN" && booking.status === "DISPUTED";
  const payment = booking.payment;
  const clock = disputeClock({
    createdAt: dispute.createdAt,
    open: dispute.status === "OPEN",
    openedById: dispute.openedById,
    statementAuthorIds: dispute.statements.map((s) => s.authorId),
    now,
  });
  const openerRole =
    dispute.openedById === booking.studentId ? "Student" : "Tutor";
  const otherName =
    dispute.openedById === booking.studentId
      ? booking.tutor.user.name
      : booking.student.name;
  const sides = [
    {
      id: "opening",
      who: `${dispute.openedBy.name} · ${openerRole.toLowerCase()}, opened the case`,
      at: dispute.createdAt,
      body: dispute.details,
      student: openerRole === "Student",
    },
    ...dispute.statements.map((s) => ({
      id: s.id,
      who: `${s.author.name} · ${s.role.toLowerCase()}`,
      at: s.createdAt,
      body: s.body,
      student: s.role === "STUDENT",
    })),
  ];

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
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
            <DisputeClockBadge clock={clock} now={now} />
            {open ? (
              <span>
                Reply due {dateTime.format(clock.replyDueAt)} · decide by{" "}
                {dateTime.format(clock.decideBy)}
              </span>
            ) : null}
          </div>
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
              <h2 className="text-base font-bold">Both sides</h2>
              <span className="pill bg-danger-soft text-danger">
                {dispute.status.toLowerCase()}
              </span>
            </div>
            <ul className="mt-3 space-y-3">
              {sides.map((side) => (
                <li
                  key={side.id}
                  className={`rounded-xl border px-3 py-2.5 ${
                    side.student
                      ? "border-line bg-cream/60 sm:mr-8"
                      : "border-brand/20 bg-brand-soft/40 sm:ml-8"
                  }`}
                >
                  <p className="text-xs font-semibold text-muted">
                    {side.who} · {dateTime.format(side.at)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap wrap-break-word text-sm leading-6">
                    {side.body}
                  </p>
                </li>
              ))}
            </ul>
            {!clock.otherSideReplied && open ? (
              <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2.5 text-sm leading-6 text-muted">
                {otherName} hasn&apos;t given their side yet. They can write it
                on the booking page until {dateTime.format(clock.replyDueAt)};
                after that you can decide without it.
              </p>
            ) : null}
            <p className="mt-3 text-xs text-muted">
              {booking.student.name} with {booking.tutor.user.name} ·{" "}
              {booking.courseName} · session{" "}
              {dateTime.format(booking.startAt)}
            </p>
          </section>

          <AdminAttendanceEvidence
            evidence={evidence}
            startAt={booking.startAt}
            studentName={booking.student.name}
            tutorName={booking.tutor.user.name}
            isGroupSeat={booking.cohortId !== null}
          />

          <section className="card p-5">
            <h2 className="text-base font-bold">Payment and confirmations</h2>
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

          </section>

          <AdminChatTranscript messages={chat.messages} reports={chat.reports} />
        </div>

        <div className="space-y-4">
          {open && payment ? (
            <AdminDisputeResolution
              disputeId={dispute.id}
              amountDue={payment.amountDue}
              tutorPayout={payment.tutorPayout}
              suggestedTemplate={suggestDisputeTemplate(
                dispute.reason,
                evidence.assessment.verdict,
              )}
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
