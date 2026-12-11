import Link from "next/link";
import { DateTime } from "luxon";
import type { PublicCohort } from "@/server/services/cohort-service";
import { formatTaka } from "@/lib/format";
import { seatPriceAt } from "@/lib/cohorts";
import { Flyer, SampleTag, Stamp } from "./Bits";
import { shortUni, tiltFor } from "./data";

const PAPERS = ["marigold", "mint", "sky", "rani-soft"] as const;

export function ClassFlyer({ cohort, index = 0, animate = false }: { cohort: PublicCohort; index?: number; animate?: boolean }) {
  const when = DateTime.fromJSDate(cohort.startAt).setZone("Asia/Dhaka");
  const ladder = { basePrice: cohort.seatPrice, step: cohort.seatPriceStep, baseSeats: cohort.minSeats };
  const seats = Array.from({ length: cohort.capacity }, (_, i) => i + 1);
  const left = cohort.seats.left;
  const code = cohort.title.match(/^[A-Z]{2,4} \d{3}/)?.[0];
  return (
    <Flyer
      as="article"
      paper={PAPERS[index % PAPERS.length]}
      tilt={tiltFor(cohort.code, index)}
      index={animate ? index : undefined}
      className="flyer-hover flex flex-col"
    >
      <div className="flex flex-1 flex-col gap-3 px-5 pt-6 pb-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="fw-display text-[1.9rem] md:text-[2.1rem]">
            <Link href="/demo/classes" className="decoration-[3px] hover:underline">
              {code ? cohort.title.replace(code, "").replace(/^[:\s]+/, "") : cohort.title}
            </Link>
          </h3>
          <SampleTag />
        </div>
        <p className="-mt-1 text-[14px] font-semibold opacity-80">
          Group class · {code ?? cohort.courseName}
        </p>
        <p className="fw-num text-[15px]">
          <span className="font-semibold">{when.toFormat("cccc d LLL, h:mm a")}</span> · {cohort.durationMinutes} min ·
          with {cohort.tutor.name}, {shortUni(cohort.tutor.university)}
        </p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-1">
          <Stamp tone="ink">{cohort.fill === "ON_TRACK" ? "Class will run" : `Needs ${cohort.minSeats - cohort.seats.paid} more`}</Stamp>
          <p className="text-right leading-none">
            <span className="text-[13px]">Your seat </span>
            <span className="fw-display fw-num text-[1.9rem]">{formatTaka(cohort.nextSeatPrice)}</span>
          </p>
        </div>
      </div>
      <div className="border-t-2 border-dashed border-current">
        <div className="flex" role="img" aria-label={`${left} of ${cohort.capacity} seats left. Next seat ${formatTaka(cohort.nextSeatPrice)}.`}>
          {seats.map((n) => {
            const taken = n <= cohort.seats.taken;
            const next = n === cohort.seats.taken + 1;
            return (
              <span key={n} className="seat" data-taken={taken} data-next={next}>
                <span className="text-[11px] font-semibold">{n}</span>
                {!taken ? (
                  <span className="fw-display fw-num text-[0.95rem] leading-none">
                    {seatPriceAt({ ...ladder, seatNumber: n })}
                  </span>
                ) : null}
              </span>
            );
          })}
        </div>
        <p className="border-t-2 border-dashed border-current px-5 py-2.5 text-[13px]">
          {left} of {cohort.capacity} seats left. Early seats cost less, and your price is fixed when you join.
        </p>
      </div>
    </Flyer>
  );
}
