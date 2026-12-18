import Link from "next/link";
import { MAX_HOURLY_RATE, MIN_HOURLY_RATE } from "@/lib/validation/tutor";
import type { SearchFilters } from "@/lib/search";
import { UNIVERSITIES, UNIVERSITY_GROUPS } from "@/config/universities";
import { Button } from "@/components/kit";

const fieldClass =
  "min-h-12 w-full rounded-card border-[1.5px] border-rule bg-paper px-3.5 text-body text-ink placeholder:text-muted/70 focus:border-ballpoint focus:outline-3 focus:outline-ballpoint/20";

/**
 * Search filters as a plain GET form. Rendered twice on the search page (a
 * bottom sheet on phones, a sidebar on desktop), so ids take a prefix.
 */
const universityNames = (kind: "PUBLIC" | "PRIVATE") =>
  UNIVERSITIES.filter((university) => university.kind === kind)
    .map((university) => university.name)
    .sort((a, b) => a.localeCompare(b));

const GENDER_OPTIONS = [
  { value: "", label: "Any" },
  { value: "male", label: "Male tutor" },
  { value: "female", label: "Female tutor" },
] as const;

export function TutorFilters({
  filters,
  idPrefix = "f",
}: {
  filters: SearchFilters;
  idPrefix?: string;
}) {
  const genderValue = filters.gender.toLowerCase();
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
          {UNIVERSITY_GROUPS.map((group) => (
            <option key={group.value} value={group.value}>
              {group.label}
            </option>
          ))}
          <optgroup label="Public universities">
            {universityNames("PUBLIC").map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Private universities">
            {universityNames("PRIVATE").map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </optgroup>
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

      <fieldset>
        <legend className="mb-1.5 text-small font-semibold">Tutor</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {GENDER_OPTIONS.map((option) => (
            <label
              key={option.value || "any"}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-card border-[1.5px] border-rule bg-paper px-2 text-center text-small font-semibold has-[:checked]:border-ballpoint has-[:checked]:bg-ballpoint-soft has-[:checked]:text-ballpoint-dark has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ballpoint/20"
            >
              <input
                type="radio"
                name="gender"
                value={option.value}
                defaultChecked={genderValue === option.value}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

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
