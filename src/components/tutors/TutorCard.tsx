/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { PublicTutorSearchResult } from "@/server/services/search-service";

export function TutorCard({ tutor }: { tutor: PublicTutorSearchResult }) {
  const studyLine = [tutor.department, tutor.university]
    .filter(Boolean)
    .join(" · ");
  const shownCourses = tutor.courses.slice(0, 3);
  const extraCourses = tutor.courses.length - shownCourses.length;

  return (
    <Link
      href={`/tutors/${tutor.slug}`}
      className="card block p-4 transition hover:border-brand/40 hover:shadow-md focus:outline-hidden focus:ring-2 focus:ring-brand/30 sm:p-5"
    >
      <div className="flex items-start gap-3 sm:gap-4">
        {tutor.photoUrl ? (
          <img
            src={tutor.photoUrl}
            alt={`${tutor.name}'s profile photo`}
            className="h-16 w-16 shrink-0 rounded-full border border-line object-cover sm:h-20 sm:w-20"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-dashed border-line bg-cream text-[10px] text-muted sm:h-20 sm:w-20">
            No photo
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              <h3 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
                {tutor.name}
              </h3>
              {studyLine ? (
                <p className="mt-0.5 text-sm text-muted">
                  {studyLine}
                  {tutor.year ? ` · Year ${tutor.year}` : ""}
                </p>
              ) : null}
            </div>
            <span className="pill bg-brand-soft text-brand-dark">
              ৳{tutor.hourlyRate}/hr
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {tutor.isNew ? (
              <span className="font-semibold text-brand-dark">New tutor</span>
            ) : (
              <span className="font-semibold">
                ★ {tutor.ratingAvg.toFixed(1)}{" "}
                <span className="font-normal text-muted">
                  ({tutor.ratingCount} review
                  {tutor.ratingCount === 1 ? "" : "s"})
                </span>
              </span>
            )}
            {tutor.sessionsCompleted > 0 ? (
              <span className="text-muted">
                {tutor.sessionsCompleted} session
                {tutor.sessionsCompleted === 1 ? "" : "s"} completed
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {shownCourses.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {shownCourses.map((course) => (
            <li
              key={`${course.courseName}-${course.universityCode ?? ""}`}
              className="max-w-full truncate rounded-full border border-line bg-cream px-2.5 py-1 text-xs"
            >
              {course.courseName}
              {course.universityCode ? (
                <span className="text-muted"> · {course.universityCode}</span>
              ) : null}
            </li>
          ))}
          {extraCourses > 0 ? (
            <li className="rounded-full border border-line bg-white px-2.5 py-1 text-xs text-muted">
              +{extraCourses} more
            </li>
          ) : null}
        </ul>
      ) : null}

      {tutor.bio ? (
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">
          {tutor.bio}
        </p>
      ) : null}
    </Link>
  );
}
