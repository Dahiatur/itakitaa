/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Star } from "@phosphor-icons/react/dist/ssr";
import { shouldShowRating } from "@/lib/format";
import { Price } from "./Price";
import { Stamp } from "./Stamp";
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
};

/**
 * Compact tutor card: proof first, then price and the next slot. Stars appear
 * only after 3 reviews, so a new tutor is never shown as "0.0".
 */
export function TutorSummaryCard({ tutor }: { tutor: TutorSummary }) {
  const count = tutor.ratingCount ?? 0;
  const showRating = shouldShowRating(count) && tutor.ratingAvg != null;
  return (
    <Link
      href={tutor.href}
      className="press grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-start gap-3 rounded-card border border-rule bg-paper p-3 transition-colors hover:border-ballpoint/40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint"
    >
      {tutor.photoUrl ? (
        <img
          src={tutor.photoUrl}
          alt=""
          width={56}
          height={56}
          loading="lazy"
          className="size-14 rounded-card object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="size-14 rounded-card bg-linear-135 from-ballpoint-soft to-ballpoint/45"
        />
      )}
      <span className="min-w-0">
        <span className="block truncate font-semibold text-ink">
          {tutor.name}
        </span>
        {tutor.studyLine ? (
          <span className="block truncate text-small text-muted">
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
          <span className="mt-1 block text-small text-muted">
            Next free: {tutor.nextSlot}
          </span>
        ) : null}
      </span>
      <Price
        amount={tutor.hourlyRate}
        per="hour"
        className="self-start text-[1.0625rem]"
      />
    </Link>
  );
}
