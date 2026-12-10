/* eslint-disable @next/next/no-img-element */
import { ArrowRight, Star } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { Price, Stamp } from "@/components/kit";
import { shouldShowRating } from "@/lib/format";
import type { PublicTutorSearchResult } from "@/server/services/search-service";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/**
 * Tall tutor card for the home carousel: a big real photo, what was checked,
 * the courses they teach, and the price. Stars only after 3 reviews.
 */
export function TutorProfileCard({ tutor }: { tutor: PublicTutorSearchResult }) {
  const where = [tutor.department, tutor.university].filter(Boolean).join(", ");
  const showRating = shouldShowRating(tutor.ratingCount);
  const courses = tutor.courses.slice(0, 3);
  const more = tutor.courses.length - courses.length;

  return (
    <Link
      href={`/tutors/${tutor.slug}`}
      className="lift group flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-rule bg-paper focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-ballpoint-soft">
        {tutor.photoUrl ? (
          <img
            src={tutor.photoUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <span
            aria-hidden
            className="flex size-full items-center justify-center bg-linear-135 from-ballpoint-soft to-ballpoint/40 font-display text-[3.5rem] font-extrabold text-ballpoint/70"
          >
            {initials(tutor.name)}
          </span>
        )}
        <Stamp className="absolute left-3 top-3 bg-paper/95 [--tilt:-4deg]">
          Uni email checked
        </Stamp>
        {tutor.isNew ? (
          <span className="absolute right-3 top-3 rounded-full bg-highlighter px-2.5 py-1 text-[0.75rem] font-bold text-ink">
            New
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-display text-title font-bold">{tutor.name}</p>
            {where || tutor.year ? (
              <p className="truncate text-small text-muted">
                {[where, tutor.year ? `Year ${tutor.year}` : ""].filter(Boolean).join(" · ")}
              </p>
            ) : null}
          </div>
          {showRating ? (
            <span className="flex shrink-0 items-center gap-1 text-small font-semibold">
              <Star aria-hidden weight="fill" className="size-4 text-ballpoint" />
              {tutor.ratingAvg.toFixed(1)}
              <span className="font-normal text-muted">({tutor.ratingCount})</span>
            </span>
          ) : null}
        </div>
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
              <li className="rounded-full px-1 py-1 text-[0.8125rem] text-muted">+{more} more</li>
            ) : null}
          </ul>
        ) : null}
        <div className="mt-auto flex items-end justify-between pt-4">
          <Price amount={tutor.hourlyRate} per="hour" className="text-title" />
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
    </Link>
  );
}
