 
import { departmentDisplayName, universityYearLabel } from "@/lib/academics";
import { ArrowLeft, Star } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Price,
  Receipt,
  ReceiptRow,
  RatingStars,
  Stamp,
} from "@/components/kit";
import { SESSION_MINUTES } from "@/config/booking";
import { MIN_REVIEWS_FOR_RATING, shouldShowRating } from "@/lib/format";
import type { PublicCohort } from "@/server/services/cohort-service";
import type { PublicTutorProfile } from "@/server/services/search-service";
import { CohortSummaryCard } from "@/components/cohorts/CohortSummaryCard";
import { DemoVideo } from "./DemoVideo";
import { ShareButton } from "./ShareButton";

const reviewDate = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

/**
 * Public tutor profile. Proof first (checks, courses, demo), with the price
 * and the next real slot always in reach in a sticky bar on phones.
 */
export function PublicTutorProfileView({
  tutor,
  booking,
  cohorts = [],
}: {
  tutor: PublicTutorProfile;
  booking: { href: string | null; nextSlotLabel: string | null; sample?: boolean };
  cohorts?: PublicCohort[];
}) {
  const studyLine = [
    departmentDisplayName(tutor.department),
    universityYearLabel(tutor.university, tutor.year),
  ]
    .filter(Boolean)
    .join(" · ");
  const firstName = tutor.name.split(/\s+/)[0] || tutor.name;
  const showRating = shouldShowRating(tutor.ratingCount);
  const bookingNote = booking.sample
    ? "This is a sample profile, so booking is turned off in the preview."
    : booking.href
    ? booking.nextSlotLabel
      ? `Next free: ${booking.nextSlotLabel} · ${SESSION_MINUTES} min`
      : `Choose a ${SESSION_MINUTES}-minute time on the next step.`
    : `${firstName} has no open times at the moment. Please check back soon.`;

  return (
    <div className="container-page pb-32 pt-4 sm:pt-6 md:pb-12">
      <div className="flex items-center justify-between">
        <Link
          href="/search"
          className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-card px-2 text-small font-semibold text-ballpoint hover:bg-ballpoint-soft"
        >
          <ArrowLeft aria-hidden className="size-4" /> All tutors
        </Link>
        <ShareButton
          title={`${tutor.name} · itakitaa`}
          path={`/tutors/${tutor.slug}`}
        />
      </div>

      <div className="mt-3 grid gap-10 md:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        <article className="min-w-0">
          <header className="grid gap-6 xl:grid-cols-[20rem_minmax(0,1fr)] xl:gap-10 2xl:grid-cols-[24rem_minmax(0,1fr)]">
            <div className="relative w-full max-w-md xl:max-w-none">
              {/* A tall portrait: the tutor is the first thing on the page. */}
              <Avatar
                name={tutor.name}
                photoUrl={tutor.photoUrl}
                alt={tutor.photoUrl ? `${tutor.name}'s profile photo` : ""}
                className="aspect-5/4 w-full rounded-[1.5rem] text-[6rem] sm:aspect-square xl:aspect-4/5"
              />
              {tutor.videoUrl ? (
                <span className="absolute bottom-3 left-3 rounded-lg bg-paper p-1.5 shadow-card">
                  <Stamp animate>Demo reviewed</Stamp>
                </span>
              ) : null}
            </div>

            <div className="min-w-0 self-center">
              <h1 className="text-[2.25rem] font-bold leading-[1.05] text-balance sm:text-[3.25rem]">
                {tutor.name}
              </h1>
              {studyLine ? (
                <p className="mt-2 text-title text-muted">{studyLine}</p>
              ) : null}

              <dl className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-3 border-y border-rule py-4">
                <div>
                  <dt className="sr-only">Rating</dt>
                  <dd>
                    {showRating ? (
                      <a href="#reviews-heading" className="group flex flex-wrap items-center gap-2">
                        <RatingStars value={tutor.ratingAvg} size="size-5" />
                        <span className="font-display text-title font-bold">
                          {tutor.ratingAvg.toFixed(1)}
                        </span>
                        <span className="text-small text-muted underline-offset-2 group-hover:underline">
                          {tutor.ratingCount} reviews
                        </span>
                      </a>
                    ) : (
                      <Badge tone="brand">
                        {tutor.ratingCount === 0
                          ? "New tutor"
                          : `${tutor.ratingCount} review${tutor.ratingCount === 1 ? "" : "s"} so far`}
                      </Badge>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">Sessions</dt>
                  <dd className="flex items-baseline gap-1.5">
                    <span className="font-display text-title font-bold">
                      {tutor.sessionsCompleted}
                    </span>
                    <span className="text-small text-muted">
                      session{tutor.sessionsCompleted === 1 ? "" : "s"} completed
                    </span>
                  </dd>
                </div>
              </dl>

              <section className="mt-5" aria-labelledby="about-heading">
                <h2 id="about-heading" className="sr-only">
                  About {firstName}
                </h2>
                <p className="max-w-[62ch] whitespace-pre-line text-[1.125rem] leading-relaxed wrap-break-word">
                  {tutor.bio}
                </p>
              </section>
            </div>
          </header>

          <section className="mt-12" aria-labelledby="courses-heading">
            <h2 id="courses-heading" className="text-[1.5rem] font-bold">
              Courses {firstName} teaches
            </h2>
            {tutor.courses.length > 0 ? (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {tutor.courses.map((course) => (
                  <li
                    key={`${course.courseName}-${course.universityCode ?? ""}`}
                    className="flex flex-col rounded-[1rem] border border-rule bg-paper p-4"
                  >
                    <h3 className="font-bold leading-snug">{course.courseName}</h3>
                    {course.universityCode ? (
                      <p className="text-small text-muted">{course.universityCode}</p>
                    ) : null}
                    <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                      <Price amount={tutor.hourlyRate} per="hour" />
                      {booking.href && !booking.sample ? (
                        <ButtonLink
                          href={`${booking.href}?course=${encodeURIComponent(course.courseName)}`}
                          size="sm"
                          aria-label={`Book a session for ${course.courseName}`}
                        >
                          Book
                        </ButtonLink>
                      ) : (
                        <Button size="sm" disabled aria-label={`Booking unavailable for ${course.courseName}`}>
                          Book
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-muted">
                We couldn&apos;t load this tutor&apos;s courses. Please refresh the page.
              </p>
            )}
          </section>

          {tutor.videoUrl ? (
            <section className="mt-12 max-w-3xl" aria-labelledby="demo-heading">
              <h2 id="demo-heading" className="text-[1.5rem] font-bold">
                Hear how {firstName} explains
              </h2>
              <div className="mt-4">
                <DemoVideo src={tutor.videoUrl} tutorFirstName={firstName} />
              </div>
            </section>
          ) : null}

          {cohorts.length > 0 ? (
            <section className="mt-12" aria-labelledby="classes-heading">
              <h2 id="classes-heading" className="text-[1.5rem] font-bold">
                Upcoming group classes
              </h2>
              <p className="mt-1 text-muted">
                Join a small group class with {firstName} for less than a one-on-one session.
              </p>
              <div className="mt-3 grid gap-3">
                {cohorts.map((cohort) => (
                  <CohortSummaryCard
                    key={cohort.id}
                    cohort={cohort}
                    showTutor={false}
                  />
                ))}
              </div>
            </section>
          ) : null}

          <section className="mt-12" aria-labelledby="reviews-heading">
            <h2 id="reviews-heading" className="scroll-mt-24 text-[1.5rem] font-bold">
              Reviews
            </h2>
            {tutor.reviews.length > 0 ? (
              <ul className="mt-4 grid gap-3 xl:grid-cols-2">
                {tutor.reviews.map((review) => (
                  <li key={review.id} className="rounded-[1rem] border border-rule p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold">
                        {review.reviewerName}
                      </span>
                      <span className="text-small text-muted">
                        {reviewDate.format(review.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 flex items-center gap-2 text-small text-muted">
                      <RatingStars value={review.rating} />
                      {review.courseName}
                    </p>
                    {review.comment ? (
                      <p className="mt-2 whitespace-pre-wrap wrap-break-word">
                        {review.comment}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-muted">
                No reviews yet. Only students who have completed a session can
                leave a review, and the rating appears once {firstName} has{" "}
                {MIN_REVIEWS_FOR_RATING}.
              </p>
            )}
          </section>
        </article>

        {/* Desktop: booking card beside the profile. */}
        <aside className="hidden md:block">
          <Receipt className="sticky top-24">
            <Price
              amount={tutor.hourlyRate}
              per="hour"
              className="text-[1.75rem]"
            />
            <p className="mt-2 text-small text-muted">{bookingNote}</p>
            <div className="mt-3">
              <ReceiptRow label="Session" value={`${SESSION_MINUTES} min on Google Meet`} />
              <ReceiptRow label="Pay with" value="bKash" />
              <ReceiptRow label="Tutor is paid" value="After the session" />
            </div>
            <BookAction
              href={booking.href}
              sample={booking.sample}
              className="mt-4"
              block
            />
            <p className="mt-3 text-small text-muted">
              Your payment is held until the session takes place. If your tutor
              doesn&apos;t attend, you receive a full refund.
            </p>
            <p className="mt-3 text-center">
              <span className="stamp">Payment held by itakitaa</span>
            </p>
          </Receipt>
        </aside>
      </div>

      {/* Phones: sticky bar above the bottom navigation. */}
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 border-t border-rule bg-paper/95 px-4 py-2.5 backdrop-blur-sm md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <Price
              amount={tutor.hourlyRate}
              per="hour"
              className="text-title"
            />
            <p className="truncate text-small text-muted">
              {booking.nextSlotLabel
                ? `Next: ${booking.nextSlotLabel}`
                : bookingNote}
            </p>
          </div>
          <BookAction href={booking.href} sample={booking.sample} />
        </div>
      </div>
    </div>
  );
}

function BookAction({
  href,
  sample,
  block,
  className,
}: {
  href: string | null;
  sample?: boolean;
  block?: boolean;
  className?: string;
}) {
  if (sample) {
    return (
      <Button disabled block={block} className={className}>
        Sample profile
      </Button>
    );
  }
  return href ? (
    <ButtonLink href={href} block={block} className={className}>
      Book a session
    </ButtonLink>
  ) : (
    <Button disabled block={block} className={className}>
      No open times
    </Button>
  );
}
