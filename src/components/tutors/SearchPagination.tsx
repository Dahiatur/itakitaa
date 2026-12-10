import { ButtonLink } from "@/components/kit";
import { buildSearchHref, type SearchFilters } from "@/lib/search";

export function SearchPagination({
  filters,
  page,
  pageCount,
}: {
  filters: SearchFilters;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;

  return (
    <nav
      aria-label="Search results pages"
      className="mt-6 flex flex-wrap items-center justify-between gap-3"
    >
      {page > 1 ? (
        <ButtonLink
          href={buildSearchHref(filters, { page: page - 1 })}
          rel="prev"
          variant="secondary"
        >
          ← Previous
        </ButtonLink>
      ) : (
        <span aria-hidden className="min-w-24" />
      )}
      <span className="text-small text-muted">
        Page {page} of {pageCount}
      </span>
      {page < pageCount ? (
        <ButtonLink
          href={buildSearchHref(filters, { page: page + 1 })}
          rel="next"
          variant="secondary"
        >
          Next →
        </ButtonLink>
      ) : (
        <span aria-hidden className="min-w-24" />
      )}
    </nav>
  );
}
