import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { DisputeClockBadge } from "@/components/admin/DisputeClockBadge";
import { DISPUTE_REPLY_HOURS, disputeReasonLabel } from "@/config/completion";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { compareDisputeClocks, disputeClock } from "@/lib/disputes";
import { listOpenDisputes } from "@/server/services/dispute-queries";

export const metadata: Metadata = {
  title: "Disputes inbox",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function SideStatus({
  label,
  name,
  wrote,
}: {
  label: string;
  name: string;
  wrote: boolean;
}) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span
        aria-hidden
        className={`size-2 shrink-0 rounded-full ${wrote ? "bg-brand" : "bg-line"}`}
      />
      <span>
        <span className="text-muted">{label}:</span>{" "}
        <span className="font-medium">{name}</span>{" "}
        <span className="text-muted">{wrote ? "gave their side" : "hasn't replied"}</span>
      </span>
    </div>
  );
}

export default async function AdminDisputesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/disputes");
  if (!adminCan(user, "disputes.manage")) notFound();

  const now = new Date();
  const disputes = (await listOpenDisputes())
    .map((dispute) => ({
      dispute,
      clock: disputeClock({
        createdAt: dispute.createdAt,
        open: dispute.status === "OPEN",
        openedById: dispute.openedById,
        statementAuthorIds: dispute.statements.map((s) => s.authorId),
        now,
      }),
    }))
    .sort(compareDisputeClocks);

  const counts = {
    OVERDUE: disputes.filter((d) => d.clock.stage === "OVERDUE").length,
    READY: disputes.filter((d) => d.clock.stage === "READY").length,
    AWAITING_REPLY: disputes.filter((d) => d.clock.stage === "AWAITING_REPLY").length,
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Disputes inbox
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Payouts are paused on these bookings. The other person has{" "}
            {DISPUTE_REPLY_HOURS} hours to give their side, then the case is
            ready to decide.
          </p>
        </div>
        <Link href="/admin" className="btn-secondary min-h-10 px-3 py-2 text-sm">
          Back to console
        </Link>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-danger/30 bg-danger-soft/50 px-2 py-3">
          <dt className="text-xs text-muted">Past deadline</dt>
          <dd className="text-xl font-extrabold">{counts.OVERDUE}</dd>
        </div>
        <div className="rounded-xl border border-line bg-paper px-2 py-3">
          <dt className="text-xs text-muted">Ready to decide</dt>
          <dd className="text-xl font-extrabold">{counts.READY}</dd>
        </div>
        <div className="rounded-xl border border-line bg-paper px-2 py-3">
          <dt className="text-xs text-muted">Waiting for a reply</dt>
          <dd className="text-xl font-extrabold">{counts.AWAITING_REPLY}</dd>
        </div>
      </dl>

      <section className="mt-6">
        {disputes.length === 0 ? (
          <div className="card p-6 text-sm leading-6 text-muted">
            No open disputes. A concern raised from a confirmed or finished
            session appears here and pauses its payout.
          </div>
        ) : (
          <ul className="space-y-3">
            {disputes.map(({ dispute, clock }) => {
              const { booking } = dispute;
              const studentWrote =
                dispute.openedBy.id === booking.student.id ||
                dispute.statements.some((s) => s.role === "STUDENT");
              const tutorWrote =
                dispute.openedBy.id === booking.tutor.user.id ||
                dispute.statements.some((s) => s.role === "TUTOR");
              return (
                <li key={dispute.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="pill bg-danger-soft text-danger">
                        {disputeReasonLabel(dispute.reason)}
                      </span>
                      <p className="mt-2 text-sm font-semibold">
                        {booking.student.name}{" "}
                        <span className="font-normal text-muted">
                          with {booking.tutor.user.name}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {booking.code} · {booking.courseName}
                        {booking.cohortId ? " (group class)" : ""} ·{" "}
                        {dateTime.format(booking.startAt)}
                      </p>
                    </div>
                    <DisputeClockBadge clock={clock} now={now} />
                  </div>

                  <p className="mt-3 line-clamp-3 rounded-xl border border-line bg-cream/60 px-3 py-2.5 text-sm leading-6 whitespace-pre-wrap wrap-break-word">
                    {dispute.details}
                  </p>

                  <div className="mt-3 space-y-1">
                    <SideStatus label="Student" name={booking.student.name} wrote={studentWrote} />
                    <SideStatus label="Tutor" name={booking.tutor.user.name} wrote={tutorWrote} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted">
                      Held ৳{booking.payment?.amountDue ?? 0} · tutor payout if
                      released ৳{booking.payment?.tutorPayout ?? 0}
                    </p>
                    <Link
                      href={`/admin/disputes/${dispute.id}`}
                      className="btn-primary min-h-9 px-3 py-1.5 text-sm"
                    >
                      Open case
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
