import { ArrowRight, Star } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Avatar, Price, Stamp, cx } from "@/components/kit";
import { departmentDisplayName, universityYearLabel } from "@/lib/academics";
import { flyerPaper, flyerTilt } from "@/lib/flyer";
import { shouldShowRating } from "@/lib/format";
import type { PublicTutorSearchResult } from "@/server/services/search-service";

/**
 * Tutor card for the home carousel, drawn as a pasted tuition handbill (D075):
 * coloured paper, a strip of paste, the photo pinned on, and tear-off tabs
 * carrying the courses they teach. Stars only after 3 reviews.
 */
export function TutorProfileCard({
  tutor,
}: {
  tutor: PublicTutorSearchResult;
}) {
  const dept = departmentDisplayName(tutor.department);
  const uniYear = universityYearLabel(tutor.university, tutor.year);
  const showRating = shouldShowRating(tutor.ratingCount);
  const tabs = tutor.courses.slice(0, 4).map((c) => c.universityCode ?? c.courseName);

  return (
    <Link
      href={`/tutors/${tutor.slug}`}
      style={{ "--tilt": flyerTilt(tutor.slug) } as CSSProperties}
      className={cx(
        "flyer group flex h-full flex-col text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint",
        flyerPaper(tutor.slug),
      )}
    >
      <div className="flex flex-1 flex-col px-4 pb-4 pt-6">
        <div className="flex items-start gap-3">
          <Avatar
            name={tutor.name}
            photoUrl={tutor.photoUrl}
            className="size-16 shrink-0 -rotate-3 rounded-md border-4 border-white text-title shadow-md"
          />
          <div className="min-w-0">
            <p className="font-display text-[1.375rem] font-bold leading-tight text-balance">
              {tutor.name}
            </p>
            {dept ? <p className="text-small font-semibold">{dept}</p> : null}
            {uniYear ? <p className="text-small text-ink/75">{uniYear}</p> : null}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Stamp>Verified tutor</Stamp>
          {tutor.isNew ? (
            <span className="rounded-full bg-ink px-2.5 py-0.5 text-[0.75rem] font-bold text-white">New</span>
          ) : null}
        </div>
        {tutor.bio ? (
          <p className="mt-3 line-clamp-3 text-small text-ink/85">{tutor.bio}</p>
        ) : null}
        <div className="mt-auto pt-4">
          {showRating ? (
            <p className="mb-1 flex items-center gap-1.5 text-small font-semibold">
              <Star aria-hidden weight="fill" className="size-4" />
              {tutor.ratingAvg.toFixed(1)}
              <span className="font-normal text-ink/70">
                ({tutor.ratingCount} {tutor.ratingCount === 1 ? "review" : "reviews"})
              </span>
            </p>
          ) : null}
          <div className="flex items-end justify-between">
            <Price amount={tutor.hourlyRate} per="hour" className="text-[1.75rem] [&_span]:text-ink/70" />
            <span className="flex items-center gap-1 text-small font-bold">
              View profile
              <ArrowRight
                aria-hidden
                weight="bold"
                className="size-4 transition-transform duration-300 group-hover:translate-x-1"
              />
            </span>
          </div>
        </div>
      </div>
      {tabs.length > 0 ? (
        <div className="tear-tabs">
          {tabs.map((code) => (
            <span key={code} className="tear-tab-hover">
              <span>{code}</span>
            </span>
          ))}
        </div>
      ) : null}
    </Link>
  );
}
