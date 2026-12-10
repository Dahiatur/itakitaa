import Link from "next/link";
import { Price, SeatMeter } from "@/components/kit";
import { dhakaDateLabel, dhakaTimeLabel } from "@/lib/slots";
import type { PublicCohort } from "@/server/services/cohort-service";

export function cohortWhenLabel(startAt: Date, durationMinutes: number): string {
  return `${dhakaDateLabel(startAt)} · ${dhakaTimeLabel(startAt)} · ${durationMinutes} min`;
}

export function seatsLabel(left: number, capacity: number): string {
  if (left === 0) return "Full";
  if (left === 1) return "1 seat left";
  return `${left} of ${capacity} seats left`;
}

/** One group class in a list. Links to the class page, never invents data. */
export function CohortSummaryCard({
  cohort,
  showTutor = true,
}: {
  cohort: PublicCohort;
  showTutor?: boolean;
}) {
  const full = cohort.seats.left === 0;

  return (
    <Link
      href={`/classes/${cohort.code}`}
      className="card block p-4 transition hover:border-brand/40 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            {cohort.courseName}
          </p>
          <h3 className="mt-1 text-base font-bold leading-snug text-ink">
            {cohort.title}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {cohortWhenLabel(cohort.startAt, cohort.durationMinutes)}
          </p>
          {showTutor ? (
            <p className="mt-1 text-sm text-muted">
              with {cohort.tutor.name}
              {cohort.tutor.university ? ` · ${cohort.tutor.university}` : ""}
            </p>
          ) : null}
        </div>
        <div className="shrink-0 text-right">
          <Price amount={cohort.nextSeatPrice} per="seat" className="text-lg" />
          <p className="text-xs text-muted">{full ? "class full" : "next seat"}</p>
        </div>
      </div>
      <SeatMeter
        className="mt-3"
        capacity={cohort.capacity}
        taken={cohort.capacity - cohort.seats.left}
      />
    </Link>
  );
}
