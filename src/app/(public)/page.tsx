import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import {
  ArrowRight,
  ChatCircleText,
  Lightning,
  MagnifyingGlass,
  ShieldCheck,
  VideoCamera,
  Wallet,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { FaqList } from "@/components/home/FaqList";
import { studentFaqs } from "@/config/faqs";
import { CohortSummaryCard } from "@/components/cohorts/CohortSummaryCard";
import { CourseShowcaseCard } from "@/components/home/CourseShowcaseCard";
import { EarningsCalculator } from "@/components/home/EarningsCalculator";
import { getCommissionRates, getPlatformSettings } from "@/server/settings-cache";
import { HeroCollage } from "@/components/home/HeroCollage";
import { RefundLadder } from "@/components/home/RefundLadder";
import { ReviewCard } from "@/components/home/ReviewCard";
import { TutorProfileCard } from "@/components/home/TutorProfileCard";
import {
  ButtonLink,
  Carousel,
  CourseSearch,
  EmptyState,
  Highlight,
  Marquee,
  Illustration,
} from "@/components/kit";
import { authOptions } from "@/lib/auth";
import {
  TUTOR_NO_SHOW_GOODWILL_BDT,
} from "@/config/payments";
import { policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";
import { landingStatItems } from "@/lib/landing";
import { logger } from "@/lib/logger";
import { MAX_HOURLY_RATE, MIN_HOURLY_RATE } from "@/lib/validation/tutor";
import { listOpenCohorts } from "@/server/services/cohort-service";
import {
  getCourseShowcase,
  getFeaturedTutors,
  getLandingStats,
  getReviewHighlights,
} from "@/server/services/landing-service";

/** Reviews show as a row only once there are enough to not look thin. */
const MIN_REVIEWS_FOR_SECTION = 3;

export const dynamic = "force-dynamic";

const appUrl = getAppUrl();

export const metadata: Metadata = {
  title: { absolute: "itakitaa — find a student who gets it" },
  description:
    "1-on-1 peer tutoring from verified university students in Bangladesh. Search your course, book a time, pay with bKash and meet on Google Meet.",
  alternates: { canonical: appUrl },
  openGraph: {
    type: "website",
    url: appUrl,
    title: "itakitaa — find a student who gets it",
    description:
      "Peer tutoring from verified university students in Bangladesh. Same syllabus, same exam pressure, someone who actually gets it.",
  },
  twitter: {
    card: "summary",
    title: "itakitaa — find a student who gets it",
    description:
      "Learn from seniors who already passed your course. Book a time, pay with bKash, meet on Google Meet.",
  },
};



export default async function HomePage() {
  const [
    statsResult,
    featuredResult,
    coursesResult,
    sessionResult,
    cohortsResult,
    reviewsResult,
  ] = await Promise.allSettled([
    getLandingStats(),
    getFeaturedTutors(8),
    getCourseShowcase(12),
    getServerSession(authOptions),
    listOpenCohorts({ take: 8 }),
    getReviewHighlights(8),
  ]);
  const [rates, { design }] = await Promise.all([getCommissionRates(), getPlatformSettings()]);
  // Admin-set hero text (D060); empty fields keep the built-in copy.
  const customHeadline = design.heroHeadline !== "";
  const heroHeadline = customHeadline
    ? design.heroHeadline
    : "Stuck on a course? Learn it from a senior who";
  const heroHighlight = customHeadline ? design.heroHighlight : design.heroHighlight || "already passed it.";
  const heroSubheading =
    design.heroSubheading ||
    "Learn from verified university seniors, one-on-one or in small groups on Google Meet. Pay with bKash, and get a full refund if your tutor doesn't attend.";

  for (const [label, result] of [
    ["Landing stats unavailable", statsResult],
    ["Featured tutors unavailable", featuredResult],
    ["Course showcase unavailable", coursesResult],
    ["Open classes unavailable", cohortsResult],
    ["Review highlights unavailable", reviewsResult],
  ] as const) {
    if (result.status === "rejected") {
      logger.warn(label, {
        error:
          result.reason instanceof Error
            ? result.reason.message
            : String(result.reason),
      });
    }
  }

  const stats = statsResult.status === "fulfilled" ? statsResult.value : null;
  const featured =
    featuredResult.status === "fulfilled" ? featuredResult.value : [];
  const showcase =
    coursesResult.status === "fulfilled" ? coursesResult.value : [];
  const courses = showcase.slice(0, 6).map((course) => course.label);
  const cohorts =
    cohortsResult.status === "fulfilled" ? cohortsResult.value : [];
  const reviews =
    reviewsResult.status === "fulfilled" ? reviewsResult.value : [];
  const statItems = stats ? landingStatItems(stats) : [];
  const hasTutors = Boolean(stats && stats.tutorCount > 0);
  const user =
    sessionResult.status === "fulfilled"
      ? sessionResult.value?.user
      : undefined;

  // Signed-in people get a shortcut to where they work, not "create an account".
  const signedInCta =
    user?.role === "ADMIN"
      ? { href: "/admin", label: "Open admin console" }
      : user?.role === "TUTOR"
        ? { href: "/tutor", label: "Open your dashboard" }
        : user
          ? { href: "/dashboard", label: "Your dashboard" }
          : null;

  return (
    <div>
      {/* 1. Hero + course search: the main action, above the fold. */}
      <section className="ruled relative overflow-hidden border-b border-rule">
        <div className="container-page grid items-center gap-10 pb-12 pt-10 sm:pt-16 lg:grid-cols-[1.1fr_1fr] lg:pb-20">
          {/* The hero is a pasted yellow handbill (D075); its tear-off tabs are popular courses. */}
          <div className="flyer bg-flyer-marigold text-ink [--tilt:-1deg] hover:![transform:rotate(var(--tilt))]">
            <div className="px-5 pb-6 pt-8 sm:px-8 sm:pt-10">
            <p className="motion-safe:animate-[reveal-up_600ms_var(--ease-out)_both] inline-flex items-center gap-2 rounded-full border border-ink/20 bg-paper px-3 py-1 text-small font-semibold text-ink">
              <span className="size-2 rounded-full bg-highlighter ring-2 ring-highlighter-ink/30" />
              Peer tutoring for university students
            </p>
            <h1 className="mt-4 max-w-[16ch] text-display font-bold text-balance motion-safe:animate-[reveal-up_700ms_var(--ease-out)_80ms_both] sm:text-[3.5rem]">
              {heroHeadline}
              {heroHighlight ? (
                <>
                  {" "}
                  <Highlight swipe className="[--color-highlighter:var(--color-paper)]">{heroHighlight}</Highlight>
                </>
              ) : null}
            </h1>
            <p className="mt-4 max-w-xl text-[1.0625rem] text-ink/80 motion-safe:animate-[reveal-up_700ms_var(--ease-out)_160ms_both]">
              {heroSubheading}
            </p>
            <div className="motion-safe:animate-[reveal-up_700ms_var(--ease-out)_240ms_both]">
              <CourseSearch courses={courses} className="mt-6 max-w-xl" />
            </div>
            {statItems.length > 0 ? (
              <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
                {statItems.map((item) => (
                  <div key={item.label} className="flex items-baseline gap-1.5">
                    <dt className="font-display text-title font-bold">
                      {item.value}
                    </dt>
                    <dd className="text-small text-ink/75">{item.label}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-6 max-w-xl text-small text-ink/75">
                We&apos;re onboarding our first tutors. Every profile you see
                here has been verified by our team.
              </p>
            )}
            {signedInCta ? (
              <ButtonLink
                href={signedInCta.href}
                variant="secondary"
                className="mt-6"
              >
                {signedInCta.label}
              </ButtonLink>
            ) : null}
            </div>
            {courses.length > 0 ? (
              <nav aria-label="Popular courses" className="tear-tabs [&>*]:min-h-[8.5rem]">
                {courses.slice(0, 6).map((course) => (
                  <Link
                    key={course}
                    href={`/search?${new URLSearchParams({ q: course })}`}
                    className="tear-tab-hover focus-visible:outline-3 focus-visible:outline-ballpoint"
                  >
                    <span className="max-h-[7.5rem] overflow-hidden text-ellipsis">{course}</span>
                  </Link>
                ))}
              </nav>
            ) : null}
          </div>
          <HeroCollage />
        </div>

        {/* Ticker of real courses people can tap straight into. */}
        {showcase.length >= 4 ? (
          <div className="border-t border-rule bg-paper/80 py-3 backdrop-blur-sm">
            <Marquee
              label="Courses taught on itakitaa"
              durationSeconds={Math.max(30, showcase.length * 5)}
              items={showcase.map((course) => (
                <Link
                  key={course.label}
                  href={`/search?${new URLSearchParams({ q: course.label })}`}
                  className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full border border-ink/15 bg-paper px-4 text-small font-semibold text-ink shadow-[0_1px_0_rgb(20_26_51/0.06),0_4px_10px_-4px_rgb(20_26_51/0.18)] transition-colors hover:border-ballpoint hover:text-ballpoint"
                >
                  <span aria-hidden className="size-1.5 rounded-full bg-ballpoint" />
                  {course.label}
                </Link>
              ))}
            />
          </div>
        ) : null}
      </section>

      {/* 2. Exam season: open group classes, when there are any. */}
      {design.homeClasses && cohorts.length > 0 ? (
        <section
          className="blueprint-grid relative overflow-hidden text-white"
          aria-labelledby="classes-heading"
        >
          <div className="container-page relative py-12 sm:py-16">
            <div className="reveal shimmer relative flex flex-wrap items-end justify-between gap-4 overflow-hidden rounded-card border border-white/15 bg-[rgb(8_24_80/0.45)] p-5 backdrop-blur-md [--glow:rgb(0_10_40/0.55)] [--shimmer-duration:8s] sm:p-7">
              <div className="max-w-xl">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-highlighter px-3 py-1 text-small font-bold text-ink">
                  <Lightning aria-hidden weight="fill" className="size-4" />
                  Group classes
                </p>
                <h2
                  id="classes-heading"
                  className="mt-3 text-[2rem] font-bold leading-[1.1] sm:text-[2.5rem]"
                >
                  Exams coming up? Join a small group class and pay less.
                </h2>
                <p className="mt-2 text-white/70">
                  A senior leads a focused session for a small group. Early
                  seats cost less, and if a class doesn&apos;t reach its minimum
                  size, everyone receives a full refund.
                </p>
              </div>
              <Link
                href="/classes"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-card px-3 font-semibold text-highlighter hover:bg-white/10"
              >
                See all classes <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
            <Carousel
              label="Open group classes"
              tone="dark"
              className="reveal mt-6 sm:[&>ul]:mx-0 sm:[&>ul]:scroll-px-0 sm:[&>ul]:px-0"
              itemClassName="w-[86%] sm:w-[48%] lg:w-[31%]"
            >
              {cohorts.map((cohort) => (
                <CohortSummaryCard
                  key={cohort.id}
                  cohort={cohort}
                  tone="dark"
                />
              ))}
            </Carousel>
          </div>
        </section>
      ) : null}

      {/* 3. Browse by course: the showcase. */}
      {design.homeCourses && showcase.length > 0 ? (
        <section
          className="container-page relative pt-14"
          aria-labelledby="courses-heading"
        >
          <div className="reveal">
            <h2 id="courses-heading" className="text-[1.75rem] font-bold sm:text-[2.25rem]">
              Browse by course
            </h2>
            <p className="mt-1 text-muted">
              See who teaches each course and when they&apos;re available.
            </p>
          </div>
          <Carousel
            label="Courses"
            className="reveal mt-6"
            itemClassName="w-[66%] sm:w-[38%] lg:w-[23.5%]"
          >
            {showcase.map((course, i) => (
              <CourseShowcaseCard key={course.label} course={course} index={i} />
            ))}
          </Carousel>
        </section>
      ) : null}

      {/* 4. Proof that exists before reviews do. */}
      <section
        className="container-page py-14"
        aria-labelledby="featured-heading"
      >
        <div className="reveal flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="featured-heading" className="text-[1.75rem] font-bold sm:text-[2.25rem]">
              Featured tutors
            </h2>
            <p className="mt-1 text-muted">
              Every tutor is verified: university email, profile photo and a
              short demo lesson.
            </p>
          </div>
          {featured.length > 0 ? (
            <ButtonLink href="/search" variant="ghost" className="-mr-2">
              See all tutors <ArrowRight aria-hidden className="size-4" />
            </ButtonLink>
          ) : null}
        </div>
        {featured.length > 0 ? (
          <Carousel label="Featured tutors" className="reveal mt-6">
            {featured.map((tutor) => (
              <TutorProfileCard key={tutor.id} tutor={tutor} />
            ))}
          </Carousel>
        ) : (
          <EmptyState
            className="mt-5"
            title="Tutors are on the way"
            action={
              <ButtonLink href="/register?role=tutor" variant="secondary">
                Apply as a tutor
              </ButtonLink>
            }
          >
            {hasTutors
              ? "We're reviewing the first tutor profiles. Please check back soon."
              : "We're reviewing our first tutor applications. If you can explain a difficult course clearly, we'd love to hear from you."}
          </EmptyState>
        )}
      </section>

      {/* 4b. Real reviews, only once there are a few. */}
      {design.homeReviews && reviews.length >= MIN_REVIEWS_FOR_SECTION ? (
        <section
          className="container-page pb-14"
          aria-labelledby="reviews-heading"
        >
          <h2 id="reviews-heading" className="reveal text-[1.75rem] font-bold sm:text-[2.25rem]">
            What students are saying
          </h2>
          <Carousel label="Student reviews" className="reveal mt-6">
            {reviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </Carousel>
        </section>
      ) : null}

      {/* 3. Is this complicated? Three steps. */}
      {design.homeHowItWorks ? (
        <section
          className="border-y border-rule bg-panel"
          aria-labelledby="how-heading"
        >
          <div className="container-page py-14">
            <h2 id="how-heading" className="reveal text-[1.75rem] font-bold sm:text-[2.25rem]">
              How it works
            </h2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              <Step
                icon={<MagnifyingGlass aria-hidden className="size-6" />}
                n={1}
                title="Find your course"
              >
                Search by course name or code, such as EEE 201, and choose a
                tutor whose availability suits you.
              </Step>
              <Step
                icon={<Wallet aria-hidden className="size-6" />}
                n={2}
                title="Pay with bKash"
              >
                Your slot is held for 15 minutes while you send the payment and
                submit the transaction ID. Most payments are confirmed within a
                few hours.
              </Step>
              <Step
                icon={<VideoCamera aria-hidden className="size-6" />}
                n={3}
                title="Join on Google Meet"
              >
                Your Meet link appears once payment is confirmed. Tutors are paid
                only after the session is complete.
              </Step>
            </ol>
          </div>
        </section>
      ) : null}

      {/* 4. The biggest objection to manual bKash: is my money safe? */}
      {design.homeMoneySafety ? (
        <section
          className="container-page py-14"
          aria-labelledby="refund-heading"
        >
          <div className="reveal grid gap-8 md:grid-cols-2 md:items-start">
            <div>
              <Illustration name="payment-lock" className="mb-4 w-32 sm:w-40" />
              <h2 id="refund-heading" className="text-[1.75rem] font-bold">
                Your payment is protected until the session takes place
              </h2>
              <p className="mt-3 text-muted">
                If your plans change, our refund rules are clear, and the booking
                page shows the exact amount before you cancel.
              </p>
              <ul className="mt-5 space-y-3">
                <li className="flex gap-3">
                  <ShieldCheck
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0 text-ballpoint"
                  />
                  <span>
                    If your tutor doesn&apos;t attend, you receive a full refund
                    plus ৳{TUTOR_NO_SHOW_GOODWILL_BDT} from itakitaa. If your tutor
                    cancels, you receive a full refund.
                  </span>
                </li>
                <li className="flex gap-3">
                  <ChatCircleText
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0 text-ballpoint"
                  />
                  <span>
                    Concerned about something in the chat? Tap Report. Our team
                    reviews it in confidence, and the other person is not told
                    who reported it.
                  </span>
                </li>
              </ul>
            </div>
            <div className="rounded-card border border-rule p-4 sm:p-5">
              <h3 className="font-semibold">If you cancel</h3>
              <div className="mt-3">
                <RefundLadder />
              </div>
              <p className="mt-3 text-small text-muted">
                If you don&apos;t attend, the session isn&apos;t refunded, as the
                tutor reserved that time for you.
              </p>
              <ButtonLink
                href={policyHref("refund")}
                variant="ghost"
                className="-ml-2 mt-2"
              >
                Read the refund policy
              </ButtonLink>
            </div>
          </div>
        </section>
      ) : null}

      {/* 4b. The person who often pays: parents. */}
      {design.homeParents ? (
        <section
          className="container-page pb-14"
          aria-labelledby="parents-heading"
        >
          <div className="reveal flex flex-col gap-4 rounded-card border border-rule bg-panel p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <h2 id="parents-heading" className="text-title font-bold">
                Are you a parent?
              </h2>
              <p className="mt-1 max-w-xl text-muted">
                Learn how we verify every tutor and how your payment is protected
                until each session takes place.
              </p>
            </div>
            <ButtonLink href="/for-parents" variant="secondary" className="shrink-0">
              Information for parents
            </ButtonLink>
          </div>
        </section>
      ) : null}

      {/* 5. Supply is the bottleneck at launch: recruit seniors. */}
      {design.homeTutorCta && (!user || user.role === "TUTOR") ? (
        <section
          className="blueprint-grid text-white"
          aria-labelledby="tutor-cta-heading"
        >
          <div className="reveal container-page grid gap-8 py-14 md:grid-cols-2 md:items-center">
            <div>
              <h2 id="tutor-cta-heading" className="text-[1.75rem] font-bold">
                Passed a difficult course? Get paid to teach it.
              </h2>
              <p className="mt-3 text-white/75">
                Teach the courses you excelled in, on your own schedule. Set
                your rate between ৳{MIN_HOURLY_RATE} and ৳{MAX_HOURLY_RATE} per
                hour and keep {100 - rates.oneOnOnePercent}% of every session.
                You&apos;ll need a university email, a profile photo, a short
                demo video and a Google Meet link.
              </p>
              <ButtonLink
                href={user ? "/tutor" : "/register?role=tutor"}
                size="lg"
                variant="marker"
                className="mt-6"
              >
                {user ? "Open your tutor dashboard" : "Apply in 5 minutes"}
              </ButtonLink>
              {!user ? (
                <a
                  href="/for-tutors"
                  className="mt-6 ml-2 inline-flex min-h-12 items-center rounded-card px-4 font-semibold text-white hover:bg-white/10"
                >
                  How tutoring works
                </a>
              ) : null}
            </div>
            <div className="text-ink">
              <EarningsCalculator
                minRate={MIN_HOURLY_RATE}
                maxRate={MAX_HOURLY_RATE}
                commissionPercent={rates.oneOnOnePercent}
              />
            </div>
          </div>
        </section>
      ) : null}

      {/* 6. Questions. */}
      {design.homeFaq ? (
        <section className="container-page py-14" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="reveal text-[1.75rem] font-bold sm:text-[2.25rem]">
            Frequently asked questions
          </h2>
          <FaqList faqs={studentFaqs(rates)} className="reveal mt-5" />
          <Link href="/faq" className="mt-4 inline-flex min-h-11 items-center gap-1.5 font-semibold text-ballpoint">
            See all questions <ArrowRight aria-hidden className="size-4" />
          </Link>
        </section>
      ) : null}

      {/* 7. Last call: the search again, not a slogan. */}
      {design.homeLastCall ? (
        <section className="ruled border-t border-rule">
          <div className="reveal container-page grid items-center gap-6 py-14 md:grid-cols-[minmax(0,1fr)_16rem]">
            <div>
              <h2 className="text-[1.75rem] font-bold sm:text-[2.25rem]">Which course do you need help with?</h2>
              <CourseSearch
                courses={courses}
                inputId="course-search-bottom"
                className="mt-4 max-w-xl"
              />
            </div>
            <Illustration name="exam-crunch" className="mx-auto hidden w-56 md:block" />
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Step({
  icon,
  n,
  title,
  children,
}: {
  icon: React.ReactNode;
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li
      className="reveal lift relative overflow-hidden rounded-[1.25rem] border border-rule bg-paper p-5"
      style={{ animationRangeStart: `entry ${n * 8}%` }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -right-2 -top-6 font-display text-[7rem] font-extrabold leading-none text-ballpoint-soft"
      >
        {n}
      </span>
      <div className="relative flex items-center gap-3 text-ballpoint">
        <span className="flex size-11 items-center justify-center rounded-full bg-ballpoint-soft">
          {icon}
        </span>
        <span className="font-display text-small font-bold">Step {n}</span>
      </div>
      <h3 className="relative mt-3 text-title font-bold">{title}</h3>
      <p className="relative mt-1 text-muted">{children}</p>
    </li>
  );
}
