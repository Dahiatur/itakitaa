import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DateTime } from "luxon";
import { TIMEZONE } from "@/config/booking";
import { COHORT_RULES } from "@/config/cohorts";
import { cohortWhenLabel, seatsLabel } from "@/components/cohorts/CohortSummaryCard";
import { CreateCohortForm } from "@/components/cohorts/CreateCohortForm";
import { cohortStartWindow } from "@/lib/cohorts";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/db";
import { listTutorCohorts } from "@/server/services/cohort-service";
import { readPlatformSettings } from "@/server/services/settings-service";
import { eligibleTutorWhere } from "@/server/services/search-service";

export const metadata: Metadata = {
  title: "Group classes",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const fillCopy: Record<string, { label: string; className: string }> = {
  FILLING: { label: "Filling", className: "bg-accent-soft text-accent" },
  ON_TRACK: { label: "Will run", className: "bg-brand-soft text-brand-dark" },
  UNDER_FILLED: { label: "Below minimum", className: "bg-danger-soft text-danger" },
  STARTED: { label: "Started", className: "bg-cream text-muted" },
};

function dhakaDay(date: Date): string {
  return DateTime.fromJSDate(date, { zone: TIMEZONE }).toISODate() ?? "";
}

export default async function TutorClassesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/tutor/classes");
  if (user.role !== "TUTOR") redirect("/classes");

  const now = new Date();
  const [ready, cohorts, settings] = await Promise.all([
    prisma.tutorProfile.findFirst({
      where: { ...eligibleTutorWhere(now), userId: user.id },
      select: { courses: { select: { id: true, courseName: true }, orderBy: { courseName: "asc" } } },
    }),
    listTutorCohorts(user.id, { now }),
    readPlatformSettings(),
  ]);
  const maxSeats = settings.cohortMaxSeats;
  const window = cohortStartWindow(now);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Tutor</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Group classes</h1>
          <p className="mt-1 text-sm text-muted">
            Teach {COHORT_RULES.baseSeats}–{maxSeats} students at once in one Meet.
          </p>
        </div>
        <Link href="/dashboard" className="btn-secondary min-h-10 px-3 py-2 text-sm">
          Back to dashboard
        </Link>
      </div>

      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-bold">Publish a new class</h2>
        {ready ? (
          <div className="mt-4">
            <CreateCohortForm
              courses={ready.courses}
              minDate={dhakaDay(window.earliest)}
              maxDate={dhakaDay(window.latest)}
              maxSeats={maxSeats}
              commissionPercent={settings.commissionCohortPercent}
            />
          </div>
        ) : (
          <p className="mt-2 text-sm leading-6 text-muted">
            Group classes open once your profile is approved and complete,
            including your Meet link.{" "}
            <Link href="/tutor/profile" className="font-semibold text-brand hover:text-brand-dark">
              Open your profile
            </Link>
          </p>
        )}
      </section>

      <section>
        <h2 className="text-base font-bold">Your classes</h2>
        {cohorts.length === 0 ? (
          <p className="mt-2 text-sm text-muted">You haven&apos;t published a class yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {cohorts.map((cohort) => {
              const fill =
                cohort.status === "CANCELLED"
                  ? { label: "Cancelled", className: "bg-cream text-muted" }
                  : fillCopy[cohort.fill];
              return (
                <li key={cohort.id} className="card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/classes/${cohort.code}`}
                        className="font-bold text-ink hover:text-brand-dark"
                      >
                        {cohort.title}
                      </Link>
                      <p className="mt-1 text-sm text-muted">
                        {cohortWhenLabel(cohort.startAt, cohort.durationMinutes)}
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        {cohort.seats.paid} paid · {seatsLabel(cohort.seats.left, cohort.capacity)} · ৳{cohort.seatPrice}–{cohort.seatPrice + cohort.seatPriceStep * Math.max(0, cohort.capacity - cohort.minSeats)}/seat
                      </p>
                      {cohort.cancellationNote ? (
                        <p className="mt-1 text-xs text-muted">{cohort.cancellationNote}</p>
                      ) : null}
                    </div>
                    <span className={`pill shrink-0 ${fill.className}`}>{fill.label}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-xs leading-5 text-muted">
          Each paid student appears in your sessions list with their own chat
          and completion step. Need to cancel a class? Message support and
          we&apos;ll refund everyone.
        </p>
      </section>
    </div>
  );
}
