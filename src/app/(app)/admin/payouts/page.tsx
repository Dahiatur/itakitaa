import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminQueueSearch } from "@/components/admin/AdminQueueSearch";
import { AdminPayoutAction } from "@/components/admin/AdminPayoutAction";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import {
  listPendingPayouts,
  listRecentPayouts,
} from "@/server/services/payment-queries";

export const metadata: Metadata = {
  title: "Payout queue",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function AdminPayoutsPage(props: {
  searchParams: Promise<{ q?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/payouts");
  if (!adminCan(user, "payouts.manage")) notFound();

  const q = searchParams.q?.trim() ?? "";
  const [pending, recent] = await Promise.all([
    listPendingPayouts({ q }),
    listRecentPayouts(),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Payouts to send
          </h1>
          <p className="mt-1 text-sm text-muted">
            Send the money to the tutor&apos;s bKash number, then record the real
            transaction ID. Marking paid moves the held payment to released.
          </p>
        </div>
        <Link
          href="/admin"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to console
        </Link>
      </div>

      <AdminQueueSearch
        action="/admin/payouts"
        q={q}
        placeholder="Search booking, tutor, trx ID, or phone"
      />

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Waiting to be sent</h2>
          <span className="pill bg-cream text-muted">
            {pending.length} payout{pending.length === 1 ? "" : "s"}
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            {q
              ? `No pending payouts match “${q}”. Try a booking code, tutor name, or phone.`
              : "No payouts are waiting. Cancellations with tutor compensation and completed sessions create them."}
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {pending.map((payout) => (
              <li key={payout.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">৳{payout.amount}</p>
                    <p className="text-sm text-muted">
                      {payout.tutor.user.name} · {payout.booking.courseName}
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
                  Student: {payout.booking.student.name} · session{" "}
                  {dateTime.format(payout.booking.startAt)} · created{" "}
                  {dateTime.format(payout.createdAt)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {payout.tutor.user.phone
                    ? `Tutor bKash/phone on file: ${payout.tutor.user.phone}`
                    : "No phone on file — confirm the bKash number with the tutor before sending."}
                </p>
                {payout.notes ? (
                  <p className="mt-1 text-xs text-muted">{payout.notes}</p>
                ) : null}

                <AdminPayoutAction payoutId={payout.id} amount={payout.amount} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {recent.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Recently processed</h2>
          <ul className="mt-3 space-y-2">
            {recent.map((payout) => (
              <li
                key={payout.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {payout.booking.code} · ৳{payout.amount} ·{" "}
                    {payout.tutor.user.name}
                  </p>
                  <p className="text-xs text-muted">
                    {payout.paidAt ? dateTime.format(payout.paidAt) : "—"}
                    {payout.trxId ? ` · ${payout.trxId}` : ""}
                  </p>
                </div>
                <span
                  className={`pill ${
                    payout.status === "PAID"
                      ? "bg-brand-soft text-brand-dark"
                      : "bg-cream text-muted"
                  }`}
                >
                  {payout.status.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
