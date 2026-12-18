import Link from "next/link";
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
  tone = "light",
}: {
  cohort: PublicCohort;
  showTutor?: boolean;
  tone?: "light" | "dark";
}) {
  const full = cohort.seats.left === 0;
  const dark = tone === "dark";

  return (
    <Link
      href={`/classes/${cohort.code}`}
      className={`press relative flex h-full flex-col overflow-hidden rounded-card border p-4 transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint ${
        dark
          ? "shimmer border-white/15 bg-[rgb(8_24_80/0.45)] text-white backdrop-blur-md [--glow:rgb(0_10_40/0.55)] [--shimmer-duration:8s] hover:border-white/35 hover:bg-white/[0.1]"
          : "border-rule bg-paper hover:border-ballpoint/40"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-small font-semibold ${dark ? "text-highlighter" : "text-ballpoint"}`}>
            {cohort.courseName}
          </p>
          <h3 className="mt-0.5 font-display text-title font-bold leading-snug">
            {cohort.title}
          </h3>
          <p className={`mt-1 text-small ${dark ? "text-white/70" : "text-muted"}`}>
            {cohortWhenLabel(cohort.startAt, cohort.durationMinutes)}
          </p>
          {showTutor ? (
            <p className={`text-small ${dark ? "text-white/70" : "text-muted"}`}>
              with {cohort.tutor.name}
              {cohort.tutor.university ? ` · ${cohort.tutor.university}` : ""}
            </p>
          ) : null}
        </div>
        <div className="shrink-0 text-right">
          <Price
            amount={cohort.nextSeatPrice}
            per="seat"
            className={`text-title ${dark ? "text-white [&_span]:text-white/60" : ""}`}
          />
          <p className={`text-small ${dark ? "text-white/60" : "text-muted"}`}>
            {full ? "class full" : "next seat"}
          </p>
        </div>
      </div>
      <SeatMeter
        className="mt-auto pt-3"
        tone={dark ? "dark" : "light"}
        capacity={cohort.capacity}
        taken={cohort.capacity - cohort.seats.left}
        seatPrices={cohortSeatPrices(cohort)}
      />
    </Link>
  );
}
