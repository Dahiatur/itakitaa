import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { ReactNode } from "react";
import { CohortSummaryCard } from "@/components/cohorts/CohortSummaryCard";
import { FaqList } from "@/components/home/FaqList";
import {
  ButtonLink,
  ChipLink,
  EmptyState,
  TutorSummaryCard,
} from "@/components/kit";
import { LANDING_TUTOR_LIMIT } from "@/config/seo-subjects";
import { toTutorSummary } from "@/lib/home";
import type { Crumb, LandingFaq, LandingStats } from "@/lib/seo-landing";
import { rateSummary } from "@/lib/seo-landing";
import type { LandingPageData } from "@/server/services/seo-landing-service";

export function Breadcrumbs({ crumbs }: { crumbs: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-small text-muted">
      <ol className="flex flex-wrap items-center gap-1">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={crumb.path} className="flex items-center gap-1">
              {last ? (
                <span aria-current="page" className="font-semibold text-ink">
                  {crumb.name}
                </span>
              ) : (
                <>
                  <Link href={crumb.path} className="underline-offset-2 hover:underline">
                    {crumb.name}
                  </Link>
                  <CaretRight aria-hidden className="size-3" />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-card border border-rule bg-paper px-4 py-3">
      <dt className="text-small text-muted">{label}</dt>
      <dd className="mt-0.5 text-title font-bold tabular-nums">{value}</dd>
    </div>
  );
}

export function LandingFacts({ stats }: { stats: LandingStats }) {
  if (stats.tutorCount === 0) return null;
  return (
    <dl className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      <Fact
        value={String(stats.tutorCount)}
        label={stats.tutorCount === 1 ? "Verified tutor" : "Verified tutors"}
      />
      <Fact value={rateSummary(stats).replace("/hour", "")} label="Hourly rates" />
      <Fact
        value={stats.ratingAvg !== null ? `${stats.ratingAvg.toFixed(1)} ★` : "New"}
        label={
          stats.ratingAvg !== null
            ? `From ${stats.reviewCount} reviews`
            : "Too few reviews to rate"
        }
      />
      <Fact value={String(stats.sessionsCompleted)} label="Sessions taught" />
    </dl>
  );
}

export function LandingHero({
  crumbs,
  eyebrow,
  title,
  lead,
  stats,
}: {
  crumbs: readonly Crumb[];
  eyebrow: string;
  title: ReactNode;
  lead: string;
  stats: LandingStats;
}) {
  return (
    <section className="ruled border-b border-rule">
      <div className="container-page pb-8 pt-6 sm:pb-12 sm:pt-10">
        <Breadcrumbs crumbs={crumbs} />
        <p className="mt-5 font-semibold text-ballpoint">{eyebrow}</p>
        <h1 className="mt-2 max-w-[22ch] text-display font-bold text-balance">{title}</h1>
        <p className="mt-3 max-w-2xl text-muted">{lead}</p>
        <LandingFacts stats={stats} />
      </div>
    </section>
  );
}

export function LandingSection({
  title,
  children,
  id,
}: {
  title: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section className="container-page py-8 sm:py-10" aria-labelledby={id}>
      <h2 id={id} className="text-[1.375rem] font-bold sm:text-[1.625rem]">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function LinkChips({
  links,
}: {
  links: ReadonlyArray<{ href: string; label: string; count?: number }>;
}) {
  return (
    <ul className="flex flex-wrap gap-2">
      {links.map((link) => (
        <li key={link.href}>
          <ChipLink href={link.href}>
            {link.label}
            {link.count !== undefined ? (
              <span className="text-muted tabular-nums">· {link.count}</span>
            ) : null}
          </ChipLink>
        </li>
      ))}
    </ul>
  );
}

/** The tutor grid, courses, group classes and FAQs shared by every landing page. */
export function LandingBody({
  data,
  topic,
  emptyTitle,
  searchHref,
  faqs,
  children,
}: {
  data: LandingPageData;
  topic: string;
  emptyTitle: string;
  searchHref: string;
  faqs: LandingFaq[];
  children?: ReactNode;
}) {
  const shown = data.tutors.slice(0, LANDING_TUTOR_LIMIT);
  return (
    <>
      <LandingSection title={`${topic} tutors`} id="tutors">
        {shown.length > 0 ? (
          <>
            <ul className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {shown.map((tutor) => (
                <li key={tutor.id} className="min-w-0">
                  <TutorSummaryCard tutor={toTutorSummary(tutor)} />
                </li>
              ))}
            </ul>
            {data.tutors.length > shown.length ? (
              <p className="mt-4">
                <ButtonLink href={searchHref} variant="secondary">
                  See all {data.tutors.length} tutors
                </ButtonLink>
              </p>
            ) : null}
          </>
        ) : (
          <EmptyState
            title={emptyTitle}
            action={
              <ButtonLink href="/search" variant="secondary">
                Browse every tutor
              </ButtonLink>
            }
          >
            We&apos;re still adding tutors here. Search all subjects in the
            meantime, or check back soon.
          </EmptyState>
        )}
      </LandingSection>

      {data.courses.length > 0 ? (
        <LandingSection title="Courses taught" id="courses">
          <LinkChips
            links={data.courses.map((course) => ({
              href: `/search?${new URLSearchParams({ q: course.label })}`,
              label: course.label,
              count: course.tutorCount,
            }))}
          />
        </LandingSection>
      ) : null}

      {children}

      {data.cohorts.length > 0 ? (
        <LandingSection title="Open group classes" id="classes">
          <ul className="grid gap-3 md:grid-cols-2">
            {data.cohorts.map((cohort) => (
              <li key={cohort.id} className="min-w-0">
                <CohortSummaryCard cohort={cohort} />
              </li>
            ))}
          </ul>
        </LandingSection>
      ) : null}

      <LandingSection title="Questions before you book" id="faq">
        <FaqList faqs={faqs} className="max-w-3xl" />
      </LandingSection>
    </>
  );
}
