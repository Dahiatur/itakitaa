import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminQueueSearch } from "@/components/admin/AdminQueueSearch";
import { getCurrentUser } from "@/lib/current-user";
import {
  listPaymentsForReview,
  listRecentPaymentDecisions,
} from "@/server/services/payment-queries";

export const metadata: Metadata = {
  title: "Payment queue",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const decisionStyle: Record<string, string> = {
  HELD: "bg-brand-soft text-brand-dark",
  REFUND_PENDING: "bg-accent-soft text-accent",
  FAILED: "bg-danger-soft text-danger",
};

export default async function AdminPaymentsPage(props: {
  searchParams: Promise<{ confirmed?: string; rejected?: string; q?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/payments");
  if (user.role !== "ADMIN") notFound();

  const q = searchParams.q?.trim() ?? "";
  const [pending, recent] = await Promise.all([
    listPaymentsForReview({ q }),
    listRecentPaymentDecisions(),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Payments to confirm
          </h1>
          <p className="mt-1 text-sm text-muted">
            Match each sender, transaction ID, and exact amount against the bKash
            statement before confirming.
          </p>
        </div>
        <Link
          href="/admin"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to console
        </Link>
      </div>

      {searchParams.confirmed === "1" ? (
        <div className="success-box mt-5">
          Payment confirmed. The Meet link is live and both parties were emailed.
        </div>
      ) : null}
      {searchParams.rejected === "1" ? (
        <div className="success-box mt-5">
          Payment rejected. Any refund task is waiting in the refund queue.
        </div>
      ) : null}

      <AdminQueueSearch
        action="/admin/payments"
        q={q}
        placeholder="Search booking, student, tutor, trx ID, or phone"
      />

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Waiting for review</h2>
          <span className="pill bg-cream text-muted">
            {pending.length} payment{pending.length === 1 ? "" : "s"}
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            {q
              ? `No submitted payments match “${q}”. Try a booking code, name, trx ID, or phone.`
              : "Nothing is waiting. Submitted payments appear here in the order they arrived, oldest first."}
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {pending.map((payment) => {
              return (
                <li key={payment.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold">৳{payment.amountDue}</p>
                      <p className="text-sm text-muted">
                        {payment.booking.student.name} ·{" "}
                        {payment.booking.tutor.user.name}
                      </p>
                    </div>
                    <span className="pill bg-accent-soft text-accent">
                      {payment.booking.code}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <div>
                      <dt className="text-xs text-muted">Trx ID</dt>
                      <dd className="font-mono font-medium">
                        {payment.trxId ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Claimed</dt>
                      <dd className="font-medium">
                        ৳{payment.claimedAmount ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Sender</dt>
                      <dd className="font-medium">{payment.senderPhone ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Submitted</dt>
                      <dd className="font-medium">
                        {payment.submittedAt
                          ? dateTime.format(payment.submittedAt)
                          : "—"}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span>{payment.booking.courseName}</span>
                    <Link
                      href={`/admin/payments/${payment.id}`}
                      className="btn-primary min-h-9 px-3 py-1.5 text-sm"
                    >
                      Review payment
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {recent.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Recently reviewed</h2>
          <ul className="mt-3 space-y-2">
            {recent.map((payment) => (
              <li
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {payment.booking.code} · ৳{payment.amountDue}
                  </p>
                  <p className="text-xs text-muted">
                    {payment.booking.student.name} · updated{" "}
                    {dateTime.format(payment.updatedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`pill ${
                      decisionStyle[payment.status] ?? "bg-cream text-muted"
                    }`}
                  >
                    {payment.status.replaceAll("_", " ").toLowerCase()}
                  </span>
                  <Link
                    href={`/admin/payments/${payment.id}`}
                    className="text-sm font-semibold text-brand"
                  >
                    View
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
