import Link from "next/link";
import { MAX_HOURLY_RATE, MIN_HOURLY_RATE } from "@/lib/validation/tutor";
import type { SearchFilters } from "@/lib/search";

export function TutorFilters({
  filters,
  universities,
}: {
  filters: SearchFilters;
  universities: string[];
}) {
  return (
    <form method="get" action="/search" className="card p-4 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="q" className="label">
            Course, course code, or tutor name
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder="Try “EEE 101”, “Signals”, or a name"
            className="field"
            autoComplete="off"
          />
        </div>

        <div>
          <label htmlFor="university" className="label">
            University
          </label>
          <select
            id="university"
            name="university"
            defaultValue={filters.university}
            className="field"
          >
            <option value="">All universities</option>
            {universities.map((university) => (
              <option key={university} value={university}>
                {university}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="label">Hourly rate (৳)</span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="minPrice" className="sr-only">
                Minimum hourly rate
              </label>
              <input
                id="minPrice"
                name="minPrice"
                type="number"
                inputMode="numeric"
                min={MIN_HOURLY_RATE}
                max={MAX_HOURLY_RATE}
                step={1}
                defaultValue={filters.minPrice ?? ""}
                placeholder="Min"
                className="field"
              />
            </div>
            <div>
              <label htmlFor="maxPrice" className="sr-only">
                Maximum hourly rate
              </label>
              <input
                id="maxPrice"
                name="maxPrice"
                type="number"
                inputMode="numeric"
                min={MIN_HOURLY_RATE}
                max={MAX_HOURLY_RATE}
                step={1}
                defaultValue={filters.maxPrice ?? ""}
                placeholder="Max"
                className="field"
              />
            </div>
          </div>
          <p className="mt-1.5 text-xs text-muted">
            Whole taka, between ৳{MIN_HOURLY_RATE} and ৳{MAX_HOURLY_RATE}.
          </p>
        </div>

        <div className="sm:col-span-2">
          <label className="flex items-start gap-3 rounded-xl border border-line bg-cream px-3.5 py-3 text-sm">
            <input
              type="checkbox"
              name="female"
              value="1"
              defaultChecked={filters.femaleOnly}
              className="mt-0.5 h-4 w-4 rounded-sm border-line text-brand focus:ring-brand/30"
            />
            <span>
              <span className="font-medium">Female tutors only</span>
              <span className="mt-0.5 block text-muted">
                For students who would feel more comfortable with a female
                tutor.
              </span>
            </span>
          </label>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button type="submit" className="btn-primary">
          Show tutors
        </button>
        <Link href="/search" className="btn-secondary">
          Clear filters
        </Link>
      </div>
    </form>
  );
}
