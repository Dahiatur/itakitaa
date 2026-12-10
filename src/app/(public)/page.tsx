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
import { CohortSummaryCard } from "@/components/cohorts/CohortSummaryCard";
import { CourseShowcaseCard } from "@/components/home/CourseShowcaseCard";
import { EarningsCalculator } from "@/components/home/EarningsCalculator";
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
} from "@/components/kit";
import { authOptions } from "@/lib/auth";
import {
  COHORT_COMMISSION_PERCENT,
  COMMISSION_PERCENT,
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
    "1-on-1 peer tutoring from verified university students in Bangladesh. Search by course, book a real slot, pay by bKash, and meet on Google Meet.",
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
      "Peer tutoring from verified university students in Bangladesh. Book a real slot, pay by bKash, meet on Google Meet.",
  },
};

const faqs = [
  {
    question: "Is this cheating?",
    answer:
      "No. A tutor explains the chapter, works through past-paper questions, and reviews your own attempt. Nobody sits an exam or writes submitted work for you. Our Academic Integrity Policy spells out the line, and the chat has a one-tap report if someone crosses it.",
  },
  {
    question: "How do I pay?",
    answer:
      "You send the exact amount by bKash and submit the transaction ID on the booking page. A human checks it, usually within a few hours. The 15-minute hold keeps your slot while you pay, and the slot stays reserved for up to 12 hours while we review.",
  },
  {
    question: "What happens if I need to cancel?",
    answer:
      "The refund depends on how much notice you give: 100% back with 24 hours or more, 90% between 4 and 24 hours, 70% between 1 and 4 hours, and 50% under an hour. The booking page shows the exact split before you confirm.",
  },
  {
    question: "What if the tutor doesn't join?",
    answer: `You choose a full refund plus ৳${TUTOR_NO_SHOW_GOODWILL_BDT} goodwill from itakitaa, or a new time that suits you both. The tutor is not paid for the missed session, and a no-show is recorded. Raise it from the booking page so a person can review the chat and join evidence.`,
  },
  {
    question: "Can I choose a female tutor?",
    answer:
      "Yes. Search has a female-tutors-only filter. A tutor's gender is never shown on a public profile beyond that filter, and it is not used for ranking.",
  },
  {
    question: "How much does itakitaa keep?",
    answer: `The price on the profile is what you pay. itakitaa keeps ${COMMISSION_PERCENT}% of a 1-on-1 session fee and ${COHORT_COMMISSION_PERCENT}% of a group-class seat as commission, and the rest is the tutor's payout after the session is settled. The tutor is never paid before the session is completed, cancelled under the policy, or resolved through a dispute.`,
  },
  {
    question: "How do I report something uncomfortable?",
    answer:
      "Open the booking chat and tap Report. Choose a category, add a sentence if you want, and send it. A human reads the conversation, the other person is not told who reported, and we can pause a payout while we look.",
  },
  {
    question: "Where are the full rules?",
    answer:
      "The Terms, Refund, Academic Integrity, and Privacy policies are linked in the footer and on every page where money or safety matters. They are short and written in plain language.",
  },
];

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
        <div className="container-page grid items-center gap-10 pb-12 pt-8 sm:pt-14 lg:grid-cols-[1.1fr_1fr] lg:pb-20">
          <div>
            <p className="motion-safe:animate-[reveal-up_600ms_var(--ease-out)_both] inline-flex items-center gap-2 rounded-full border border-rule bg-paper px-3 py-1 text-small font-semibold text-muted">
              <span className="size-2 rounded-full bg-highlighter ring-2 ring-highlighter-ink/30" />
              Peer tutoring by university students in Bangladesh
            </p>
            <h1 className="mt-4 max-w-[16ch] text-display font-bold text-balance motion-safe:animate-[reveal-up_700ms_var(--ease-out)_80ms_both] sm:text-[3.5rem]">
              Stuck on a course? Learn it from a senior who{" "}
              <Highlight swipe>already passed it.</Highlight>
            </h1>
            <p className="mt-4 max-w-xl text-[1.0625rem] text-muted motion-safe:animate-[reveal-up_700ms_var(--ease-out)_160ms_both]">
              Verified university students, 1-on-1 or in small group classes on
              Google Meet. Pay with bKash. Full refund if your tutor doesn&apos;t
              show.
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
                    <dd className="text-small text-muted">{item.label}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-6 max-w-xl text-small text-muted">
                We&apos;re onboarding our first tutors now. No invented counts or
                placeholder reviews here: real profiles appear only after a person
                checks them.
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
          <HeroCollage tutor={featured[0] ?? null} cohort={cohorts[0] ?? null} />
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
                  className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full border border-rule bg-paper px-4 text-small font-semibold text-ink transition-colors hover:border-ballpoint hover:text-ballpoint"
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
      {cohorts.length > 0 ? (
        <section
          className="relative overflow-hidden bg-ink text-white"
          aria-labelledby="classes-heading"
        >
          <div
            aria-hidden
            className="parallax pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-ballpoint/50 blur-3xl [--drift:-80px]"
          />
          <div className="container-page relative py-12 sm:py-16">
            <div className="reveal flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-highlighter px-3 py-1 text-small font-bold text-ink">
                  <Lightning aria-hidden weight="fill" className="size-4" />
                  Group classes open now
                </p>
                <h2
                  id="classes-heading"
                  className="mt-3 text-[2rem] font-bold leading-[1.1] sm:text-[2.5rem]"
                >
                  Exam coming? Learn it together and pay less per seat.
                </h2>
                <p className="mt-2 text-white/70">
                  A senior runs one session for a small group. Early seats cost
                  the least, and the class runs once enough students join.
                </p>
              </div>
              <Link
                href="/classes"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-card px-3 font-semibold text-highlighter hover:bg-white/10"
              >
                All classes <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
            <Carousel
              label="Open group classes"
              tone="dark"
              className="reveal mt-6"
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
      {showcase.length > 0 ? (
        <section
          className="container-page pt-14"
          aria-labelledby="courses-heading"
        >
          <div className="reveal">
            <h2 id="courses-heading" className="text-[1.75rem] font-bold sm:text-[2.25rem]">
              Courses seniors are teaching
            </h2>
            <p className="mt-1 text-muted">
              Tap one to see who teaches it and when they&apos;re free.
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
              Seniors you can book now
            </h2>
            <p className="mt-1 text-muted">
              Every profile is checked by a person: university email, real
              photo, demo video.
            </p>
          </div>
          {featured.length > 0 ? (
            <ButtonLink href="/search" variant="ghost" className="-mr-2">
              See everyone <ArrowRight aria-hidden className="size-4" />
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
            title="No tutors to show just yet"
            action={
              <ButtonLink href="/register?role=tutor" variant="secondary">
                Apply as a tutor
              </ButtonLink>
            }
          >
            {hasTutors
              ? "Profiles are being reviewed. Check search again in a little while."
              : "We are reviewing our first tutor applications. If you can explain a tricky course calmly, apply and a person will read it."}
          </EmptyState>
        )}
      </section>

      {/* 4b. Real reviews, only once there are a few. */}
      {reviews.length >= MIN_REVIEWS_FOR_SECTION ? (
        <section
          className="container-page pb-14"
          aria-labelledby="reviews-heading"
        >
          <h2 id="reviews-heading" className="reveal text-[1.75rem] font-bold sm:text-[2.25rem]">
            What students said after their session
          </h2>
          <Carousel label="Student reviews" className="reveal mt-6">
            {reviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </Carousel>
        </section>
      ) : null}

      {/* 3. Is this complicated? Three steps. */}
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
              Search a course code or topic and pick a senior. Times are real,
              in Dhaka time.
            </Step>
            <Step
              icon={<Wallet aria-hidden className="size-6" />}
              n={2}
              title="Hold and pay by bKash"
            >
              Your slot is held for 15 minutes. Send Money, paste the TrxID, and
              a person confirms it.
            </Step>
            <Step
              icon={<VideoCamera aria-hidden className="size-6" />}
              n={3}
              title="Meet on Google Meet"
            >
              The link appears once payment is confirmed. The tutor is paid only
              after the session.
            </Step>
          </ol>
        </div>
      </section>

      {/* 4. The biggest objection to manual bKash: is my money safe? */}
      <section
        className="container-page py-14"
        aria-labelledby="refund-heading"
      >
        <div className="reveal grid gap-8 md:grid-cols-2 md:items-start">
          <div>
            <h2 id="refund-heading" className="text-[1.75rem] font-bold">
              Your money is held until the session happens
            </h2>
            <p className="mt-3 text-muted">
              No &ldquo;contact us to find out&rdquo;. If plans change, the
              split is already written, and the booking page shows the exact
              amount before you cancel.
            </p>
            <ul className="mt-5 space-y-3">
              <li className="flex gap-3">
                <ShieldCheck
                  aria-hidden
                  className="mt-0.5 size-5 shrink-0 text-ballpoint"
                />
                <span>
                  Tutor doesn&apos;t join: full refund plus ৳
                  {TUTOR_NO_SHOW_GOODWILL_BDT} goodwill. Tutor cancels: full
                  refund.
                </span>
              </li>
              <li className="flex gap-3">
                <ChatCircleText
                  aria-hidden
                  className="mt-0.5 size-5 shrink-0 text-ballpoint"
                />
                <span>
                  Something feels off in chat? One tap to report. A person reads
                  it, and the other side isn&apos;t told who reported.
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
              If you don&apos;t join, there&apos;s no refund and the tutor is
              paid for their time.
            </p>
            <ButtonLink
              href={policyHref("refund")}
              variant="ghost"
              className="-ml-2 mt-2"
            >
              Read the Refund Policy
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* 4b. The person who pays: a Bangla block they can be sent to. */}
      <section
        className="container-page pb-12"
        aria-labelledby="parents-heading"
      >
        <div
          lang="bn"
          className="reveal rounded-card border border-rule bg-panel p-5 sm:p-6"
        >
          <h2
            id="parents-heading"
            className="text-title font-bold leading-[1.35]"
          >
            অভিভাবক? টিউটর যাচাই আর টাকা ফেরতের নিয়ম বাংলায় পড়ুন।
          </h2>
          <p className="mt-1 text-muted">
            প্রত্যেক টিউটরকে একজন মানুষ যাচাই করেন। ক্লাস না হওয়া পর্যন্ত টাকা
            আমাদের কাছে জমা থাকে।
          </p>
          <ButtonLink href="/for-parents" variant="secondary" className="mt-4">
            অভিভাবকদের জন্য
          </ButtonLink>
        </div>
      </section>

      {/* 5. Supply is the bottleneck at launch: recruit seniors. */}
      {!user || user.role === "TUTOR" ? (
        <section
          className="bg-ink text-white"
          aria-labelledby="tutor-cta-heading"
        >
          <div className="reveal container-page grid gap-8 py-14 md:grid-cols-2 md:items-center">
            <div>
              <h2 id="tutor-cta-heading" className="text-[1.75rem] font-bold">
                Passed a hard course? Get paid to explain it.
              </h2>
              <p className="mt-3 text-white/75">
                Set your own hours and rate between ৳{MIN_HOURLY_RATE} and ৳
                {MAX_HOURLY_RATE}. Keep {100 - COMMISSION_PERCENT}% of every
                session. You need a university email, a real photo, a short demo
                video and a Google Meet link.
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
              />
            </div>
          </div>
        </section>
      ) : null}

      {/* 6. Questions. */}
      <section className="container-page py-14" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="reveal text-[1.75rem] font-bold sm:text-[2.25rem]">
          Questions people actually ask
        </h2>
        <div className="reveal mt-5 divide-y divide-rule border-y border-rule">
          {faqs.map((faq) => (
            <details key={faq.question} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 font-semibold">
                <span>{faq.question}</span>
                <span
                  aria-hidden="true"
                  className="text-title text-muted transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="pb-4 text-muted">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* 7. Last call: the search again, not a slogan. */}
      <section className="ruled border-t border-rule">
        <div className="reveal container-page py-14">
          <h2 className="text-[1.75rem] font-bold sm:text-[2.25rem]">Which course is it?</h2>
          <CourseSearch
            courses={courses}
            inputId="course-search-bottom"
            className="mt-4 max-w-xl"
          />
        </div>
      </section>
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
