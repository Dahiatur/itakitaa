import Link from "next/link";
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
        <Link
          href={buildSearchHref(filters, { page: page - 1 })}
          rel="prev"
          className="btn-secondary"
        >
          ← Previous
        </Link>
      ) : (
        <span className="btn-secondary pointer-events-none opacity-50">
          ← Previous
        </span>
      )}

      <span className="text-sm text-muted">
        Page {page} of {pageCount}
      </span>

      {page < pageCount ? (
        <Link
          href={buildSearchHref(filters, { page: page + 1 })}
          rel="next"
          className="btn-secondary"
        >
          Next →
        </Link>
      ) : (
        <span className="btn-secondary pointer-events-none opacity-50">
          Next →
        </span>
      )}
    </nav>
  );
}
