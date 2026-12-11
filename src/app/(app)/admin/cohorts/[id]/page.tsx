import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DateTime } from "luxon";
import { AdminCohortCancel } from "@/components/admin/AdminCohortCancel";
import { AdminRescheduleForm } from "@/components/admin/AdminRescheduleForm";
import { ReviewTimerBadge } from "@/components/admin/ReviewTimerBadge";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { cohortWhenLabel } from "@/components/cohorts/CohortSummaryCard";
import { Badge } from "@/components/kit/Badge";
import { SeatMeter } from "@/components/kit/SeatMeter";
import { TIMEZONE } from "@/config/booking";
import { COHORT_RULES } from "@/config/cohorts";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { getCohortForAdmin } from "@/server/services/cohort-service";

export const metadata: Metadata = { title: "Group class", robots: { index: false } };
export const dynamic = "force-dynamic";

const SEAT_STATUS: Record<string, { label: string; tone: "neutral" | "brand" | "highlight" | "warning" }> = {
  PENDING_PAYMENT: { label: "Holding seat", tone: "neutral" },
  PAYMENT_SUBMITTED: { label: "Payment to check", tone: "highlight" },
  CONFIRMED: { label: "Paid", tone: "brand" },
  COMPLETION_PENDING: { label: "Awaiting completion", tone: "brand" },
  COMPLETED: { label: "Completed", tone: "neutral" },
  DISPUTED: { label: "Disputed", tone: "warning" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  EXPIRED: { label: "Expired", tone: "neutral" },
};

const FILL: Record<string, { label: string; tone: "neutral" | "brand" | "highlight" | "warning" }> = {
  FILLING: { label: "Filling", tone: "highlight" },
  ON_TRACK: { label: "Will run", tone: "brand" },
  UNDER_FILLED: { label: "Below minimum: decide now", tone: "warning" },
  STARTED: { label: "Started", tone: "neutral" },
};

export default async function AdminCohortPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/admin/cohorts/${id}`);
  if (!adminCan(user, "cohorts.manage")) notFound();

  const now = new Date();
  const found = await getCohortForAdmin(id, { now });
  if (!found) notFound();
  const { cohort, seats } = found;

  const fill = cohort.status === "CANCELLED" ? { label: "Cancelled", tone: "neutral" as const } : FILL[cohort.fill];
  const confirmedLeft = seats.filter((s) => s.status === "CONFIRMED").length;
  const canCancel =
    (cohort.status === "OPEN" && cohort.fill !== "STARTED") ||
    (cohort.status === "CANCELLED" && confirmedLeft > 0);
  const collected = seats
    .filter((s) => s.payment && ["HELD", "RELEASED"].includes(s.payment.status))
    .reduce((sum, s) => sum + (s.payment?.amountDue ?? 0), 0);
  const today = DateTime.now().setZone(TIMEZONE).toISODate() ?? "";

  return (
    <div className="mx-auto max-w-4xl">
      <AdminPageHeader
        eyebrow={`Group class · ${cohort.code}`}
        title={cohort.title}
        description={`${cohort.courseName} with ${cohort.tutor.name} · ${cohortWhenLabel(cohort.startAt, cohort.durationMinutes)} (Dhaka)`}
        actions={
          <>
            <Link href={`/classes/${cohort.code}`} className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Public page
            </Link>
            <Link href="/admin/cohorts" className="btn-secondary min-h-10 px-3 py-2 text-sm">
              All classes
            </Link>
          </>
        }
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_320px]">
        <section className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Seats</h2>
            {fill ? <Badge tone={fill.tone}>{fill.label}</Badge> : null}
          </div>
          <div className="mt-3">
            <SeatMeter taken={cohort.seats.taken} capacity={cohort.capacity} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-muted">Paid</dt>
              <dd className="font-semibold">
                {cohort.seats.paid} of {cohort.minSeats} needed
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Held or paid</dt>
              <dd className="font-semibold">
                {cohort.seats.taken} of {cohort.capacity}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Seat price</dt>
              <dd className="font-semibold">
                from ৳{cohort.seatPrice}
                {cohort.seatPriceStep > 0 ? ` (+৳${cohort.seatPriceStep} after ${cohort.minSeats})` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Collected</dt>
              <dd className="font-semibold">
                ৳{collected} · {cohort.commissionPercent}% commission
              </dd>
            </div>
          </dl>

          <h3 className="mt-6 text-sm font-bold">Students</h3>
          {seats.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Nobody has taken a seat yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-rule">
              {seats.map((seat) => {
                const status = SEAT_STATUS[seat.status] ?? { label: seat.status, tone: "neutral" as const };
                return (
                  <li key={seat.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div className="min-w-0">
                      <Link href={`/admin/bookings/${seat.id}`} className="font-semibold text-ink hover:text-ballpoint">
                        {seat.student.name}
                      </Link>
                      <p className="truncate text-xs text-muted">
                        {seat.code} · {seat.student.email}
                        {seat.student.phone ? ` · ${seat.student.phone}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">৳{seat.payment?.amountDue ?? seat.sessionFee}</span>
                      <Badge tone={status.tone}>{status.label}</Badge>
                      {seat.status === "PAYMENT_SUBMITTED" && seat.payment ? (
                        <Link href={`/admin/payments/${seat.payment.id}`}>
                          <ReviewTimerBadge
                            submittedAt={seat.payment.submittedAt}
                            expiresAt={seat.paymentReviewExpiresAt}
                            now={now}
                          />
                        </Link>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-4">
          {cohort.status === "OPEN" ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Move the class</h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                Every student is emailed the new time.
              </p>
              <div className="mt-3">
                <AdminRescheduleForm
                  endpoint={`/api/admin/cohorts/${cohort.id}/reschedule`}
                  minDate={today}
                  label="Move class to a new time"
                />
              </div>
            </section>
          ) : null}
          {canCancel ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Cancel and refund</h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                If fewer than {cohort.minSeats} have paid {COHORT_RULES.fillDeadlineHours} hours
                before the start, cancel here. Every paid seat goes to the refund queue in full.
              </p>
              <div className="mt-3">
                <AdminCohortCancel
                  cohortId={cohort.id}
                  paidSeats={cohort.status === "CANCELLED" ? confirmedLeft : cohort.seats.paid}
                  rerun={cohort.status === "CANCELLED"}
                />
              </div>
            </section>
          ) : null}
          {cohort.cancellationNote ? (
            <section className="card p-5 text-sm">
              <h2 className="text-base font-bold">Cancelled</h2>
              <p className="mt-1 text-muted">{cohort.cancellationNote}</p>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
