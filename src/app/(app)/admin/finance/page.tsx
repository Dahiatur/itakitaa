import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import {
  formatRangeParam,
  getFinanceReport,
  parseFinanceRange,
  rangeLastDay,
} from "@/server/services/finance-service";

export const metadata: Metadata = { title: "Finance", robots: { index: false } };
export const dynamic = "force-dynamic";

const taka = (n: number) => `${n < 0 ? "−" : ""}৳${Math.abs(n).toLocaleString("en-IN")}`;

function Figure({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-card border border-rule bg-paper p-4">
      <dt className="text-small text-muted">{label}</dt>
      <dd className="mt-1 font-display text-[1.6rem] font-bold leading-none tabular-nums">{taka(value)}</dd>
      <dd className="mt-1.5 text-xs leading-5 text-muted">{note}</dd>
    </div>
  );
}

/** Money in taka, by week or month, with CSV for the accountant (D081). */
export default async function AdminFinancePage(props: {
  searchParams: Promise<{ from?: string; to?: string; group?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/finance");
  if (!adminCan(user, "finance.view")) notFound();

  const range = parseFinanceRange(searchParams);
  const report = await getFinanceReport(range);
  const from = formatRangeParam(range.from);
  const to = formatRangeParam(rangeLastDay(range));
  const { totals, now } = report;
  const commissionAfterDiscounts = totals.commissionOnCompleted;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Finance</h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Every figure is in taka and Dhaka time, from the same records as the payment, refund and payout queues.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/payouts" className="btn-secondary min-h-10 px-3 py-2 text-sm">
            Payouts
          </Link>
          <Link href="/admin" className="btn-secondary min-h-10 px-3 py-2 text-sm">
            Back to console
          </Link>
        </div>
      </div>

      <section className="card mt-6 p-4 sm:p-5" aria-labelledby="now-heading">
        <h2 id="now-heading" className="text-lg font-bold">Right now</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Figure
            label="Held for classes not finished"
            value={now.heldForUnfinished}
            note="Confirmed payments whose class hasn't completed."
          />
          <Figure
            label="Owed to tutors"
            value={now.owedToTutors}
            note={
              now.inOpenBatches
                ? `${taka(now.inOpenBatches)} of it is in this week's batch.`
                : "Payouts waiting for the next batch."
            }
          />
          <Figure label="Refunds to send" value={now.refundsToSend} note="Refunds and goodwill not sent yet." />
          <Figure
            label="itakitaa's money"
            value={now.itakitaaShare}
            note="Commission kept, after referral discounts and goodwill."
          />
        </dl>
        <p
          className={`mt-4 rounded-card border px-4 py-3 text-small leading-6 ${
            now.balanced ? "border-rule bg-panel" : "border-margin bg-margin-soft text-margin-text"
          }`}
          role="status"
        >
          <strong>Check:</strong> since launch, money received minus everything sent back out is{" "}
          <strong>{taka(now.shouldHold)}</strong>. That should be in the itakitaa bKash account (less bKash fees) and
          equals held {taka(now.heldForUnfinished)} + owed {taka(now.owedToTutors)} + refunds{" "}
          {taka(now.refundsToSend)} + itakitaa&apos;s {taka(now.itakitaaShare)}.
          {now.balanced
            ? " It adds up."
            : " itakitaa's share is below zero, so something was paid out twice or recorded wrong. Check the ledger CSV."}
        </p>
      </section>

      <section className="mt-6" aria-labelledby="period-heading">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <h2 id="period-heading" className="text-lg font-bold">
            {from} to {to}
          </h2>
          <form className="flex flex-wrap items-end gap-2" method="get">
            <label className="text-small">
              <span className="mb-1 block font-semibold">From</span>
              <input type="date" name="from" defaultValue={from} className="field min-h-10 py-1.5" />
            </label>
            <label className="text-small">
              <span className="mb-1 block font-semibold">To</span>
              <input type="date" name="to" defaultValue={to} className="field min-h-10 py-1.5" />
            </label>
            <label className="text-small">
              <span className="mb-1 block font-semibold">By</span>
              <select name="group" defaultValue={range.grouping} className="field min-h-10 py-1.5">
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </label>
            <button type="submit" className="btn-primary min-h-10 px-4 py-2 text-sm">
              Show
            </button>
          </form>
        </div>

        <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Figure
            label="Money received"
            value={totals.received}
            note={`${totals.receivedCount} payment${totals.receivedCount === 1 ? "" : "s"} confirmed, what students actually sent.`}
          />
          <Figure label="Paid to tutors" value={totals.paidToTutors} note="Payouts marked sent." />
          <Figure label="Refunds paid" value={totals.refundsPaid} note="Refunds and goodwill sent back." />
          <Figure
            label="Referral discounts"
            value={totals.referralDiscounts}
            note="Funded by itakitaa on payments received."
          />
          <Figure
            label="Commission on completed classes"
            value={commissionAfterDiscounts}
            note={`${totals.completedClasses} class${totals.completedClasses === 1 ? "" : "es"} completed, less referral discounts.`}
          />
        </dl>

        <div className="mt-4 overflow-x-auto rounded-card border border-rule bg-paper">
          <table className="w-full min-w-[40rem] text-left text-sm tabular-nums">
            <thead className="border-b border-rule bg-panel text-small text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  {range.grouping === "month" ? "Month" : "Week"}
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Received</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">To tutors</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Refunds</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Discounts</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Commission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {report.buckets.map((b) => (
                <tr key={b.start.toISOString()}>
                  <th scope="row" className="px-3 py-2 font-medium">{b.label}</th>
                  <td className="px-3 py-2 text-right">{taka(b.received)}</td>
                  <td className="px-3 py-2 text-right">{taka(b.paidToTutors)}</td>
                  <td className="px-3 py-2 text-right">{taka(b.refundsPaid)}</td>
                  <td className="px-3 py-2 text-right">{taka(b.referralDiscounts)}</td>
                  <td className="px-3 py-2 text-right">{taka(b.commissionOnCompleted)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card mt-6 p-4 sm:p-5" aria-labelledby="downloads-heading">
        <h2 id="downloads-heading" className="text-lg font-bold">Downloads</h2>
        <p className="mt-1 text-small leading-6 text-muted">
          CSV files open in Excel and Google Sheets. They hold names and phone numbers, so each download is recorded
          in the audit log.
        </p>
        <ul className="mt-3 space-y-2 text-sm">
          <li>
            <a
              href={`/api/admin/finance/ledger?from=${from}&to=${to}`}
              className="font-semibold text-ballpoint hover:text-ballpoint-dark"
            >
              Ledger, {from} to {to}
            </a>
            <span className="text-muted">: every payment in, refund out and payout out, with TrxIDs. For your accountant.</span>
          </li>
          <li>
            <Link href="/admin/payouts" className="font-semibold text-ballpoint hover:text-ballpoint-dark">
              Payout batches
            </Link>
            <span className="text-muted">: each batch has its own CSV, one line per tutor.</span>
          </li>
          <li>
            <Link href="/admin/tutors" className="font-semibold text-ballpoint hover:text-ballpoint-dark">
              Tutor statements
            </Link>
            <span className="text-muted">: open a tutor and use &ldquo;Download statement&rdquo;.</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
