import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { cx } from "@/components/kit";
import type { CourseShowcaseItem } from "@/lib/home";

const tones = [
  "bg-ballpoint text-white [&_.sub]:text-white/75 [&_.code]:text-highlighter [--glow:color-mix(in_oklab,var(--color-ballpoint)_70%,transparent)]",
  "bg-highlighter text-ink [&_.sub]:text-ink/70 [&_.code]:text-ballpoint-dark [--glow:color-mix(in_oklab,var(--color-highlighter)_80%,transparent)]",
  "bg-ink text-white [&_.sub]:text-white/70 [&_.code]:text-highlighter [--glow:color-mix(in_oklab,var(--color-ink)_55%,transparent)]",
  "bg-ballpoint-soft text-ink [&_.sub]:text-muted [&_.code]:text-ballpoint [--glow:color-mix(in_oklab,var(--color-ballpoint)_35%,transparent)]",
] as const;

/** Splits "EEE 101 Circuits" into a code line and a name line when it can. */
function splitCourse(label: string): { code: string | null; name: string } {
  const match = label.match(/^([A-Za-z]{2,5}[\s-]?\d{3,4}[A-Za-z]?)\s*[:\-–]?\s*(.*)$/);
  if (match && match[2]) return { code: match[1], name: match[2] };
  if (match) return { code: null, name: match[1] };
  return { code: null, name: label };
}

/** A big colour block per course: the banner showcase on the home page. */
export function CourseShowcaseCard({
  course,
  index,
}: {
  course: CourseShowcaseItem;
  index: number;
}) {
  const { code, name } = splitCourse(course.label);
  return (
    <Link
      href={`/search?${new URLSearchParams({ q: course.label })}`}
      className={cx(
        "lift shimmer group relative flex h-full min-h-44 flex-col overflow-hidden rounded-[1.25rem] p-5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint",
        tones[index % tones.length],
      )}
      style={{ ["--shimmer-delay" as string]: `${(index % 6) * 0.9}s` }}
    >
      {/* A soft light spot in the corner, so the block doesn't read flat. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-white/25 blur-2xl"
      />
      {/* Ruled-paper texture, fading out. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:repeating-linear-gradient(0deg,currentColor_0,currentColor_1px,transparent_1px,transparent_28px)] [mask-image:linear-gradient(160deg,black,transparent_70%)]"
      />
      {code ? <span className="code relative font-display text-small font-bold tracking-wide">{code}</span> : null}
      <span className="relative mt-1 font-display text-[1.375rem] font-bold leading-[1.1] text-balance break-words hyphens-auto sm:text-[1.5rem]">
        {name}
      </span>
      <span className="sub relative mt-auto flex items-center justify-between pt-6 text-small font-semibold">
        {course.tutorCount === 1 ? "1 tutor" : `${course.tutorCount} tutors`}
        <ArrowUpRight
          aria-hidden
          weight="bold"
          className="size-5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}
