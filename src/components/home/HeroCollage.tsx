import { universityShortName } from "@/lib/academics";
import {
  CalendarCheck,
  ShieldCheck,
  Star,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Avatar, cx, Illustration, Price, Stamp } from "@/components/kit";
import { cohortWhenLabel, seatsLabel } from "@/components/cohorts/CohortSummaryCard";
import { shouldShowRating } from "@/lib/format";
import type { PublicCohort } from "@/server/services/cohort-service";
import type { PublicTutorSearchResult } from "@/server/services/search-service";

/**
 * The hero's right side: the study drawing with a loose stack of cards in
 * front of it. Two cards are real data (the top featured tutor, the next open
 * class); two state how itakitaa works. Each card straightens, lifts and comes
 * to the front on hover. Phones show only the drawing and the tutor card.
 */
export function HeroCollage({
  tutor,
  cohort,
}: {
  tutor: PublicTutorSearchResult | null;
  cohort: PublicCohort | null;
}) {
  return (
    <div className="relative mx-auto h-[24rem] w-full max-w-[32rem] sm:h-[37rem]">
      {/* Back layer: the drawing of two students studying (D054). */}
      <div className="absolute inset-x-0 top-0">
        <Illustration name="hero-study" priority className="w-full" />
      </div>

      {/* How it works, in three steps. */}
      <div className="parallax absolute left-0 top-[43%] z-10 hidden w-[52%] hover:z-30 sm:block [--drift:-40px]">
        <div className={cx(card, "border border-rule bg-paper p-4 [--tilt:-3deg]")}>
          <p className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-margin">
            Before the exam
          </p>
          <ol className="mt-2 space-y-1.5 text-small font-semibold">
            <li>1. Find your course</li>
            <li>
              2. Pay with <span className="rounded bg-highlighter px-1">bKash</span>
            </li>
            <li>3. Learn on Google Meet</li>
          </ol>
        </div>
      </div>

      {/* The top real tutor. */}
      {tutor ? (
        <div className="parallax absolute bottom-[2%] right-0 z-10 w-[66%] hover:z-30 sm:bottom-auto sm:top-[47%] sm:w-[52%] [--drift:-80px]">
          <Link
            href={`/tutors/${tutor.slug}`}
            className={cx(card, "block border border-rule bg-paper p-3 [--tilt:2deg]")}
          >
            <div className="flex items-center gap-3">
              <Avatar
                name={tutor.name}
                photoUrl={tutor.photoUrl}
                className="size-12 rounded-card text-title"
              />
              <div className="min-w-0">
                <p className="truncate font-semibold">{tutor.name}</p>
                <p className="truncate text-[0.8125rem] text-muted">
                  {[tutor.department, universityShortName(tutor.university)]
                    .filter(Boolean)
                    .join(", ") || "University senior"}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <Stamp>Verified tutor</Stamp>
              {shouldShowRating(tutor.ratingCount) ? (
                <span className="flex items-center gap-1 text-small font-semibold">
                  <Star aria-hidden weight="fill" className="size-4 text-ballpoint" />
                  {tutor.ratingAvg.toFixed(1)}
                </span>
              ) : (
                <Price amount={tutor.hourlyRate} per="hour" />
              )}
            </div>
          </Link>
        </div>
      ) : (
        <div className="parallax absolute bottom-[2%] right-0 z-10 w-[60%] hover:z-30 sm:bottom-auto sm:top-[47%] sm:w-[52%] [--drift:-80px]">
          <div className={cx(card, "bg-highlighter p-4 text-ink [--tilt:2deg]")}>
            <CalendarCheck aria-hidden weight="bold" className="size-6" />
            <p className="mt-2 font-display text-[1.125rem] font-bold leading-tight">
              Pick a time and we hold it for 15 minutes while you pay.
            </p>
          </div>
        </div>
      )}

      {/* The next open group class. */}
      {cohort ? (
        <div className="parallax absolute bottom-0 left-[6%] z-20 hidden w-[58%] hover:z-30 sm:block [--drift:-110px]">
          <Link
            href={`/classes/${cohort.code}`}
            className={cx(
              card,
              "shimmer relative block overflow-hidden bg-matte p-4 text-white [--glow:rgb(0_0_0/0.4)] [--tilt:2.5deg]",
            )}
          >
            <p className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-highlighter">
              <UsersThree aria-hidden weight="bold" className="size-4" />
              Group class · {cohort.courseName}
            </p>
            <p className="mt-1.5 line-clamp-2 font-display text-[1.0625rem] font-bold leading-snug">
              {cohort.title}
            </p>
            <p className="mt-1 text-[0.8125rem] text-white/65">
              {cohortWhenLabel(cohort.startAt, cohort.durationMinutes)}
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <span className="text-[0.8125rem] text-white/80">
                {seatsLabel(cohort.seats.left, cohort.capacity)}
              </span>
              <Price
                amount={cohort.nextSeatPrice}
                per="seat"
                className="text-white [&_span]:text-white/60"
              />
            </div>
          </Link>
        </div>
      ) : null}

      {/* The refund promise. */}
      <div className="parallax absolute bottom-[7%] right-0 z-10 hidden w-[38%] hover:z-30 sm:block [--drift:-60px]">
        <div className={cx(card, "bg-highlighter p-3.5 text-ink [--tilt:-4deg]")}>
          <ShieldCheck aria-hidden weight="fill" className="size-6 text-ballpoint" />
          <p className="mt-1.5 text-small font-bold leading-snug">
            Full refund if your tutor doesn&apos;t show up.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Shared by every card: tilted at rest, straight and lifted on hover. */
const card =
  "tilt rounded-[1.1rem] shadow-lift transition-[transform,translate,box-shadow] duration-300 ease-out hover:-translate-y-2 hover:shadow-[0_22px_40px_-18px_rgb(20_26_51/0.45)] hover:[--tilt:0deg]";
