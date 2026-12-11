import Link from "next/link";
import type { PublicTutorSearchResult } from "@/server/services/search-service";
import { formatTaka, shouldShowRating } from "@/lib/format";
import { Flyer, SampleTag, Stamp } from "./Bits";
import { TearTabs } from "./TearTabs";
import { courseCodes, demoSlots, paperFor, shortUni, tiltFor } from "./data";

export function TutorFlyer({
  tutor,
  index,
  className = "",
  tabs = 4,
}: {
  tutor: PublicTutorSearchResult;
  index?: number;
  className?: string;
  tabs?: number;
}) {
  const href = `/demo/tutors/${tutor.slug}`;
  const codes = courseCodes(tutor);
  return (
    <Flyer
      as="article"
      paper={paperFor(tutor.slug)}
      tilt={tiltFor(tutor.slug)}
      index={index}
      className={`flyer-hover flex flex-col ${className}`}
    >
      <div className="flex flex-1 flex-col gap-3 px-5 pt-6 pb-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="fw-display text-[2.1rem]">
            <Link href={href} className="hover:underline decoration-[3px]">
              {tutor.name}
            </Link>
          </h3>
          <SampleTag />
        </div>
        <p className="-mt-1 text-[14px] font-semibold opacity-80">
          {shortUni(tutor.university)} · {tutor.department} · Year {tutor.year}
        </p>
        <p className="fw-display text-[1.35rem] leading-none">
          Teaches {codes.slice(0, 3).join(", ")}
          {codes.length > 3 ? ` +${codes.length - 3}` : ""}
        </p>
        <p className="line-clamp-3 text-[15px] leading-snug opacity-90">{tutor.bio}</p>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-1">
          <Stamp>Uni email checked</Stamp>
          <span className="ml-auto text-right leading-none">
            <span className="fw-display fw-num text-[1.9rem]">{formatTaka(tutor.hourlyRate)}</span>
            <span className="text-[13px]"> / hour</span>
          </span>
        </div>
        <p className="text-[13px] opacity-80">
          {shouldShowRating(tutor.ratingCount)
            ? `${tutor.ratingAvg.toFixed(1)} from ${tutor.ratingCount} reviews · ${tutor.sessionsCompleted} sessions`
            : `${tutor.sessionsCompleted} sessions taught`}
        </p>
      </div>
      <TearTabs slots={demoSlots(tutor.slug, tabs)} tutorName={tutor.name} href={href} />
    </Flyer>
  );
}
