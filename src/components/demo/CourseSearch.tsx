import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";

export function CourseSearch({ defaultValue = "", compact = false }: { defaultValue?: string; compact?: boolean }) {
  return (
    <form action="/demo/search" role="search" className="flex flex-col gap-2.5 sm:flex-row">
      <label htmlFor="q" className="sr-only">
        Course code or name
      </label>
      <input
        id="q"
        name="q"
        defaultValue={defaultValue}
        className="fw-field"
        placeholder="Course code or name, e.g. EEE 101"
        autoComplete="off"
      />
      <button type="submit" className={`fw-btn shrink-0 ${compact ? "" : "sm:px-8"}`}>
        <MagnifyingGlass weight="bold" size={20} aria-hidden />
        Find tutors
      </button>
    </form>
  );
}
