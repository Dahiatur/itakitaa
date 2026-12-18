import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminReferralActions } from "@/components/admin/AdminReferralActions";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { adminCan } from "@/lib/admin-roles";
import { getCurrentUser } from "@/lib/current-user";
import {
  listReferralsForAdmin,
  type AdminReferralFilter,
} from "@/server/services/referral-service";
import { getPlatformSettings } from "@/server/settings-cache";

export const metadata: Metadata = { title: "Referrals", robots: { index: false } };
export const dynamic = "force-dynamic";

const dateOnly = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

const FILTERS: Array<{ id: AdminReferralFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "on_hold", label: "On hold" },
  { id: "pending", label: "Waiting for first session" },
  { id: "qualified", label: "Reward earned" },
  { id: "void", label: "Void" },
];

const STATUS_LABEL = {
  PENDING: "Waiting for first session",
  QUALIFIED: "Reward earned",
  ON_HOLD: "On hold",
  VOID: "Void",
} as const;

const STATUS_PILL = {
  PENDING: "pill bg-cream text-muted",
  QUALIFIED: "pill bg-brand-soft text-brand-dark",
  ON_HOLD: "pill bg-accent-soft text-accent",
  VOID: "pill bg-cream text-muted line-through",
} as const;

export default async function AdminReferralsPage(props: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/referrals");
  if (!adminCan(user, "payments.manage")) notFound();

  const { view } = await props.searchParams;
  const filter = (FILTERS.find((f) => f.id === view)?.id ?? "all") as AdminReferralFilter;
  const [{ rows, totals }, settings] = await Promise.all([
    listReferralsForAdmin(filter),
    getPlatformSettings(),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <AdminPageHeader
        title="Referrals"
        description={
          settings.referralsOn
            ? `Friends get ৳${settings.referralFriendDiscount} off their first session; inviters get ৳${settings.referralReward} after the friend finishes a paid one. itakitaa pays both.`
            : "Invites are switched off. Rewards already earned still apply."
        }
        actions={
          <Link href="/admin/settings#referrals" className="btn-secondary min-h-9 px-3 py-1 text-sm">
            Change amounts
          </Link>
        }
      />

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "On hold", value: totals.onHold },
          { label: "Waiting for first session", value: totals.pending },
          { label: "Rewards earned", value: totals.qualified },
          { label: "Discount given", value: `৳${totals.discountGiven}`, hint: `${totals.discountedBookings} bookings` },
        ].map((stat) => (
          <div key={stat.label} className="card p-4">
            <dt className="text-xs text-muted">{stat.label}</dt>
            <dd className="mt-1 font-display text-[1.5rem] font-bold leading-none">{stat.value}</dd>
            {stat.hint ? <dd className="mt-1 text-xs text-muted">{stat.hint}</dd> : null}
          </div>
        ))}
      </dl>

      <nav aria-label="Filter referrals" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.id}
            href={f.id === "all" ? "/admin/referrals" : `/admin/referrals?view=${f.id}`}
            aria-current={f.id === filter ? "page" : undefined}
            className={
              f.id === filter
                ? "rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-white"
                : "rounded-full border border-rule px-3 py-1.5 text-sm font-semibold text-ink hover:border-ballpoint"
            }
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="card p-5 text-sm text-muted">No referrals here yet.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 text-sm">
                  <p>
                    <Link href={`/admin/users/${row.referrer.id}`} className="font-semibold text-brand hover:text-brand-dark">
                      {row.referrer.name}
                    </Link>{" "}
                    <span className="text-muted">invited</span>{" "}
                    <Link href={`/admin/users/${row.referee.id}`} className="font-semibold text-brand hover:text-brand-dark">
                      {row.referee.name}
                    </Link>
                  </p>
                  <p className="mt-0.5 break-all text-xs text-muted">
                    {row.referrer.email} → {row.referee.email} · code {row.code} · joined {dateOnly.format(row.createdAt)}
                  </p>
                </div>
                <span className={STATUS_PILL[row.status]}>{STATUS_LABEL[row.status]}</span>
              </div>

              <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-muted">Friend&apos;s discount</dt>
                  <dd>
                    ৳{row.friendDiscount}{" "}
                    {row.welcomeBookingId ? (
                      <Link href={`/admin/bookings/${row.welcomeBookingId}`} className="text-brand">
                        on a booking
                      </Link>
                    ) : (
                      "not used"
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">First paid session</dt>
                  <dd>
                    {row.qualifyingBookingId && row.qualifiedAt ? (
                      <Link href={`/admin/bookings/${row.qualifyingBookingId}`} className="text-brand">
                        {dateOnly.format(row.qualifiedAt)}
                      </Link>
                    ) : (
                      "Not yet"
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">Inviter&apos;s reward</dt>
                  <dd>
                    ৳{row.referrerReward}{" "}
                    {row.rewardBookingId ? (
                      <Link href={`/admin/bookings/${row.rewardBookingId}`} className="text-brand">
                        on a booking
                      </Link>
                    ) : row.status === "QUALIFIED" ? (
                      "ready"
                    ) : (
                      ""
                    )}
                  </dd>
                </div>
              </dl>

              {row.holdReason ? (
                <p className="mt-3 rounded-xl border border-accent/30 bg-accent-soft px-3 py-2 text-xs leading-5">
                  {row.holdReason}
                </p>
              ) : null}
              {row.voidReason ? (
                <p className="mt-3 rounded-xl border border-line bg-cream px-3 py-2 text-xs leading-5 text-muted">
                  Voided: {row.voidReason}
                </p>
              ) : null}

              {row.status !== "VOID" ? (
                <div className="mt-3">
                  <AdminReferralActions referralId={row.id} canApprove={row.status === "ON_HOLD"} />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
