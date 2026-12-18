import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { CourseShowcaseItem } from "@/lib/home";

/** Splits "EEE 101 Circuits" into a code line and a name line when it can. */
function splitCourse(label: string): { code: string | null; name: string } {
  const match = label.match(/^([A-Za-z]{2,5}[\s-]?\d{3,4}[A-Za-z]?)\s*[:\-–]?\s*(.*)$/);
  if (match && match[2]) return { code: match[1], name: match[2] };
  if (match) return { code: null, name: match[1] };
  return { code: null, name: label };
}

/**
 * A course as a notebook index card: white ruled paper with a red margin line,
 * ink title, and a highlighter swipe under the name on hover (D075).
 */
export function CourseShowcaseCard({
  course,
}: {
  course: CourseShowcaseItem;
  index?: number;
}) {
  const { code, name } = splitCourse(course.label);
  return (
    <Link
      href={`/search?${new URLSearchParams({ q: course.label })}`}
      className="lift group relative flex h-full min-h-44 flex-col overflow-hidden rounded-xl border border-rule bg-paper py-4 pl-6 pr-3 text-ink sm:py-5 sm:pl-9 sm:pr-5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint"
    >
      {/* Ruled lines and the red margin line of a notebook index card. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:repeating-linear-gradient(180deg,transparent_0,transparent_27px,color-mix(in_oklab,var(--color-ballpoint)_14%,transparent)_27px,color-mix(in_oklab,var(--color-ballpoint)_14%,transparent)_28px)] [background-position:0_12px]"
      />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 w-px bg-margin/50 sm:left-6" />
      {code ? (
        <span className="relative font-display text-small font-bold tracking-wide text-ballpoint">{code}</span>
      ) : null}
      <span lang="en" className="relative mt-1 font-display text-base font-bold leading-[1.2] text-balance break-words hyphens-auto sm:text-[1.375rem]">
        <span className="bg-[linear-gradient(transparent_58%,var(--color-highlighter)_58%,var(--color-highlighter)_92%,transparent_92%)] bg-[length:0%_100%] bg-no-repeat transition-[background-size] duration-500 ease-out [box-decoration-break:clone] group-hover:bg-[length:100%_100%] group-focus-visible:bg-[length:100%_100%]">
          {name}
        </span>
      </span>
      <span className="relative mt-auto flex items-center justify-between pt-6 text-small font-semibold text-muted">
        {course.tutorCount === 1 ? "1 tutor" : `${course.tutorCount} tutors`}
        <ArrowUpRight
          aria-hidden
          weight="bold"
          className="size-5 text-ballpoint transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}
