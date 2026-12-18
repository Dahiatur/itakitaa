import Link from "next/link";
import type { CSSProperties } from "react";
import { flyerPaper, flyerTilt } from "@/lib/flyer";
import { Star } from "@phosphor-icons/react/dist/ssr";
import { shouldShowRating } from "@/lib/format";
import { Price } from "./Price";
import { Stamp } from "./Stamp";
import { Avatar } from "./Avatar";
import { Badge } from "./Badge";

export type TutorSummary = {
  href: string;
  name: string;
  /** "EEE, SUST · 4th year" */
  studyLine?: string | null;
  photoUrl?: string | null;
  hourlyRate: number;
  /** What was verified for the searched course, e.g. "Got A+ in EEE 101". */
  proof?: string | null;
  /** Next bookable slot, already formatted in Dhaka time. */
  nextSlot?: string | null;
  ratingAvg?: number | null;
  ratingCount?: number;
  /** Course codes for the tear-off tabs. */
  courses?: readonly string[];
};

/**
 * Compact tutor card, drawn as a pasted tuition handbill (D075): proof first,
 * then price and the next slot, with the courses on tear-off tabs. Stars
 * appear only after 3 reviews, so a new tutor is never shown as "0.0".
 */
export function TutorSummaryCard({ tutor }: { tutor: TutorSummary }) {
  const count = tutor.ratingCount ?? 0;
  const showRating = shouldShowRating(count) && tutor.ratingAvg != null;
  return (
    <Link
      href={tutor.href}
      style={{ "--tilt": flyerTilt(tutor.href) } as CSSProperties}
      className={`flyer flex h-full flex-col text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint ${flyerPaper(tutor.href)}`}
    >
      <span className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-start gap-3 px-3.5 pb-3.5 pt-5">
      <Avatar
        name={tutor.name}
        photoUrl={tutor.photoUrl}
        className="size-14 -rotate-3 rounded-md border-[3px] border-white text-title shadow-md"
      />
      <span className="min-w-0">
        <span className="block truncate font-display text-[1.1875rem] font-bold text-ink">
          {tutor.name}
        </span>
        {tutor.studyLine ? (
          <span className="block truncate text-small text-ink/75">
            {tutor.studyLine}
          </span>
        ) : null}
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          {tutor.proof ? <Stamp>{tutor.proof}</Stamp> : null}
          {showRating ? (
            <span className="inline-flex items-center gap-0.5 text-small font-semibold">
              <Star aria-hidden weight="fill" className="size-3.5 text-ink" />
              {tutor.ratingAvg!.toFixed(1)}
              <span className="font-normal text-muted">({count})</span>
            </span>
          ) : count === 0 ? (
            <Badge tone="brand">New tutor</Badge>
          ) : null}
        </span>
        {tutor.nextSlot ? (
          <span className="mt-1 block text-small text-ink/75">
            Next free: {tutor.nextSlot}
          </span>
        ) : null}
      </span>
      <Price
        amount={tutor.hourlyRate}
        per="hour"
        className="self-start text-[1.25rem] [&_span]:text-ink/70"
      />
      </span>
      {tutor.courses && tutor.courses.length > 0 ? (
        <span className="tear-tabs mt-auto [&>*]:min-h-[4.5rem]">
          {tutor.courses.slice(0, 5).map((code) => (
            <span key={code} className="tear-tab-hover">
              <span>{code}</span>
            </span>
          ))}
        </span>
      ) : null}
    </Link>
  );
}
