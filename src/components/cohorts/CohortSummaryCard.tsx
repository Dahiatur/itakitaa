import Link from "next/link";
import type { CSSProperties } from "react";
import { flyerPaper, flyerTilt } from "@/lib/flyer";
import { Price, SeatMeter } from "@/components/kit";
import { dhakaDateLabel, dhakaTimeLabel } from "@/lib/slots";
import { seatPriceAt } from "@/lib/cohorts";
import type { PublicCohort } from "@/server/services/cohort-service";

/** Every seat's price, seat 1 first, for the seat ladder. */
export function cohortSeatPrices(cohort: Pick<PublicCohort, "capacity" | "seatPrice" | "seatPriceStep" | "minSeats">): number[] {
  const ladder = { basePrice: cohort.seatPrice, step: cohort.seatPriceStep, baseSeats: cohort.minSeats };
  return Array.from({ length: cohort.capacity }, (_, i) => seatPriceAt({ ...ladder, seatNumber: i + 1 }));
}

export function cohortWhenLabel(startAt: Date, durationMinutes: number): string {
  return `${dhakaDateLabel(startAt)} · ${dhakaTimeLabel(startAt)} · ${durationMinutes} min`;
}

export function seatsLabel(left: number, capacity: number): string {
  if (left === 0) return "Full";
  if (left === 1) return "1 seat left";
  return `${left} of ${capacity} seats left`;
}

/**
 * One group class in a list. Real seats and the real next-seat price only.
 * `tone="dark"` is the ink card used on the home page's "exam is coming" block.
 */
export function CohortSummaryCard({
  cohort,
  showTutor = true,
}: {
  cohort: PublicCohort;
  showTutor?: boolean;
  /** Kept for callers; every class card is now a flyer (D075). */
  tone?: "light" | "dark";
}) {
  const full = cohort.seats.left === 0;

  return (
    <Link
      href={`/classes/${cohort.code}`}
      style={{ "--tilt": flyerTilt(cohort.code) } as CSSProperties}
      className={`flyer flex h-full flex-col p-4 pt-6 text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint ${flyerPaper(cohort.code)}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-small font-bold uppercase tracking-[0.04em]">
            Group class · {cohort.courseName}
          </p>
          <h3 className="mt-1 font-display text-[1.375rem] font-bold leading-tight">
            {cohort.title}
          </h3>
          <p className="mt-1.5 text-small font-semibold">
            {cohortWhenLabel(cohort.startAt, cohort.durationMinutes)}
          </p>
          {showTutor ? (
            <p className="text-small text-ink/75">
              with {cohort.tutor.name}
              {cohort.tutor.university ? ` · ${cohort.tutor.university}` : ""}
            </p>
          ) : null}
        </div>
        <div className="shrink-0 text-right">
          <Price
            amount={cohort.nextSeatPrice}
            per="seat"
            className="text-[1.5rem] [&_span]:text-ink/70"
          />
          <p className="text-small text-ink/70">
            {full ? "class full" : "next seat"}
          </p>
        </div>
      </div>
      <SeatMeter
        className="mt-auto pt-4"
        capacity={cohort.capacity}
        taken={cohort.capacity - cohort.seats.left}
        seatPrices={cohortSeatPrices(cohort)}
      />
    </Link>
  );
}
