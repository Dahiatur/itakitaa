import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { ChipLink } from "./Chip";
import { cx } from "./cx";

/**
 * The main action on public pages. A plain GET form, so it works before any
 * JavaScript loads. Course chips are one-tap shortcuts so nobody has to type
 * a course code on a small keyboard.
 */
export function CourseSearch({
  defaultValue = "",
  courses = [],
  activeCourse,
  placeholder = "e.g. EEE 101 or Signals",
  hiddenFields,
  inputId = "course-search",
  className,
}: {
  defaultValue?: string;
  courses?: readonly string[];
  activeCourse?: string;
  placeholder?: string;
  /** Other active filters to keep when the text query changes. Empty values are skipped. */
  hiddenFields?: Record<string, string>;
  /** Unique per page when the search appears more than once. */
  inputId?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <form action="/search" method="get" role="search" className="relative">
        {Object.entries(hiddenFields ?? {})
          .filter(([, value]) => value)
          .map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
        <label htmlFor={inputId} className="sr-only">
          Search by course code, topic, or tutor name
        </label>
        <MagnifyingGlass
          aria-hidden
          className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted"
        />
        <input
          id={inputId}
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="search"
          className={cx(
            "min-h-13 w-full rounded-card border-[1.5px] border-ballpoint bg-paper pl-11 pr-24 text-body text-ink",
            "placeholder:text-muted/80 focus:outline-3 focus:outline-ballpoint/20",
          )}
        />
        <button
          type="submit"
          className="absolute right-1.5 top-1/2 min-h-10 -translate-y-1/2 rounded-[0.5rem] bg-ballpoint px-4 text-small font-semibold text-white transition-transform active:scale-[0.97]"
        >
          Search
        </button>
      </form>
      {courses.length > 0 ? (
        <ul
          className="mt-2.5 flex flex-wrap gap-1.5"
          aria-label="Popular courses"
        >
          {courses.map((course) => (
            <li key={course}>
              <ChipLink
                href={`/search?${new URLSearchParams({ q: course })}`}
                selected={activeCourse === course}
              >
                {course}
              </ChipLink>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
