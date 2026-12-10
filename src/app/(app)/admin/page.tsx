import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { COHORT_RULES } from "@/config/cohorts";
import { LOW_RATING_THRESHOLD } from "@/config/reviews";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin");
  if (user.role !== "ADMIN") notFound();

  // One round trip instead of many. Supabase's pooler is far away, and every
  // extra query adds noticeable latency to this page.
  type AdminQueueCounts = {
    pendingTutors: bigint;
    submittedPayments: bigint;
    pendingRefunds: bigint;
    pendingPayouts: bigint;
    openReports: bigint;
    openFlags: bigint;
    openDisputes: bigint;
    lowRatings: bigint;
    restrictedUsers: bigint;
    underFilledCohorts: bigint;
  };

  const [counts] = await prisma.$queryRaw<AdminQueueCounts[]>`
    SELECT
      (SELECT COUNT(*) FROM "TutorProfile" WHERE "status" = 'PENDING_REVIEW') AS "pendingTutors",
      (SELECT COUNT(*) FROM "Payment" WHERE "status" = 'SUBMITTED') AS "submittedPayments",
      (SELECT COUNT(*) FROM "Refund" WHERE "status" = 'PENDING') AS "pendingRefunds",
      (SELECT COUNT(*) FROM "Payout" WHERE "status" = 'PENDING') AS "pendingPayouts",
      (SELECT COUNT(*) FROM "ChatReport" WHERE "status" IN ('OPEN', 'REVIEWING')) AS "openReports",
      (SELECT COUNT(*) FROM "FraudFlag" WHERE "status" = 'OPEN') AS "openFlags",
      (SELECT COUNT(*) FROM "Dispute" WHERE "status" = 'OPEN') AS "openDisputes",
      (SELECT COUNT(*) FROM "Review" WHERE "isHidden" = false AND "rating" <= ${LOW_RATING_THRESHOLD}) AS "lowRatings",
      (SELECT COUNT(*) FROM "User" WHERE "isBanned" = true OR ("suspendedUntil" IS NOT NULL AND "suspendedUntil" > NOW())) AS "restrictedUsers",
      (SELECT COUNT(*) FROM "Cohort" c
        WHERE c."status" = 'OPEN'
          AND c."startAt" > NOW()
          AND c."startAt" <= NOW() + make_interval(hours => ${COHORT_RULES.fillDeadlineHours})
          AND (SELECT COUNT(*) FROM "Booking" b
                WHERE b."cohortId" = c."id"
                  AND b."status" IN ('PAYMENT_SUBMITTED', 'CONFIRMED', 'COMPLETION_PENDING', 'DISPUTED')
              ) < c."minSeats") AS "underFilledCohorts"
  `;

  const pendingTutors = Number(counts?.pendingTutors ?? 0);
  const submittedPayments = Number(counts?.submittedPayments ?? 0);
  const pendingRefunds = Number(counts?.pendingRefunds ?? 0);
  const pendingPayouts = Number(counts?.pendingPayouts ?? 0);
  const openReports = Number(counts?.openReports ?? 0);
  const openFlags = Number(counts?.openFlags ?? 0);
  const openDisputes = Number(counts?.openDisputes ?? 0);
  const lowRatings = Number(counts?.lowRatings ?? 0);
  const restrictedUsers = Number(counts?.restrictedUsers ?? 0);
  const underFilledCohorts = Number(counts?.underFilledCohorts ?? 0);

  const queues: Array<{ label: string; value: number; href?: string }> = [
    {
      label: "Tutor verifications",
      value: pendingTutors,
      href: "/admin/tutors",
    },
    {
      label: "Payments to confirm",
      value: submittedPayments,
      href: "/admin/payments",
    },
    {
      label: "Refunds to send",
      value: pendingRefunds,
      href: "/admin/refunds",
    },
    {
      label: "Payouts to send",
      value: pendingPayouts,
      href: "/admin/payouts",
    },
    {
      label: "Group classes below minimum",
      value: underFilledCohorts,
      href: "/admin/cohorts",
    },
    {
      label: "Open disputes",
      value: openDisputes,
      href: "/admin/disputes",
    },
    {
      label: "Low-rated reviews",
      value: lowRatings,
      href: "/admin/reviews",
    },
    {
      label: "Restricted accounts",
      value: restrictedUsers,
      href: "/admin/users",
    },
    {
      label: "Flagged messages",
      value: openFlags,
      href: "/admin/flags",
    },
    {
      label: "Safety reports",
      value: openReports,
      href: "/admin/reports",
    },
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <span className="pill bg-brand-soft text-brand-dark">Admin</span>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
        Admin console
      </h1>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <p className="text-sm text-muted">
          Live queue counts. Tutor verification, manual payments, refunds,
          payouts, disputes, reviews, account moderation, safety reports, and
          flagged chats are live now.
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href="/admin/audit"
          className="btn-secondary inline-flex min-h-10 px-3 py-2 text-sm"
        >
          Open audit log
        </Link>
        <Link
          href="/admin/settings"
          className="btn-secondary inline-flex min-h-10 px-3 py-2 text-sm"
        >
          Settings
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {queues.map((queue) => {
          const inner = (
            <>
              <p className="text-3xl font-extrabold">{queue.value}</p>
              <p className="mt-1 text-sm text-muted">{queue.label}</p>
              {queue.href ? (
                <p className="mt-2 text-sm font-semibold text-brand">
                  Open queue →
                </p>
              ) : null}
            </>
          );

          return queue.href ? (
            <Link
              key={queue.label}
              href={queue.href}
              className="card p-4 transition hover:border-brand/40"
            >
              {inner}
            </Link>
          ) : (
            <div key={queue.label} className="card p-4">
              {inner}
            </div>
          );
        })}
      </div>

      <div className="card mt-6 p-5 text-sm leading-6 text-muted">
        Manual bKash payments, escrow holds, cancellation refunds, tutor
        compensation, completion payouts, booking chat, keyword flags, safety
        reports, reviews, strikes, warnings, suspensions, and bans are live.
        Disputes, flagged messages, and safety reports can now be resolved from
        their queues, and every admin action is visible in the audit log.
      </div>
    </div>
  );
}
