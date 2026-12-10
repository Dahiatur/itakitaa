import Link from "next/link";
import { MAX_HOURLY_RATE, MIN_HOURLY_RATE } from "@/lib/validation/tutor";
import type { SearchFilters } from "@/lib/search";
import { Button } from "@/components/kit";

const fieldClass =
  "min-h-12 w-full rounded-card border-[1.5px] border-rule bg-paper px-3.5 text-body text-ink placeholder:text-muted/70 focus:border-ballpoint focus:outline-3 focus:outline-ballpoint/20";

/**
 * Search filters as a plain GET form. Rendered twice on the search page (a
 * bottom sheet on phones, a sidebar on desktop), so ids take a prefix.
 */
export function TutorFilters({
  filters,
  universities,
  idPrefix = "f",
}: {
  filters: SearchFilters;
  universities: string[];
  idPrefix?: string;
}) {
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <form method="get" action="/search" className="grid gap-5">
      {filters.q ? <input type="hidden" name="q" value={filters.q} /> : null}

      <div>
        <label
          htmlFor={id("university")}
          className="mb-1.5 block text-small font-semibold"
        >
          University
        </label>
        <select
          id={id("university")}
          name="university"
          defaultValue={filters.university}
          className={fieldClass}
        >
          <option value="">All universities</option>
          {universities.map((university) => (
            <option key={university} value={university}>
              {university}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-small font-semibold">
          Hourly rate (৳)
        </legend>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={id("minPrice")} className="sr-only">
              Minimum hourly rate
            </label>
            <input
              id={id("minPrice")}
              name="minPrice"
              type="number"
              inputMode="numeric"
              min={MIN_HOURLY_RATE}
              max={MAX_HOURLY_RATE}
              step={1}
              defaultValue={filters.minPrice ?? ""}
              placeholder={`Min ${MIN_HOURLY_RATE}`}
              className={fieldClass}
            />
          </div>
          <div>
            <label htmlFor={id("maxPrice")} className="sr-only">
              Maximum hourly rate
            </label>
            <input
              id={id("maxPrice")}
              name="maxPrice"
              type="number"
              inputMode="numeric"
              min={MIN_HOURLY_RATE}
              max={MAX_HOURLY_RATE}
              step={1}
              defaultValue={filters.maxPrice ?? ""}
              placeholder={`Max ${MAX_HOURLY_RATE}`}
              className={fieldClass}
            />
          </div>
        </div>
        <p className="mt-1.5 text-small text-muted">
          Whole taka, between ৳{MIN_HOURLY_RATE} and ৳{MAX_HOURLY_RATE}.
        </p>
      </fieldset>

      <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-card border border-rule bg-panel px-3.5 py-3">
        <input
          type="checkbox"
          name="female"
          value="1"
          defaultChecked={filters.femaleOnly}
          className="mt-1 size-4 accent-ballpoint"
        />
        <span>
          <span className="font-semibold">Female tutors only</span>
          <span className="mt-0.5 block text-small text-muted">
            For students who would feel more comfortable with a female tutor.
          </span>
        </span>
      </label>

      <div className="grid gap-2">
        <Button type="submit" block>
          Show tutors
        </Button>
        <Link
          href={
            filters.q
              ? `/search?${new URLSearchParams({ q: filters.q })}`
              : "/search"
          }
          className="inline-flex min-h-11 items-center justify-center text-small font-semibold text-ballpoint"
        >
          Clear filters
        </Link>
      </div>
    </form>
  );
}
