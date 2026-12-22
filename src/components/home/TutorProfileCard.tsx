import { ArrowRight, Star } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Avatar, Price, Stamp } from "@/components/kit";
import { departmentDisplayName, universityYearLabel } from "@/lib/academics";
import { shouldShowRating } from "@/lib/format";
import type { PublicTutorSearchResult } from "@/server/services/search-service";

/**
 * Tall tutor card for the home carousel: a big real photo, what was checked,
 * the courses they teach, and the price. Stars only after 3 reviews.
 */
export function TutorProfileCard({
  tutor,
}: {
  tutor: PublicTutorSearchResult;
}) {
  const dept = departmentDisplayName(tutor.department);
  const uniYear = universityYearLabel(tutor.university, tutor.year);
  const showRating = shouldShowRating(tutor.ratingCount);
  const courses = tutor.courses.slice(0, 3);
  const more = tutor.courses.length - courses.length;

  return (
    <Link
      href={`/tutors/${tutor.slug}`}
      className="lift group flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-rule bg-paper focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-ballpoint-soft">
        <Avatar
          name={tutor.name}
          photoUrl={tutor.photoUrl}
          className="size-full text-[2.75rem] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <Stamp className="absolute left-3 top-3 bg-paper/95 [--tilt:-4deg]">
          Verified tutor
        </Stamp>
        {tutor.isNew ? (
          <span className="absolute right-3 top-3 rounded-full bg-highlighter px-2.5 py-1 text-[0.75rem] font-bold text-ink">
            New
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="font-display text-title font-bold leading-snug text-balance">
          {tutor.name}
        </p>
        {dept ? (
          <p className="mt-1 text-small font-semibold text-ink/80">{dept}</p>
        ) : null}
        {uniYear ? <p className="text-small text-muted">{uniYear}</p> : null}
        {tutor.bio ? (
          <p className="mt-2 line-clamp-2 break-words text-small text-ink/80">
            {tutor.bio}
          </p>
        ) : null}
        {courses.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Teaches">
            {courses.map((course) => (
              <li
                key={course.courseName}
                className="rounded-full bg-panel px-2.5 py-1 text-[0.8125rem] font-semibold text-ink"
              >
                {course.courseName}
              </li>
            ))}
            {more > 0 ? (
              <li className="rounded-full px-1 py-1 text-[0.8125rem] text-muted">
                +{more} more
              </li>
            ) : null}
          </ul>
        ) : null}
        <div className="mt-auto pt-4">
          {showRating ? (
            <p className="mb-1.5 flex items-center gap-1.5 text-body font-semibold">
              <Star
                aria-hidden
                weight="fill"
                className="size-5 text-ballpoint"
              />
              {tutor.ratingAvg.toFixed(1)}
              <span className="font-normal text-muted">
                ({tutor.ratingCount}{" "}
                {tutor.ratingCount === 1 ? "review" : "reviews"})
              </span>
            </p>
          ) : null}
          <div className="flex items-end justify-between">
            <Price
              amount={tutor.hourlyRate}
              per="hour"
              className="text-[1.5rem]"
            />
            <span className="flex items-center gap-1 text-small font-semibold text-ballpoint">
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
    </Link>
  );
}
