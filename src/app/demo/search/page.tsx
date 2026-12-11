import Link from "next/link";
import { parseSearchFilters, type SearchFilterInput } from "@/lib/search";
import { sampleSearchTutors, SAMPLE_TUTORS } from "@/server/demo/sample-content";
import { DemoFooter, DemoHeader } from "@/components/demo/Chrome";
import { Flyer } from "@/components/demo/Bits";
import { TutorFlyer } from "@/components/demo/TutorFlyer";
import { CourseSearch } from "@/components/demo/CourseSearch";
import { shortUni } from "@/components/demo/data";

export const metadata = { title: "Find a tutor · Demo redesign" };

export default async function DemoSearch({ searchParams }: { searchParams: Promise<SearchFilterInput> }) {
  const raw = await searchParams;
  const { filters } = parseSearchFilters(raw);
  const result = sampleSearchTutors(filters);
  const universities = [...new Set(SAMPLE_TUTORS.map((t) => t.university).filter(Boolean))] as string[];

  const href = (next: Partial<{ q: string; university: string; female: boolean; max: number | null }>) => {
    const p = new URLSearchParams();
    const q = next.q ?? filters.q;
    const uni = next.university ?? filters.university;
    const female = next.female ?? filters.femaleOnly;
    const max = next.max === undefined ? filters.maxPrice : next.max;
    if (q) p.set("q", q);
    if (uni) p.set("university", uni);
    if (female) p.set("female", "1");
    if (max) p.set("maxPrice", String(max));
    const s = p.toString();
    return `/demo/search${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <DemoHeader current="/demo/search" />
      <section className="mx-auto max-w-[1240px] px-5 pt-8 md:px-8 md:pt-12">
        <h1 className="fw-display text-[3rem] md:text-[5rem]">
          {filters.q ? <>Tutors for {filters.q}</> : "Every tutor on the wall"}
        </h1>
        <p className="mt-3 text-[17px] text-[var(--ink-soft)]">
          {result.total === 0
            ? "No tutors match these filters yet."
            : `${result.total} ${result.total === 1 ? "tutor" : "tutors"}, ranked by reviews, completed sessions and demo videos, not by price.`}
        </p>

        <Flyer paper="bond" tilt={-0.4} className="mt-7 px-5 pt-6 pb-5 md:px-7">
          <CourseSearch defaultValue={filters.q} compact />
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] md:flex-wrap">
            <Link href={href({ university: "" })} className="fw-chip" aria-pressed={!filters.university}>
              All universities
            </Link>
            {universities.map((u) => (
              <Link key={u} href={href({ university: u })} className="fw-chip" aria-pressed={filters.university === u}>
                {shortUni(u)}
              </Link>
            ))}
          </div>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] md:flex-wrap">
            <Link href={href({ female: !filters.femaleOnly })} className="fw-chip" aria-pressed={filters.femaleOnly}>
              Female tutors only
            </Link>
            {[250, 300].map((m) => (
              <Link
                key={m}
                href={href({ max: filters.maxPrice === m ? null : m })}
                className="fw-chip"
                aria-pressed={filters.maxPrice === m}
              >
                Up to ৳{m}
              </Link>
            ))}
          </div>
        </Flyer>
      </section>

      <section aria-label="Results" className="mx-auto mt-12 max-w-[1240px] px-5 md:px-8">
        {result.total === 0 ? (
          <Flyer paper="marigold" tilt={1} className="mx-auto max-w-xl px-7 py-10 text-center">
            <p className="fw-display text-[2.4rem]">Nobody has pasted a flyer for this yet.</p>
            <p className="mt-3 text-[16px]">
              Try the course name instead of the code, or remove a filter.
            </p>
            <Link href="/demo/search" className="fw-btn mt-6">
              Show all tutors
            </Link>
          </Flyer>
        ) : (
          <div className="gap-x-8 sm:columns-2 lg:columns-3">
            {result.results.map((t, i) => (
              <div key={t.id} className="mb-10 break-inside-avoid">
                <TutorFlyer tutor={t} index={i} />
              </div>
            ))}
          </div>
        )}
      </section>
      <DemoFooter />
    </>
  );
}
