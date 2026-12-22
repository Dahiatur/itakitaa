 
import { departmentDisplayName, universityYearLabel } from "@/lib/academics";
import { ArrowLeft, Star } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Chip,
  Price,
  Receipt,
  ReceiptRow,
  Stamp,
  VerifiedMark,
} from "@/components/kit";
import { SESSION_MINUTES } from "@/config/booking";
import { findUniversityByName } from "@/config/universities";
import { MIN_REVIEWS_FOR_RATING, shouldShowRating } from "@/lib/format";
import { subjectsForTutor } from "@/lib/seo-landing";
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

      <div className="mt-3 grid gap-8 md:grid-cols-[minmax(0,1fr)_18rem]">
        <article className="min-w-0">
          <header className="flex items-start gap-4">
            <Avatar
              name={tutor.name}
              photoUrl={tutor.photoUrl}
              alt={tutor.photoUrl ? `${tutor.name}'s profile photo` : ""}
              className="size-20 rounded-[1rem] text-[1.75rem] sm:size-22"
            />
            <div className="min-w-0">
              <h1 className="text-[1.75rem] font-bold sm:text-[2.25rem]">
                {tutor.name} <VerifiedMark className="align-middle" />
              </h1>
              {studyLine ? (
                <p className="mt-0.5 text-muted">{studyLine}</p>
              ) : null}
              {tutor.videoUrl ? (
                <div className="mt-2">
                  <Stamp animate>Demo reviewed</Stamp>
                </div>
              ) : null}
            </div>
          </header>

          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-y border-rule py-3">
            <div className="flex items-baseline gap-1.5">
              <dt className="sr-only">Rating</dt>
              <dd className="flex items-baseline gap-1.5">
                {showRating ? (
                  <>
                    <Star
                      aria-hidden
                      weight="fill"
                      className="size-4 self-center"
                    />
                    <span className="font-display text-title font-bold">
                      {tutor.ratingAvg.toFixed(1)}
                    </span>
                    <span className="text-small text-muted">
                      from {tutor.ratingCount} reviews
                    </span>
                  </>
                ) : (
                  <Badge tone="brand">
                    {tutor.ratingCount === 0
                      ? "New tutor"
                      : `${tutor.ratingCount} review${tutor.ratingCount === 1 ? "" : "s"} so far`}
                  </Badge>
                )}
              </dd>
            </div>
            <div className="flex items-baseline gap-1.5">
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

          <section className="mt-6" aria-labelledby="about-heading">
            <h2 id="about-heading" className="text-title font-bold">
              About {firstName}
            </h2>
            <p className="mt-2 whitespace-pre-line border-l-[3px] border-rule pl-3">
              {tutor.bio}
            </p>
          </section>

          <section className="mt-6" aria-labelledby="courses-heading">
            <h2 id="courses-heading" className="text-title font-bold">
              Courses {firstName} teaches
            </h2>
            {tutor.courses.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {tutor.courses.map((course) => (
                  <li
                    key={`${course.courseName}-${course.universityCode ?? ""}`}
                  >
                    <Chip>
                      {course.courseName}
                      {course.universityCode ? (
                        <span className="text-muted">
                          · {course.universityCode}
                        </span>
                      ) : null}
                    </Chip>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-muted">
                We couldn&apos;t load this tutor&apos;s courses. Please refresh the page.
              </p>
            )}
            <MoreTutorsLinks tutor={tutor} />
          </section>

          <section className="mt-6" aria-labelledby="demo-heading">
            <h2 id="demo-heading" className="text-title font-bold">
              Hear how {firstName} explains
            </h2>
            {tutor.videoUrl ? (
              <div className="mt-3">
                <DemoVideo src={tutor.videoUrl} tutorFirstName={firstName} />
              </div>
            ) : (
              <p className="mt-2 text-muted">
                The video couldn&apos;t be loaded. Please refresh the page.
              </p>
            )}
          </section>

          {cohorts.length > 0 ? (
            <section className="mt-8" aria-labelledby="classes-heading">
              <h2 id="classes-heading" className="text-title font-bold">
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

          <section className="mt-8" aria-labelledby="reviews-heading">
            <h2 id="reviews-heading" className="text-title font-bold">
              Reviews
            </h2>
            {tutor.reviews.length > 0 ? (
              <ul className="mt-3 divide-y divide-rule border-y border-rule">
                {tutor.reviews.map((review) => (
                  <li key={review.id} className="py-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold">
                        {review.reviewerName}
                      </span>
                      <span className="text-small text-muted">
                        {reviewDate.format(review.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 flex items-center gap-2 text-small text-muted">
                      <span
                        role="img"
                        aria-label={`${review.rating} out of 5`}
                        className="tracking-[0.1em] text-ink"
                      >
                        {"★".repeat(Math.max(0, Math.min(5, review.rating)))}
                        <span className="text-rule">
                          {"★".repeat(
                            5 - Math.max(0, Math.min(5, review.rating)),
                          )}
                        </span>
                      </span>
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

/** Links to the subject and university pages this tutor appears on (D073). */
function MoreTutorsLinks({ tutor }: { tutor: PublicTutorProfile }) {
  const university = findUniversityByName(tutor.university);
  const links = [
    ...subjectsForTutor(tutor).map((subject) => ({
      href: `/subjects/${subject.slug}`,
      label: `More ${subject.shortName} tutors`,
    })),
    ...(university
      ? [{ href: `/universities/${university.slug}`, label: `More tutors from ${university.shortName}` }]
      : []),
  ];
  if (links.length === 0) return null;
  return (
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-small">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="font-semibold text-ballpoint underline-offset-2 hover:underline"
        >
          {link.label}
        </Link>
      ))}
    </p>
  );
}
