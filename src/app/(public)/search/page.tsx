import type { Metadata } from "next";
import { X } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import {
  ButtonLink,
  CourseSearch,
  EmptyState,
  TutorSummaryCard,
} from "@/components/kit";
import { FilterSheetButton } from "@/components/tutors/FilterSheetButton";
import { SearchPagination } from "@/components/tutors/SearchPagination";
import { TutorFilters } from "@/components/tutors/TutorFilters";
import { UNIVERSITIES } from "@/config/universities";
import { getAppUrl } from "@/lib/env";
import { toTutorSummary } from "@/lib/home";
import { parseSearchFilters } from "@/lib/search";
import { activeFilterChips } from "@/lib/search-chips";
import { searchTutors } from "@/server/services/search-service";

export const dynamic = "force-dynamic";

const appUrl = getAppUrl();

const searchMetadata: Metadata = {
  title: "Find a tutor",
  description:
    "Find a verified senior who has completed your course. Filter by course code, university, price or female tutors only.",
  alternates: { canonical: `${appUrl}/search` },
  openGraph: {
    type: "website",
    url: `${appUrl}/search`,
    title: "Find a tutor · itakitaa",
    description:
      "1-on-1 peer tutoring from verified university students in Bangladesh. Search by course, university, and price.",
  },
};

/**
 * Filtered results are internal search pages, which Google asks sites to keep
 * out of its index (D073). The subject and university pages are the indexed
 * versions; links on these pages are still followed.
 */
export async function generateMetadata(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const filtered = Object.values(searchParams).some((value) => value !== undefined && value !== "");
  return filtered ? { ...searchMetadata, robots: { index: false, follow: true } } : searchMetadata;
}

export default async function SearchPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await props.searchParams;
  const { filters, error } = parseSearchFilters(searchParams);
  const chips = activeFilterChips(filters);
  const hasFilters = Boolean(filters.q || chips.length > 0);
  const universities = UNIVERSITIES.map((university) => university.name);

  const results = error ? null : await searchTutors(filters);
  const firstResult =
    results && results.total > 0
      ? (results.page - 1) * results.pageSize + 1
      : 0;
  const lastResult = results
    ? Math.min(results.page * results.pageSize, results.total)
    : 0;

  return (
    <div className="container-page py-6 sm:py-10">
      <h1 className="text-[1.75rem] font-bold sm:text-[2.25rem]">
        {filters.q ? (
          <>
            Tutors for <span className="text-ballpoint">{filters.q}</span>
          </>
        ) : (
          "Find a tutor for your course"
        )}
      </h1>

      {/* Search stays in reach; other filters ride along as hidden fields. */}
      <div className="sticky top-16 z-30 -mx-4 mt-4 border-b border-rule bg-paper/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <div className="flex items-center gap-2">
          <CourseSearch
            defaultValue={filters.q}
            className="min-w-0 flex-1 lg:max-w-xl"
            hiddenFields={{
              university: filters.university,
              female: filters.femaleOnly ? "1" : "",
              minPrice:
                filters.minPrice === null ? "" : String(filters.minPrice),
              maxPrice:
                filters.maxPrice === null ? "" : String(filters.maxPrice),
            }}
          />
          <div className="lg:hidden">
            <FilterSheetButton count={chips.length}>
              <TutorFilters
                filters={filters}
                universities={universities}
                idPrefix="sheet"
              />
            </FilterSheetButton>
          </div>
        </div>
        {chips.length > 0 ? (
          <ul
            className="mt-2.5 flex flex-wrap gap-1.5"
            aria-label="Active filters"
          >
            {chips.map((chip) => (
              <li key={chip.key}>
                <Link
                  href={chip.removeHref}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full bg-ballpoint-soft pl-3 pr-2 text-small font-semibold text-ballpoint-dark"
                  aria-label={`Remove filter: ${chip.label}`}
                >
                  {chip.label}
                  <X aria-hidden weight="bold" className="size-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-24 rounded-card border border-rule p-4">
            <h2 className="mb-4 text-title font-bold">Filters</h2>
            <TutorFilters
              filters={filters}
              universities={universities}
              idPrefix="side"
            />
          </div>
        </aside>

        <div className="min-w-0">
          {error ? (
            <div className="error-box" role="alert">
              {error}
            </div>
          ) : null}

          {results ? (
            <section aria-labelledby="results-heading">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                  id="results-heading"
                  className="font-semibold"
                  aria-live="polite"
                >
                  {results.total === 0
                    ? "No tutors found"
                    : results.total === 1
                      ? "1 tutor"
                      : `${results.total} tutors`}
                </h2>
                {results.total > results.pageSize ? (
                  <p className="text-small text-muted">
                    Showing {firstResult}–{lastResult} of {results.total}
                  </p>
                ) : null}
              </div>

              {results.results.length > 0 ? (
                <>
                  <ul className="mt-6 grid gap-x-5 gap-y-8 md:grid-cols-2">
                    {results.results.map((tutor) => (
                      <li key={tutor.id} className="min-w-0">
                        <TutorSummaryCard tutor={toTutorSummary(tutor)} />
                      </li>
                    ))}
                  </ul>

                  <SearchPagination
                    filters={{ ...filters, page: results.page }}
                    page={results.page}
                    pageCount={results.pageCount}
                  />

                  <p className="mt-6 text-small text-muted">
                    Ratings and session counts only come from real sessions on
                    itakitaa. Stars show up once a tutor has 3 reviews.
                  </p>
                </>
              ) : (
                <EmptyState
                  illustration="empty-notebook"
                  className="mt-3"
                  title={
                    hasFilters
                      ? "No tutors match your search"
                      : "Tutors are being onboarded"
                  }
                  action={
                    <div className="flex flex-col gap-2 sm:flex-row">
                      {hasFilters ? (
                        <ButtonLink href="/search">Clear search</ButtonLink>
                      ) : null}
                      <ButtonLink
                        href="/register?role=tutor"
                        variant={hasFilters ? "secondary" : "primary"}
                      >
                        Apply to tutor
                      </ButtonLink>
                    </div>
                  }
                >
                  {hasFilters
                    ? "Try removing a filter, widening the price range, or searching by course code only (for example, EEE 101)."
                    : "Our first tutors are being verified. Please check back soon, or apply to teach a course you know well."}
                </EmptyState>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
