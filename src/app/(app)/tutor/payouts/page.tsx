import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { Badge } from "@/components/kit";
import { PayoutNumberForm } from "@/components/payouts/PayoutNumberForm";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/db";
import { PAYOUT_HOLD_LABELS, formatBkashNumber, maskBkashNumber } from "@/lib/payouts";
import { getPayoutAccount } from "@/server/services/payout-account-service";
import { getTutorPayoutSummary } from "@/server/services/payout-queries";

export const metadata: Metadata = { title: "Payouts", robots: { index: false } };
export const dynamic = "force-dynamic";

const dayFormat = new Intl.DateTimeFormat("en-BD", {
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

/** The tutor's payout number, what's coming next, and what was paid (D081). */
export default async function TutorPayoutsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/tutor/payouts");
  if (user.role !== "TUTOR") notFound();

  const tutor = await prisma.tutorProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!tutor) redirect("/tutor/profile");

  const now = new Date();
  const [account, summary] = await Promise.all([
    getPayoutAccount(tutor.id, { now }),
    getTutorPayoutSummary(tutor.id, { now }),
  ]);
  const hasNumber = Boolean(account.number && account.confirmedAt);
  const coming = summary.inBatch.amount + summary.waiting.amount;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Tutor</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Payouts</h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            We pay every Sunday, for classes finished by Saturday night, to the bKash number you confirm here.
          </p>
        </div>
        <Link href="/dashboard" className="btn-secondary min-h-10 px-3 py-2 text-sm">
          Dashboard
        </Link>
      </div>

      <section className="card mt-6 p-5" aria-labelledby="next-heading">
        <h2 id="next-heading" className="text-lg font-bold">Next payout</h2>
        {coming === 0 ? (
          <p className="mt-2 text-sm leading-6 text-muted">
            Nothing waiting right now. Earnings from finished classes show up here.
          </p>
        ) : (
          <>
            <p className="mt-2 font-display text-[2rem] font-bold leading-none">৳{coming}</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              {summary.inBatch.count > 0
                ? `৳${summary.inBatch.amount} for ${summary.inBatch.count} class${summary.inBatch.count === 1 ? "" : "es"} is being sent now.`
                : null}{" "}
              {summary.waiting.count > 0
                ? `৳${summary.waiting.amount} for ${summary.waiting.count} class${summary.waiting.count === 1 ? "" : "es"} goes out on ${dayFormat.format(summary.nextPayoutDay)}.`
                : null}
            </p>
          </>
        )}
        {summary.hold && coming > 0 ? (
          <p className="error-box mt-3" role="status">
            {summary.hold === "NO_NUMBER"
              ? "Add and confirm your bKash number below so we can pay you."
              : summary.hold === "NUMBER_CHANGED" && summary.holdEndsAt
                ? `Your new number is settling in. Payouts resume after ${dateTime.format(summary.holdEndsAt)}.`
                : `Payouts are paused: ${PAYOUT_HOLD_LABELS[summary.hold].toLowerCase()}. Reply to any of our emails if you have questions.`}
          </p>
        ) : null}
      </section>

      <section className="card mt-4 p-5" aria-labelledby="number-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="number-heading" className="text-lg font-bold">bKash payout number</h2>
          {hasNumber ? <Badge tone="brand">Confirmed</Badge> : <Badge tone="warning">Not added</Badge>}
        </div>
        {hasNumber ? (
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Number</dt>
              <dd className="font-mono text-base font-semibold">{formatBkashNumber(account.number!)}</dd>
            </div>
            <div>
              <dt className="text-muted">Name on account</dt>
              <dd className="font-semibold">{account.accountName}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-sm leading-6 text-muted">
            Add the personal bKash number you&apos;d like to be paid on. It can be different from your login phone.
          </p>
        )}
        {account.holdEndsAt ? (
          <p className="mt-3 text-small leading-6 text-muted">
            Changed recently: payouts resume after {dateTime.format(account.holdEndsAt)}.
          </p>
        ) : null}
        {account.pending ? (
          <p className="mt-3 rounded-card border border-rule bg-highlighter-soft px-4 py-3 text-small leading-6">
            We&apos;ve emailed you a link to confirm {account.pending.maskedNumber}. Click it within 24 hours, or
            submit again to get a fresh link.
          </p>
        ) : null}
        <div className="mt-4">
          <PayoutNumberForm hasNumber={hasNumber} defaultName={account.accountName ?? user.name} />
        </div>
        {account.history.length > 1 ? (
          <details className="mt-4 text-small">
            <summary className="cursor-pointer font-semibold text-ballpoint">Number history</summary>
            <ul className="mt-2 space-y-1 text-muted">
              {account.history.map((row) => (
                <li key={row.id}>
                  {dateTime.format(row.confirmedAt)}: {maskBkashNumber(row.newNumber)}
                  {row.oldNumber ? ` (was ${maskBkashNumber(row.oldNumber)})` : ""}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section className="mt-6" aria-labelledby="history-heading">
        <h2 id="history-heading" className="text-lg font-bold">Paid so far</h2>
        {summary.history.length === 0 ? (
          <div className="card mt-3 p-5 text-sm text-muted">Your payouts will be listed here with their bKash transaction IDs.</div>
        ) : (
          <ul className="mt-3 space-y-2">
            {summary.history.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-rule bg-paper px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold">
                    ৳{row.amount} · {row.classes} class{row.classes === 1 ? "" : "es"}
                  </p>
                  <p className="text-xs text-muted">
                    {dateTime.format(row.at)}
                    {row.trxId ? ` · TrxID ${row.trxId}` : ""}
                    {row.status === "FAILED" && row.reason ? ` · ${row.reason}` : ""}
                  </p>
                </div>
                {row.status === "SENT" ? (
                  <Badge tone="brand">Sent</Badge>
                ) : (
                  <Badge tone="warning">Not sent, retried next week</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
