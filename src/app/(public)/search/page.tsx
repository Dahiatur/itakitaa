import Link from "next/link";
import type { Metadata } from "next";
import { SearchPagination } from "@/components/tutors/SearchPagination";
import { TutorCard } from "@/components/tutors/TutorCard";
import { TutorFilters } from "@/components/tutors/TutorFilters";
import { UNIVERSITIES } from "@/config/universities";
import { getAppUrl } from "@/lib/env";
import { parseSearchFilters } from "@/lib/search";
import { searchTutors } from "@/server/services/search-service";

export const dynamic = "force-dynamic";

const appUrl = getAppUrl();

export const metadata: Metadata = {
  title: "Find a tutor",
  description:
    "Search verified university tutors by course, course code, university, price, or female tutors only. Every profile is reviewed by a human before it appears.",
  alternates: { canonical: `${appUrl}/search` },
  openGraph: {
    type: "website",
    url: `${appUrl}/search`,
    title: "Find a tutor · itakitaa",
    description:
      "1-on-1 peer tutoring from verified university students in Bangladesh. Search by course, university, and price.",
  },
};

export default async function SearchPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await props.searchParams;
  const { filters, error } = parseSearchFilters(searchParams);
  const hasFilters = Boolean(
    filters.q ||
      filters.university ||
      filters.femaleOnly ||
      filters.minPrice !== null ||
      filters.maxPrice !== null,
  );

  const results = error ? null : await searchTutors(filters);
  const firstResult =
    results && results.total > 0
      ? (results.page - 1) * results.pageSize + 1
      : 0;
  const lastResult = results
    ? Math.min(results.page * results.pageSize, results.total)
    : 0;

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="max-w-2xl">
        <span className="pill bg-brand-soft text-brand-dark">
          Verified student tutors
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Find someone who already passed it.
        </h1>
        <p className="mt-3 text-base leading-7 text-muted sm:text-lg">
          Search by course, course code, or university. Every tutor here has a
          reviewed photo, a demo video, and a real university email.
        </p>
      </div>

      <div className="mt-6">
        <TutorFilters
          filters={filters}
          universities={UNIVERSITIES.map((university) => university.name)}
        />
      </div>

      {error ? (
        <div className="error-box mt-5" role="alert">
          {error}
        </div>
      ) : null}

      {results ? (
        <section className="mt-7" aria-labelledby="results-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="results-heading" className="text-lg font-bold">
              {results.total === 0
                ? "No tutors found"
                : results.total === 1
                  ? "1 tutor found"
                  : `${results.total} tutors found`}
            </h2>
            {results.total > results.pageSize ? (
              <p className="text-sm text-muted">
                Showing {firstResult}–{lastResult} of {results.total}
              </p>
            ) : null}
          </div>

          {results.results.length > 0 ? (
            <>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {results.results.map((tutor) => (
                  <li key={tutor.id}>
                    <TutorCard tutor={tutor} />
                  </li>
                ))}
              </ul>

              <SearchPagination
                filters={{ ...filters, page: results.page }}
                page={results.page}
                pageCount={results.pageCount}
              />

              <p className="mt-6 text-xs leading-5 text-muted">
                Rating and session counts come only from completed sessions on
                itakitaa. New tutors are labelled honestly — we never invent
                numbers.
              </p>
            </>
          ) : (
            <div className="card mt-3 p-6 text-center sm:p-8">
              <h3 className="text-xl font-extrabold tracking-tight">
                {hasFilters
                  ? "No tutors match those filters just yet."
                  : "We're onboarding our first tutors right now."}
              </h3>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted">
                {hasFilters
                  ? "The list is still small, so one filter can sometimes clear it. Try removing the price range, choosing all universities, or searching for a course code like EEE 101."
                  : "There are no approved tutor profiles to show yet. Check back soon, or apply if you're a university student who can explain a tricky course calmly."}
              </p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                {hasFilters ? (
                  <Link href="/search" className="btn-primary">
                    Clear filters
                  </Link>
                ) : null}
                <Link
                  href="/register?role=tutor"
                  className={hasFilters ? "btn-secondary" : "btn-primary"}
                >
                  Apply to tutor
                </Link>
              </div>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
