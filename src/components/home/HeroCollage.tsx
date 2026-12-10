import { universityShortName } from "@/lib/academics";
import {
  CalendarCheck,
  Star,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Avatar, Illustration, Price, Stamp } from "@/components/kit";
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
    <div className="relative mx-auto h-[22rem] w-full max-w-[32rem] sm:h-[25rem]">
      {/* Back layer: the drawing of two students studying (D054). */}
      <div className="absolute inset-x-0 top-0">
        <Illustration name="hero-study" priority className="w-full" />
      </div>

      {/* Front layer: the top real tutor. */}
      {tutor ? (
        <div className="parallax absolute bottom-[2%] right-0 w-[66%] [--drift:-80px]">
          <Link
            href={`/tutors/${tutor.slug}`}
            className="tilt block rounded-[1.25rem] border border-rule bg-paper p-3 shadow-lift transition-transform duration-300 [--tilt:-2deg] hover:[--tilt:0deg]"
          >
            <div className="flex items-center gap-3">
              <Avatar
                name={tutor.name}
                photoUrl={tutor.photoUrl}
                className="size-14 rounded-card text-title"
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
                  <Star
                    aria-hidden
                    weight="fill"
                    className="size-4 text-ballpoint"
                  />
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
              Choose a time and we&apos;ll hold it for 15 minutes while you pay.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
