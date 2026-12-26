import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminBatchCard, batchTitle } from "@/components/admin/AdminBatchCard";
import { AdminBuildBatchButton } from "@/components/admin/AdminBuildBatchButton";
import { AdminPayoutAction } from "@/components/admin/AdminPayoutAction";
import { AdminQueueSearch } from "@/components/admin/AdminQueueSearch";
import { Badge } from "@/components/kit";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { PAYOUT_HOLD_LABELS, formatBkashNumber, nextPayoutDay } from "@/lib/payouts";
import {
  listOpenBatches,
  listRecentBatches,
  listWaitingPayouts,
} from "@/server/services/payout-queries";

export const metadata: Metadata = {
  title: "Payouts",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});
const day = new Intl.DateTimeFormat("en-BD", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Asia/Dhaka",
});

/** Weekly payout batches, what's waiting, and why anything is held (D081). */
export default async function AdminPayoutsPage(props: {
  searchParams: Promise<{ q?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/payouts");
  if (!adminCan(user, "payouts.manage")) notFound();

  const now = new Date();
  const q = searchParams.q?.trim() ?? "";
  const [open, waiting, recent] = await Promise.all([
    listOpenBatches(),
    listWaitingPayouts({ now, q }),
    listRecentBatches(8),
  ]);
  const ready = waiting.filter((w) => w.hold === null);
  const held = waiting.filter((w) => w.hold !== null);
  const readyTotal = ready.reduce((s, w) => s + w.amount, 0);
  const done = recent.filter((b) => b.completedAt);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Payouts</h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Tutors are paid once a week. After Saturday ends, every waiting payout goes into a batch: one bKash Send
            Money per tutor, one TrxID each.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {adminCan(user, "finance.view") ? (
            <Link href="/admin/finance" className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Finance
            </Link>
          ) : null}
          <Link href="/admin" className="btn-secondary min-h-10 px-3 py-2 text-sm">
            Back to console
          </Link>
        </div>
      </div>

      <section className="mt-6" aria-labelledby="to-send-heading">
        <h2 id="to-send-heading" className="text-lg font-bold">To send</h2>
        {open.length === 0 ? (
          <div className="card mt-3 p-5 text-sm leading-6 text-muted">
            No batch is open. The next one is built on {day.format(nextPayoutDay(now))}.
          </div>
        ) : (
          open.map((batch) => <AdminBatchCard key={batch.id} batch={batch} actions />)
        )}
      </section>

      <section className="mt-8" aria-labelledby="waiting-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="waiting-heading" className="text-lg font-bold">Waiting for the next batch</h2>
            <p className="mt-0.5 text-small text-muted">
              {ready.length} ready (৳{readyTotal}) · {held.length} on hold. Next batch: {day.format(nextPayoutDay(now))}.
            </p>
          </div>
          <AdminBuildBatchButton ready={ready.length} total={readyTotal} />
        </div>

        <AdminQueueSearch action="/admin/payouts" q={q} placeholder="Search booking, tutor or bKash number" />

        {waiting.length === 0 ? (
          <div className="card mt-3 p-5 text-sm leading-6 text-muted">
            {q ? `No waiting payouts match “${q}”.` : "Nothing is waiting. Finished classes add payouts here."}
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {[...held, ...ready].map((payout) => (
              <li key={payout.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold">৳{payout.amount}</p>
                    <p className="text-sm text-muted">
                      {payout.tutor.name} · {payout.booking.cohort?.title ?? payout.booking.courseName}
                    </p>
                  </div>
                  <Link
                    href={`/admin/bookings/${payout.booking.id}`}
                    className="pill bg-brand-soft text-brand-dark"
                  >
                    {payout.booking.code}
                  </Link>
                </div>
                <p className="mt-2 text-xs text-muted">
                  Student: {payout.booking.student.name} · class {dateTime.format(payout.booking.startAt)} · payout
                  created {dateTime.format(payout.createdAt)}
                  {payout.tutor.payoutNumber ? ` · bKash ${formatBkashNumber(payout.tutor.payoutNumber)}` : ""}
                </p>
                {payout.notes ? <p className="mt-1 text-xs text-muted">{payout.notes}</p> : null}
                {payout.hold ? (
                  <p className="mt-2">
                    <Badge tone="warning">
                      {PAYOUT_HOLD_LABELS[payout.hold]}
                      {payout.tutor.holdEndsAt ? `, until ${dateTime.format(payout.tutor.holdEndsAt)}` : ""}
                    </Badge>
                  </p>
                ) : (
                  <p className="mt-2">
                    <Badge tone="brand">Ready for the next batch</Badge>
                  </p>
                )}
                {payout.hold !== "NO_NUMBER" ? (
                  <AdminPayoutAction
                    payoutId={payout.id}
                    amount={payout.amount}
                    toNumber={payout.tutor.payoutNumber}
                    holdLabel={payout.hold ? PAYOUT_HOLD_LABELS[payout.hold] : null}
                  />
                ) : (
                  <p className="mt-2 text-xs text-muted">
                    The tutor has been emailed to add their bKash number. It appears on their dashboard too.
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {done.length > 0 ? (
        <section className="mt-8" aria-labelledby="past-heading">
          <h2 id="past-heading" className="text-lg font-bold">Past batches</h2>
          <ul className="mt-3 space-y-2">
            {done.map((batch) => (
              <li key={batch.id}>
                <Link
                  href={`/admin/payouts/batches/${batch.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-rule bg-paper px-4 py-3 text-sm hover:bg-panel"
                >
                  <span>
                    <span className="font-semibold">
                      {batchTitle(batch)}
                    </span>
                    <span className="block text-xs text-muted">
                      {batch.transfers} tutor{batch.transfers === 1 ? "" : "s"} · ৳{batch.sent} sent
                      {batch.failed ? ` · ${batch.failed} not sent` : ""}
                    </span>
                  </span>
                  <span className="text-small font-semibold text-ballpoint">Open</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
