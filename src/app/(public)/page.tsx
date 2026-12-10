import Link from "next/link";
import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { TutorCard } from "@/components/tutors/TutorCard";
import { authOptions } from "@/lib/auth";
import {
  STUDENT_CANCELLATION_LADDER,
  TUTOR_NO_SHOW_GOODWILL_BDT,
} from "@/config/payments";
import {
  COHORT_COMMISSION_PERCENT,
  COMMISSION_PERCENT,
} from "@/config/payments";
import { policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";
import { landingStatItems } from "@/lib/landing";
import { logger } from "@/lib/logger";
import {
  getFeaturedTutors,
  getLandingStats,
} from "@/server/services/landing-service";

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

const cancellationWindows = [
  "24 hours or more before",
  "4–24 hours before",
  "1–4 hours before",
  "Under 1 hour",
];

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
    answer: `You get a full refund plus ৳${TUTOR_NO_SHOW_GOODWILL_BDT} goodwill from itakitaa, the tutor is not paid, and a no-show is recorded. Raise it from the booking page so a person can review the chat and join evidence.`,
  },
  {
    question: "Can I choose a female tutor?",
    answer:
      "Yes. Search has a female-tutors-only filter. A tutor's gender is never shown on a public profile beyond that filter, and it is not used for ranking.",
  },
  {
    question: "How much does itakitaa keep?",
    answer:
      `The price on the profile is what you pay. itakitaa keeps ${COMMISSION_PERCENT}% of a 1-on-1 session fee and ${COHORT_COMMISSION_PERCENT}% of a group-class seat as commission, and the rest is the tutor's payout after the session is settled. The tutor is never paid before the session is completed, cancelled under the policy, or resolved through a dispute.`,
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
  const [statsResult, featuredResult, sessionResult] = await Promise.allSettled([
    getLandingStats(),
    getFeaturedTutors(3),
    getServerSession(authOptions),
  ]);

  if (statsResult.status === "rejected") {
    logger.warn("Landing stats unavailable", {
      error:
        statsResult.reason instanceof Error
          ? statsResult.reason.message
          : String(statsResult.reason),
    });
  }
  if (featuredResult.status === "rejected") {
    logger.warn("Featured tutors unavailable", {
      error:
        featuredResult.reason instanceof Error
          ? featuredResult.reason.message
          : String(featuredResult.reason),
    });
  }

  const stats = statsResult.status === "fulfilled" ? statsResult.value : null;
  const featured =
    featuredResult.status === "fulfilled" ? featuredResult.value : [];
  const statItems = stats ? landingStatItems(stats) : [];
  const hasTutors = Boolean(stats && stats.tutorCount > 0);
  const user =
    sessionResult.status === "fulfilled" ? sessionResult.value?.user : undefined;

  // The hero CTA should match who is already signed in. A student seeing
  // "Create a student account" again is both confusing and untrue.
  const heroCtas = !user
    ? [
        { href: "/register", label: "Create a student account", primary: true },
        { href: "/register?role=tutor", label: "I want to tutor", primary: false },
      ]
    : user.role === "ADMIN"
      ? [
          { href: "/admin", label: "Open admin console", primary: true },
          { href: "/search", label: "Find a tutor", primary: false },
        ]
      : user.role === "TUTOR"
        ? [
            { href: "/tutor", label: "Open your dashboard", primary: true },
            { href: "/tutor/bookings", label: "Your sessions", primary: false },
          ]
        : [
            { href: "/search", label: "Find a tutor", primary: true },
            { href: "/dashboard", label: "Your dashboard", primary: false },
          ];

  return (
    <div>
      <section className="container-page pb-10 pt-8 sm:pt-14">
        <div className="max-w-3xl">
          <span className="pill bg-brand-soft text-brand-dark">
            Peer tutoring, human-reviewed
          </span>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
            Some chapters just make no sense.
            <span className="block text-brand">
              Find a bhaiya or apu who gets it.
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
            1-on-1 peer tutoring from verified university students who passed
            the same course, know the same exam pattern, and can explain it in
            Bangla without making you feel stupid.
          </p>
        </div>

        <form
          method="get"
          action="/search"
          className="card mt-7 max-w-2xl p-3 sm:p-4"
          role="search"
        >
          <label htmlFor="home-q" className="sr-only">
            Course, course code, or tutor name
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="home-q"
              name="q"
              type="search"
              className="field flex-1"
              placeholder="Try “EEE 101”, “Signals”, or “Calculus”"
              autoComplete="off"
              enterKeyHint="search"
            />
            <button type="submit" className="btn-primary sm:w-auto">
              Search tutors
            </button>
          </div>
          <p className="mt-2 px-1 text-xs leading-5 text-muted">
            Search by course, course code, university, or a tutor&apos;s name.
            Every profile is reviewed by a person before it appears.
          </p>
        </form>

        {statItems.length > 0 ? (
          <dl className="mt-7 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            {statItems.map((item) => (
              <div key={item.label} className="card p-4">
                <dt className="text-2xl font-extrabold tracking-tight">
                  {item.value}
                </dt>
                <dd className="mt-1 text-xs leading-5 text-muted">
                  {item.label}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-7 max-w-2xl text-sm leading-6 text-muted">
            We&apos;re onboarding our first tutors right now. There are no
            invented counts or placeholder reviews on this page — real profiles
            and real reviews appear here only after a person reviews them.
          </p>
        )}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          {heroCtas.map((cta) => (
            <Link
              key={cta.href}
              href={cta.href}
              className={cta.primary ? "btn-primary" : "btn-secondary"}
            >
              {cta.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="container-page pb-12" aria-labelledby="why-heading">
        <h2 id="why-heading" className="sr-only">
          Why students use itakitaa
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card p-5">
            <h3 className="text-base font-bold">Real seniors, verified</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              University email, student photo, and a demo video. Every tutor is
              reviewed by a human before they appear in search.
            </p>
          </div>
          <div className="card p-5">
            <h3 className="text-base font-bold">Your money is held</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              Pay through the platform. We hold the money until the session is
              settled, and refunds follow a written policy with exact
              percentages.
            </p>
          </div>
          <div className="card p-5">
            <h3 className="text-base font-bold">Talk before you book</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              Chat about the chapter, the exam, and what you actually need help
              with. One tap to report anything uncomfortable.
            </p>
          </div>
        </div>
      </section>

      <section
        className="container-page pb-12"
        aria-labelledby="how-heading"
      >
        <div className="card overflow-hidden">
          <div className="p-6 sm:p-8">
            <h2
              id="how-heading"
              className="text-2xl font-extrabold tracking-tight"
            >
              How it works
            </h2>
            <ol className="mt-5 grid gap-4 sm:grid-cols-2">
              <li className="rounded-xl border border-line bg-white p-4">
                <p className="text-sm font-bold text-brand">1. Search honestly</p>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Filter by course, university, price, or female tutors only.
                  New tutors are labelled “New tutor” instead of showing a
                  made-up rating.
                </p>
              </li>
              <li className="rounded-xl border border-line bg-white p-4">
                <p className="text-sm font-bold text-brand">
                  2. Pick a real slot
                </p>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Times come from the tutor&apos;s own weekly availability in
                  Dhaka time. Sessions are 60 minutes and start on the hour.
                </p>
              </li>
              <li className="rounded-xl border border-line bg-white p-4">
                <p className="text-sm font-bold text-brand">
                  3. Pay by bKash
                </p>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Your slot is held for 15 minutes. Send the exact amount, submit
                  the transaction ID, and a human confirms it.
                </p>
              </li>
              <li className="rounded-xl border border-line bg-white p-4">
                <p className="text-sm font-bold text-brand">
                  4. Meet, then confirm
                </p>
                <p className="mt-1 text-sm leading-6 text-muted">
                  The Google Meet link appears after confirmation. Both sides
                  confirm the session at the end, and then the tutor is paid.
                </p>
              </li>
            </ol>
          </div>
        </div>
      </section>

      <section
        className="container-page pb-12"
        aria-labelledby="featured-heading"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="featured-heading"
            className="text-2xl font-extrabold tracking-tight"
          >
            Approved tutors right now
          </h2>
          {featured.length > 0 ? (
            <Link
              href="/search"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:text-brand-dark"
            >
              See everyone →
            </Link>
          ) : null}
        </div>

        {featured.length > 0 ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((tutor) => (
              <li key={tutor.id} className="min-w-0">
                <TutorCard tutor={tutor} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="card mt-4 p-6 sm:p-8">
            <h3 className="text-lg font-extrabold tracking-tight">
              No approved tutors to show yet
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              {hasTutors
                ? "Profiles are being reviewed. Check search again in a little while."
                : "We are reviewing our first tutor applications. If you are a university student who can explain a tricky course calmly, apply and a person will read it."}
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Link href="/search" className="btn-secondary">
                Open search
              </Link>
              <Link href="/register?role=tutor" className="btn-primary">
                Apply as a tutor
              </Link>
            </div>
          </div>
        )}
      </section>

      <section
        className="container-page pb-12"
        aria-labelledby="refund-heading"
      >
        <div className="card border-accent/30 p-6 sm:p-8">
          <h2
            id="refund-heading"
            className="text-2xl font-extrabold tracking-tight"
          >
            If plans change, the rules are already written.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            No guessing and no “contact us to find out”. The booking page shows
            the exact split before you cancel.
          </p>
          <dl className="mt-5 grid gap-2 sm:grid-cols-2">
            {STUDENT_CANCELLATION_LADDER.map((terms, index) => (
              <div
                key={terms.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm"
              >
                <dt className="text-muted">{cancellationWindows[index]}</dt>
                <dd className="shrink-0 font-bold">
                  {terms.refundPercent}% back
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm leading-6 text-muted">
            Tutor cancels: full refund, no payout. Tutor doesn&apos;t join: full
            refund plus ৳{TUTOR_NO_SHOW_GOODWILL_BDT} goodwill, or a new time if
            you prefer. Student doesn&apos;t join: no refund, and the tutor is
            paid as normal.
          </p>
          <Link
            href={policyHref("refund")}
            className="btn-secondary mt-5 w-full sm:w-auto"
          >
            Read the Refund Policy
          </Link>
        </div>
      </section>

      {!user || user.role === "TUTOR" ? (
        <section
          className="container-page pb-12"
          aria-labelledby="tutor-cta-heading"
        >
          <div className="card grid gap-0 overflow-hidden md:grid-cols-2">
            <div className="bg-brand-soft p-6 sm:p-8">
              <h2
                id="tutor-cta-heading"
                className="text-2xl font-extrabold tracking-tight"
              >
                Know a chapter cold?
              </h2>
              <p className="mt-3 text-sm leading-6 text-brand-dark/80">
                Turn what you already know into income between classes. Set your
                own hours and rate, keep 85% of every session fee, and help
                someone walk into the exam a little calmer.
              </p>
              <Link
                href={user ? "/tutor" : "/register?role=tutor"}
                className="btn-primary mt-5 bg-brand-dark hover:bg-brand"
              >
                {user ? "Open your tutor dashboard" : "Apply as a tutor"}
              </Link>
            </div>
            <div className="p-6 sm:p-8">
              <h3 className="text-base font-bold">What we ask for</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-muted">
                <li>• A university email on an allowlisted BD university domain.</li>
                <li>• A real photo, a short bio, and a demo video.</li>
                <li>• At least one course you can teach, and a Meet link.</li>
                <li>• A rate between ৳150 and ৳350 per hour.</li>
                <li>• A human review before your profile goes live.</li>
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <section className="container-page pb-14" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="text-2xl font-extrabold tracking-tight">
          Questions people actually ask
        </h2>
        <div className="mt-4 space-y-2">
          {faqs.map((faq) => (
            <details key={faq.question} className="card group p-4 sm:p-5">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold sm:text-base">
                <span>{faq.question}</span>
                <span
                  aria-hidden="true"
                  className="text-lg text-muted transition group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-7 text-muted">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="container-page pb-14">
        <div className="rounded-xl2 border border-line bg-cream p-6 text-center sm:p-8">
          <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
            Still deciding?
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted">
            Browse real profiles first. You only need an account when you are
            ready to book — and the full policies are one tap away.
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <Link href="/search" className="btn-primary">
              Browse tutors
            </Link>
            <Link href="/policies" className="btn-secondary">
              Read the policies
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
