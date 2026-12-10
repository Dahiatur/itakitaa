/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { SESSION_MINUTES } from "@/config/booking";
import { CohortSummaryCard } from "@/components/cohorts/CohortSummaryCard";
import type { PublicCohort } from "@/server/services/cohort-service";
import type { PublicTutorProfile } from "@/server/services/search-service";

const reviewDate = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

function stars(rating: number): string {
  return "\u2605".repeat(Math.max(0, Math.min(5, rating)));
}

export function PublicTutorProfileView({
  tutor,
  booking,
  cohorts = [],
}: {
  tutor: PublicTutorProfile;
  booking: { href: string | null; nextSlotLabel: string | null };
  cohorts?: PublicCohort[];
}) {
  const studyLine = [tutor.department, tutor.university]
    .filter(Boolean)
    .join(" · ");
  const firstName = tutor.name.split(/\s+/)[0] || tutor.name;

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/search"
          className="text-sm font-semibold text-brand hover:text-brand-dark"
        >
          ← Back to all tutors
        </Link>

        <article className="mt-4 space-y-4">
          <header className="card p-5 sm:p-6">
            <div className="flex items-start gap-4">
              {tutor.photoUrl ? (
                <img
                  src={tutor.photoUrl}
                  alt={`${tutor.name}'s profile photo`}
                  className="h-20 w-20 shrink-0 rounded-full border border-line object-cover sm:h-24 sm:w-24"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-dashed border-line bg-cream text-[10px] text-muted sm:h-24 sm:w-24">
                  No photo
                </div>
              )}

              <div className="min-w-0">
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {tutor.name}
                </h1>
                {studyLine ? (
                  <p className="mt-1 text-sm leading-6 text-muted sm:text-base">
                    {studyLine}
                    {tutor.year ? ` · Year ${tutor.year}` : ""}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="pill bg-brand-soft text-brand-dark">
                    ৳{tutor.hourlyRate} / hour
                  </span>
                  <span className="pill bg-cream text-muted">
                    {tutor.isNew
                      ? "New tutor"
                      : `★ ${tutor.ratingAvg.toFixed(1)} · ${tutor.ratingCount} review${
                          tutor.ratingCount === 1 ? "" : "s"
                        }`}
                  </span>
                  <span className="pill bg-cream text-muted">
                    {tutor.sessionsCompleted > 0
                      ? `${tutor.sessionsCompleted} session${
                          tutor.sessionsCompleted === 1 ? "" : "s"
                        } completed`
                      : "No sessions yet"}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-line pt-4">
              {booking.href ? (
                <Link
                  href={booking.href}
                  className="btn-primary w-full sm:w-auto"
                >
                  Book a session
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-describedby="booking-note"
                  className="btn-primary w-full sm:w-auto"
                >
                  Book a session
                </button>
              )}
              <p
                id="booking-note"
                className="mt-2 text-sm leading-6 text-muted"
              >
                {booking.href
                  ? booking.nextSlotLabel
                    ? `Next open time: ${booking.nextSlotLabel} (Dhaka time). Sessions are ${SESSION_MINUTES} minutes.`
                    : `Pick a ${SESSION_MINUTES}-minute time that works for you.`
                  : `${firstName} hasn't published open times yet, so there's nothing to book today. Check back soon — we never show made-up slots.`}
              </p>
            </div>
          </header>

          <section className="card p-5 sm:p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
              About {firstName}
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-7 sm:text-base">
              {tutor.bio}
            </p>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
              Courses
            </h2>
            {tutor.courses.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {tutor.courses.map((course) => (
                  <li
                    key={`${course.courseName}-${course.universityCode ?? ""}`}
                    className="rounded-full border border-line bg-cream px-3 py-1 text-sm"
                  >
                    {course.courseName}
                    {course.universityCode ? (
                      <span className="text-muted">
                        {" "}
                        · {course.universityCode}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">
                Course details aren&apos;t available right now.
              </p>
            )}
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
              Demo video
            </h2>
            {tutor.videoUrl ? (
              <>
                <p className="mt-2 text-sm leading-6 text-muted">
                  A short clip of {firstName} explaining a concept, so you know
                  how they sound before you book.
                </p>
                <video
                  src={tutor.videoUrl}
                  controls
                  preload="metadata"
                  className="mt-3 w-full rounded-xl border border-line bg-black"
                />
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">
                The demo video isn&apos;t available right now.
              </p>
            )}
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
                Reviews
              </h2>
              {tutor.ratingCount > 0 ? (
                <span className="pill bg-cream text-muted">
                  {tutor.ratingAvg.toFixed(1)} / 5 from {tutor.ratingCount} review
                  {tutor.ratingCount === 1 ? "" : "s"}
                </span>
              ) : null}
            </div>

            {tutor.reviews.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {tutor.reviews.map((review) => (
                  <li
                    key={review.id}
                    className="rounded-xl border border-line bg-cream/60 px-4 py-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {review.reviewerName}
                      </span>
                      <span className="text-xs text-muted">
                        {reviewDate.format(review.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-accent" aria-label={`${review.rating} out of 5`}>
                      {stars(review.rating)}
                      <span className="text-line">
                        {stars(5 - review.rating)}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {review.courseName}
                    </p>
                    {review.comment ? (
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">
                        {review.comment}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-3 rounded-xl border border-dashed border-line bg-cream px-4 py-5 text-sm leading-6 text-muted">
                <p className="font-semibold text-ink">
                  Reviews open after a session.
                </p>
                <p className="mt-1">
                  Once a student finishes a paid session with {firstName}, their
                  review will appear here. We only show reviews from real
                  bookings, and we never write them ourselves.
                </p>
              </div>
            )}
          </section>

          {cohorts.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
                Upcoming group classes
              </h2>
              {cohorts.map((cohort) => (
                <CohortSummaryCard
                  key={cohort.id}
                  cohort={cohort}
                  showTutor={false}
                />
              ))}
            </section>
          ) : null}

          <section className="card p-5 sm:p-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">
              Weekly availability
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {booking.href
                ? booking.nextSlotLabel
                  ? `${firstName}'s next open time is ${booking.nextSlotLabel} (Dhaka time). All sessions are ${SESSION_MINUTES} minutes, and you pick a time on the booking page.`
                  : `Open a booking to pick a ${SESSION_MINUTES}-minute session.`
                : `${firstName} hasn't published open times yet. When weekly hours are added, you'll see the next available session here — we won't show made-up slots in the meantime.`}
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
