import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { disputeReasonLabel } from "@/config/completion";
import { getCurrentUser } from "@/lib/current-user";
import { listOpenDisputes } from "@/server/services/dispute-queries";

export const metadata: Metadata = {
  title: "Open disputes",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function AdminDisputesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/disputes");
  if (user.role !== "ADMIN") notFound();

  const disputes = await listOpenDisputes();

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Open disputes
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Payouts are paused on these bookings. Read the transcript, payment,
            and both sides before deciding anything.
          </p>
        </div>
        <Link
          href="/admin"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to console
        </Link>
      </div>

      <div className="mt-5 rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
        Open a case to read the confirmations, Meet-link clicks, chat, and
        payment together. Refunds and payouts only become queues after you close
        the case, so nothing moves from a single click.
      </div>

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Waiting for review</h2>
          <span className="pill bg-cream text-muted">
            {disputes.length} dispute{disputes.length === 1 ? "" : "s"}
          </span>
        </div>

        {disputes.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            No open disputes. A concern raised from a finished booking appears
            here and pauses its payout.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {disputes.map((dispute) => (
              <li key={dispute.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="pill bg-danger-soft text-danger">
                      {disputeReasonLabel(dispute.reason)}
                    </span>
                    <p className="mt-2 text-sm font-semibold">
                      {dispute.booking.student.name}{" "}
                      <span className="font-normal text-muted">
                        with {dispute.booking.tutor.user.name}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {dispute.booking.code} · {dispute.booking.courseName} ·{" "}
                      {dateTime.format(dispute.booking.startAt)} (Dhaka)
                    </p>
                  </div>
                  <span className="pill bg-accent-soft text-accent">
                    {dispute.status.toLowerCase()}
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-line bg-cream/60 px-3 py-2.5 text-sm leading-6">
                  <p className="whitespace-pre-wrap wrap-break-word">
                    {dispute.details}
                  </p>
                </div>

                <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-muted">Raised by</dt>
                    <dd className="wrap-break-word font-medium">
                      {dispute.openedBy.name} ({dispute.openedBy.role.toLowerCase()})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Opened</dt>
                    <dd className="font-medium">
                      {dateTime.format(dispute.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Payment</dt>
                    <dd className="font-medium">
                      {dispute.booking.payment
                        ? `${dispute.booking.payment.status.replaceAll("_", " ").toLowerCase()} · ৳${dispute.booking.payment.amountDue}`
                        : "No payment row"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Payout</dt>
                    <dd className="font-medium">
                      {dispute.booking.payout
                        ? `${dispute.booking.payout.status.replaceAll("_", " ").toLowerCase()} · ৳${dispute.booking.payout.amount}`
                        : "None created"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted">
                    Tutor payout if released: ৳
                    {dispute.booking.payment?.tutorPayout ?? 0}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/admin/disputes/${dispute.id}`}
                      className="btn-primary min-h-9 px-3 py-1.5 text-sm"
                    >
                      Review case
                    </Link>
                    <Link
                      href={`/admin/bookings/${dispute.booking.id}#chat`}
                      className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
                    >
                      Open transcript
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
