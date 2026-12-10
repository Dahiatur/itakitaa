/* eslint-disable @next/next/no-img-element */
import { CalendarCheck, Star, UsersThree } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Price, SeatMeter, Stamp } from "@/components/kit";
import { cohortWhenLabel } from "@/components/cohorts/CohortSummaryCard";
import { shouldShowRating } from "@/lib/format";
import type { PublicCohort } from "@/server/services/cohort-service";
import type { PublicTutorSearchResult } from "@/server/services/search-service";

/**
 * The hero's right side: a desk of notebook scraps. Every card is real (the
 * top featured tutor, the next open class); the rest are drawn doodles. Layers
 * drift at different speeds as the page scrolls (CSS only, off with reduced
 * motion), and the whole thing is decorative apart from the two links.
 */
export function HeroCollage({
  tutor,
  cohort,
}: {
  tutor: PublicTutorSearchResult | null;
  cohort: PublicCohort | null;
}) {
  return (
    <div className="relative mx-auto h-[26rem] w-full max-w-[30rem] sm:h-[28rem]">
      {/* Back layer: the notebook page with the three steps. */}
      <div
        aria-hidden
        className="parallax absolute left-0 top-0 w-[64%] [--drift:-40px]"
      >
        <div className="tilt ruled rounded-[1.25rem] border border-rule bg-paper p-5 pl-10 shadow-lift [--tilt:-5deg]">
          <span className="absolute inset-y-0 left-6 w-px bg-margin/60" />
          <p className="font-display text-small font-bold uppercase tracking-[0.14em] text-margin-text">
            Before the exam
          </p>
          <ol className="mt-3 space-y-2 font-display text-[1.0625rem] font-semibold text-ink">
            <li>1. Find your course</li>
            <li>
              2. Pay by <span className="hl">bKash</span>
            </li>
            <li>3. Meet on Google Meet</li>
          </ol>
        </div>
      </div>

      {/* Highlighter stroke + doodles. */}
      <svg
        aria-hidden
        viewBox="0 0 120 40"
        className="parallax absolute right-[2%] top-[24%] w-24 text-highlighter [--drift:-90px]"
      >
        <path
          d="M4 28 C 30 8, 60 34, 116 10"
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          strokeLinecap="round"
        />
      </svg>
      <svg
        aria-hidden
        viewBox="0 0 40 40"
        className="floaty absolute bottom-[4%] right-[8%] w-10 text-ballpoint [--tilt:12deg]"
      >
        <path
          d="M20 3 L24 15 L37 16 L27 24 L30 37 L20 30 L10 37 L13 24 L3 16 L16 15 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        aria-hidden
        viewBox="0 0 80 30"
        className="parallax absolute left-[66%] top-[8%] w-20 text-margin [--drift:-60px]"
      >
        <path
          d="M2 15 q 9 -14 18 0 t 18 0 t 18 0 t 18 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Middle layer: the next real class, as a ticket. */}
      {cohort ? (
        <div className="parallax absolute bottom-0 left-[4%] w-[64%] [--drift:-110px]">
          <Link
            href={`/classes/${cohort.code}`}
            className="tilt block rounded-[1.25rem] bg-ink p-4 text-white shadow-lift transition-transform duration-300 [--tilt:4deg] hover:[--tilt:1deg]"
          >
            <p className="flex items-center gap-1.5 text-small font-semibold text-highlighter">
              <UsersThree aria-hidden weight="bold" className="size-4" />
              Group class · {cohort.courseName}
            </p>
            <p className="mt-1 line-clamp-2 font-display text-[1.125rem] font-bold leading-snug">
              {cohort.title}
            </p>
            <p className="mt-1 text-[0.8125rem] text-white/65">
              {cohortWhenLabel(cohort.startAt, cohort.durationMinutes)}
            </p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <SeatMeter
                tone="dark"
                className="flex-1"
                capacity={cohort.capacity}
                taken={cohort.capacity - cohort.seats.left}
              />
              <Price
                amount={cohort.nextSeatPrice}
                per="seat"
                className="text-white [&_span]:text-white/60"
              />
            </div>
          </Link>
        </div>
      ) : null}

      {/* Front layer: the top real tutor. */}
      {tutor ? (
        <div
          className={`parallax absolute w-[62%] [--drift:-150px] ${
            cohort ? "right-0 top-[40%]" : "bottom-[8%] right-[4%]"
          }`}
        >
          <Link
            href={`/tutors/${tutor.slug}`}
            className="tilt block rounded-[1.25rem] border border-rule bg-paper p-3 shadow-lift transition-transform duration-300 [--tilt:-2deg] hover:[--tilt:0deg]"
          >
            <div className="flex items-center gap-3">
              {tutor.photoUrl ? (
                <img
                  src={tutor.photoUrl}
                  alt=""
                  width={56}
                  height={56}
                  className="size-14 shrink-0 rounded-card object-cover"
                />
              ) : (
                <span
                  aria-hidden
                  className="size-14 shrink-0 rounded-card bg-linear-135 from-ballpoint-soft to-ballpoint/45"
                />
              )}
              <div className="min-w-0">
                <p className="truncate font-semibold">{tutor.name}</p>
                <p className="truncate text-[0.8125rem] text-muted">
                  {[tutor.department, tutor.university].filter(Boolean).join(", ") ||
                    "University student"}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <Stamp>Uni email checked</Stamp>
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
        <div
          aria-hidden
          className="parallax absolute bottom-[10%] right-[6%] w-[58%] [--drift:-130px]"
        >
          <div className="tilt rounded-[1.25rem] bg-highlighter p-4 text-ink shadow-lift [--tilt:3deg]">
            <CalendarCheck aria-hidden weight="bold" className="size-7" />
            <p className="mt-2 font-display text-[1.25rem] font-bold leading-tight">
              Real times, in Dhaka time. Held for 15 minutes while you pay.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
