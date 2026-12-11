import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DateTime } from "luxon";
import { AdminCohortCancel } from "@/components/admin/AdminCohortCancel";
import { AdminRescheduleForm } from "@/components/admin/AdminRescheduleForm";
import { TIMEZONE } from "@/config/booking";
import { cohortWhenLabel } from "@/components/cohorts/CohortSummaryCard";
import { COHORT_RULES } from "@/config/cohorts";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/db";
import { listCohortsForAdmin } from "@/server/services/cohort-service";

export const metadata: Metadata = {
  title: "Group classes",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const fillCopy: Record<string, { label: string; className: string }> = {
  FILLING: { label: "Filling", className: "bg-accent-soft text-accent" },
  ON_TRACK: { label: "Will run", className: "bg-brand-soft text-brand-dark" },
  UNDER_FILLED: { label: "Below minimum: decide now", className: "bg-danger-soft text-danger" },
  STARTED: { label: "Started", className: "bg-cream text-muted" },
};

export default async function AdminCohortsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/cohorts");
  if (!adminCan(user, "cohorts.manage")) notFound();

  const rows = await listCohortsForAdmin();
  const today = DateTime.now().setZone(TIMEZONE).toISODate() ?? "";

  // Cancelled classes that still have confirmed seats need a retry.
  const leftover = await prisma.booking.groupBy({
    by: ["cohortId"],
    where: {
      cohortId: { in: rows.filter((r) => r.status === "CANCELLED").map((r) => r.id) },
      status: "CONFIRMED",
    },
    _count: { _all: true },
  });
  const leftoverBy = new Map(leftover.map((r) => [r.cohortId, r._count._all]));

  const order = { UNDER_FILLED: 0, FILLING: 1, ON_TRACK: 2, STARTED: 3 } as const;
  const sorted = [...rows].sort((a, b) => {
    if (a.status !== b.status) return a.status === "OPEN" ? -1 : 1;
    return order[a.fill] - order[b.fill] || a.startAt.getTime() - b.startAt.getTime();
  });

  return (
    <div className="mx-auto max-w-4xl">
      <span className="pill bg-brand-soft text-brand-dark">Admin</span>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Group classes</h1>
      <p className="mt-1 text-sm leading-6 text-muted">
        A class runs when at least its minimum of students have paid. If it is
        still short {COHORT_RULES.fillDeadlineHours} hours before the start,
        cancel it here and every paid seat is refunded in full through the
        refund queue. Review any submitted seat payments first. If the tutor
        doesn&apos;t show, move the class to a new time or refund each seat
        from its booking page. Maximum seats per class is set in{" "}
        <Link href="/admin/settings" className="font-semibold text-brand hover:text-brand-dark">
          settings
        </Link>
        .
      </p>

      {sorted.length === 0 ? (
        <p className="mt-6 text-sm text-muted">No upcoming or recent classes.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {sorted.map((cohort) => {
            const fill =
              cohort.status === "CANCELLED"
                ? { label: "Cancelled", className: "bg-cream text-muted" }
                : fillCopy[cohort.fill];
            const confirmedLeft = leftoverBy.get(cohort.id) ?? 0;
            const canCancel =
              (cohort.status === "OPEN" && cohort.fill !== "STARTED") ||
              (cohort.status === "CANCELLED" && confirmedLeft > 0);

            return (
              <li key={cohort.id} id={cohort.code} className="card p-4 sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <Link href={`/admin/cohorts/${cohort.id}`} className="font-bold text-ink hover:text-brand-dark">
                      {cohort.title}
                    </Link>
                    <p className="mt-1 text-sm text-muted">
                      {cohort.code} · {cohort.tutor.name} · {cohort.courseName}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {cohortWhenLabel(cohort.startAt, cohort.durationMinutes)} (Dhaka)
                    </p>
                    <p className="mt-1 text-sm">
                      <strong>{cohort.seats.paid}</strong> paid of {cohort.minSeats} minimum ·{" "}
                      {cohort.seats.taken} held or paid of {cohort.capacity} · seats from ৳{cohort.seatPrice} (+৳{cohort.seatPriceStep} each after {cohort.minSeats}) ·{" "}
                      {cohort.commissionPercent}% commission
                    </p>
                    {cohort.pendingReview > 0 ? (
                      <p className="mt-1 text-sm text-accent">
                        {cohort.pendingReview} seat payment{cohort.pendingReview === 1 ? "" : "s"} waiting in{" "}
                        <Link href="/admin/payments" className="font-semibold underline">the payment queue</Link>
                      </p>
                    ) : null}
                    {cohort.cancellationNote ? (
                      <p className="mt-1 text-xs text-muted">Reason: {cohort.cancellationNote}</p>
                    ) : null}
                  </div>
                  <span className={`pill shrink-0 self-start ${fill.className}`}>{fill.label}</span>
                </div>
                {cohort.status === "OPEN" ? (
                  <div className="mt-3">
                    <AdminRescheduleForm
                      endpoint={`/api/admin/cohorts/${cohort.id}/reschedule`}
                      minDate={today}
                      label="Move class to a new time"
                    />
                  </div>
                ) : null}
                {canCancel ? (
                  <div className="mt-3">
                    <AdminCohortCancel
                      cohortId={cohort.id}
                      paidSeats={cohort.status === "CANCELLED" ? confirmedLeft : cohort.seats.paid}
                      rerun={cohort.status === "CANCELLED"}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
