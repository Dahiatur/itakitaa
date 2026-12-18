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
 * A course as a blueprint drawing: dark blueprint teal, faint grid, dashed frame and corner ticks, matching
 * the blueprint bands on Home (D056, D075).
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
      className="lift group relative flex h-full min-h-40 flex-col overflow-hidden rounded-xl bg-[#0f3d4a] p-4 text-white [background-image:linear-gradient(rgb(255_255_255/0.08)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.08)_1px,transparent_1px)] [background-size:20px_20px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint sm:p-5"
    >
      {/* Drawing frame: dashed inner border with highlighter corner ticks. */}
      <span aria-hidden className="pointer-events-none absolute inset-2 rounded-lg border border-dashed border-white/30" />
      <span aria-hidden className="pointer-events-none absolute left-2 top-2 size-3 border-l-2 border-t-2 border-highlighter" />
      <span aria-hidden className="pointer-events-none absolute bottom-2 right-2 size-3 border-b-2 border-r-2 border-highlighter" />
      {code ? (
        <span className="relative font-display text-small font-bold tracking-wide text-highlighter">{code}</span>
      ) : null}
      <span
        lang="en"
        className="relative mt-1 font-display text-base font-bold leading-[1.2] text-balance break-words hyphens-auto sm:text-[1.375rem]"
      >
        {name}
      </span>
      <span className="relative mt-auto flex items-center justify-between pt-6 text-small font-semibold text-white/75">
        {course.tutorCount === 1 ? "1 tutor" : `${course.tutorCount} tutors`}
        <ArrowUpRight
          aria-hidden
          weight="bold"
          className="size-5 text-highlighter transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}
