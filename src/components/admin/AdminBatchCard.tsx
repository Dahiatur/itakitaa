import Link from "next/link";
import { Badge } from "@/components/kit";
import { AdminTransferActions } from "@/components/admin/AdminTransferActions";
import { formatBkashNumber, nearsDailyLimit, PAYOUT_HOLD_LABELS } from "@/lib/payouts";
import type { BatchView } from "@/server/services/payout-queries";

const day = new Intl.DateTimeFormat("en-BD", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Asia/Dhaka",
});
const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});
const short = new Intl.DateTimeFormat("en-BD", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Dhaka",
});

export function batchTitle(batch: Pick<BatchView, "cutoffAt" | "scheduled">): string {
  return batch.scheduled
    ? `Week ending ${day.format(new Date(batch.cutoffAt.getTime() - 1))}`
    : `Early batch, ${dateTime.format(batch.cutoffAt)}`;
}

/** One weekly batch: one row per tutor, with send actions on open rows (D081). */
export function AdminBatchCard({ batch, actions }: { batch: BatchView; actions: boolean }) {
  const pending = batch.transfers.filter((t) => t.status === "PENDING");
  return (
    <section className="card mt-3 p-4 sm:p-5" aria-label={batchTitle(batch)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold">{batchTitle(batch)}</h3>
          <p className="mt-0.5 text-small text-muted">
            {batch.totals.count} tutor{batch.totals.count === 1 ? "" : "s"} · ৳{batch.totals.all} in total
            {batch.totals.sent ? ` · ৳${batch.totals.sent} sent` : ""}
            {batch.totals.pending ? ` · ৳${batch.totals.pending} to send` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {batch.completedAt ? <Badge tone="brand">Done</Badge> : <Badge tone="highlight">{pending.length} to send</Badge>}
          <a
            href={`/api/admin/payouts/batches/${batch.id}/csv`}
            className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
          >
            CSV
          </a>
        </div>
      </div>

      {actions && nearsDailyLimit(batch.totals.pending) ? (
        <p className="mt-3 rounded-card border border-rule bg-highlighter-soft px-4 py-3 text-small leading-6">
          This batch is ৳{batch.totals.pending}. That&apos;s close to a personal bKash wallet&apos;s daily send limit,
          so you may need to spread the sends over two days. A row can wait; only mark it once it&apos;s sent.
        </p>
      ) : null}

      <ul className="mt-4 space-y-3">
        {batch.transfers.map((t) => (
          <li key={t.id} className="rounded-card border border-rule bg-paper p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display text-xl font-bold leading-tight">
                  ৳{t.status === "PENDING" ? t.currentAmount : t.amount}
                </p>
                <p className="text-sm font-semibold">{t.tutor.user.name}</p>
                <p className="mt-0.5 font-mono text-sm">{formatBkashNumber(t.toNumber)}</p>
                <p className="text-xs text-muted">Name on bKash: {t.accountName || "not given"}</p>
              </div>
              {t.status === "SENT" ? (
                <Badge tone="brand">Sent</Badge>
              ) : t.status === "FAILED" ? (
                <Badge tone="warning">Not sent</Badge>
              ) : t.needsNameCheck ? (
                <Badge tone="highlight">Check name</Badge>
              ) : null}
            </div>

            {t.status === "PENDING" ? (
              <details className="mt-2 text-small">
                <summary className="cursor-pointer text-muted">
                  {t.payouts.filter((p) => p.status === "PENDING").length} class
                  {t.payouts.filter((p) => p.status === "PENDING").length === 1 ? "" : "es"} in this send
                </summary>
                <ul className="mt-2 space-y-1">
                  {t.payouts.map((p) => (
                    <li key={p.id} className="flex flex-wrap justify-between gap-2">
                      <span className={p.status === "PENDING" ? "" : "text-muted line-through"}>
                        <Link href={`/admin/bookings/${p.booking.id}`} className="font-semibold text-ballpoint">
                          {p.booking.code}
                        </Link>{" "}
                        {p.booking.cohort?.title ?? p.booking.courseName} · {short.format(p.booking.startAt)}
                      </span>
                      <span>৳{p.amount}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <p className="mt-2 text-xs text-muted">
                {t.payoutCount} class{t.payoutCount === 1 ? "" : "es"}
                {t.status === "SENT" && t.sentAt ? ` · sent ${dateTime.format(t.sentAt)}` : ""}
                {t.trxId ? ` · TrxID ${t.trxId}` : ""}
                {t.status === "FAILED" && t.failureReason ? ` · ${t.failureReason}; back to waiting` : ""}
              </p>
            )}

            {t.holdSinceBuilt && !t.numberChangedSinceBuilt ? (
              <p role="alert" className="mt-2 text-small font-semibold text-danger">
                Check before you send: {PAYOUT_HOLD_LABELS[t.holdSinceBuilt].toLowerCase()} since this batch was
                built. If you shouldn&apos;t pay yet, mark it as not sent and it goes back to waiting.
              </p>
            ) : null}

            {actions && t.status === "PENDING" ? (
              <AdminTransferActions
                transferId={t.id}
                amount={t.currentAmount}
                toNumber={t.toNumber}
                accountName={t.accountName}
                needsNameCheck={t.needsNameCheck}
                numberChanged={t.numberChangedSinceBuilt}
                holdLabel={t.holdSinceBuilt ? PAYOUT_HOLD_LABELS[t.holdSinceBuilt] : null}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
