import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminQueueSearch } from "@/components/admin/AdminQueueSearch";
import { ReviewTimerBadge } from "@/components/admin/ReviewTimerBadge";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { Badge } from "@/components/kit/Badge";
import { PAYMENT_REVIEW_HOURS } from "@/config/payments";
import { adminCan } from "@/lib/admin-permissions";
import { tutorRestriction } from "@/lib/booking";
import { getCurrentUser } from "@/lib/current-user";
import {
  listPaymentsForReview,
  listRecentPaymentDecisions,
} from "@/server/services/payment-queries";
import { findOtherTrxIdUses } from "@/server/services/trx-id-queries";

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
  if (!adminCan(user, "payments.manage")) notFound();

  const q = searchParams.q?.trim() ?? "";
  const [pending, recent] = await Promise.all([
    listPaymentsForReview({ q }),
    listRecentPaymentDecisions(),
  ]);
  const otherUses = await findOtherTrxIdUses(pending);
  const now = new Date();

  return (
    <div>
      <AdminPageHeader
        title="Payments to confirm"
        description={`Oldest first. Each payment has ${PAYMENT_REVIEW_HOURS} hours of review time; after that the booking expires and a full refund is queued.`}
        actions={
          <Link href="/admin/payments/statement" className="btn-primary min-h-10 px-3 py-2 text-sm">
            Match a bKash statement
          </Link>
        }
      />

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
              const uses = otherUses.get(payment.id) ?? [];
              const amountDiffers =
                payment.claimedAmount !== null &&
                payment.claimedAmount !== payment.amountDue;
              const restriction = tutorRestriction(payment.booking.tutor, now);
              return (
                <li key={payment.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold">
                        ৳{payment.amountDue}{" "}
                        <span className="font-normal text-muted">· {payment.booking.code}</span>
                      </p>
                      <p className="text-sm text-muted">
                        {payment.booking.student.name} · {payment.booking.tutor.user.name}
                        {payment.booking.cohort ? ` · ${payment.booking.cohort.title}` : ""}
                      </p>
                    </div>
                    <ReviewTimerBadge
                      submittedAt={payment.submittedAt}
                      expiresAt={payment.booking.paymentReviewExpiresAt}
                      now={now}
                    />
                  </div>

                  {uses.length > 0 || amountDiffers || restriction ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {restriction ? <Badge tone="warning">{restriction}</Badge> : null}
                      {uses.length > 0 ? (
                        <Badge tone="warning">TrxID also on: {uses.map((u) => u.label).join("; ")}</Badge>
                      ) : null}
                      {amountDiffers ? (
                        <Badge tone="warning">Student says ৳{payment.claimedAmount}, due ৳{payment.amountDue}</Badge>
                      ) : null}
                    </div>
                  ) : null}

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                    <div>
                      <dt className="text-xs text-muted">Trx ID</dt>
                      <dd className="break-all font-mono font-medium">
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
