import { Quotes, Star } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { ReviewHighlight } from "@/server/services/landing-service";

/** A real review from a completed booking, unedited. */
export function ReviewCard({ review }: { review: ReviewHighlight }) {
  return (
    <figure className="flex h-full flex-col rounded-[1.25rem] border border-rule bg-paper p-5">
      <Quotes aria-hidden weight="fill" className="size-7 text-highlighter-ink/40" />
      <div className="mt-2 flex gap-0.5" aria-label={`${review.rating} out of 5`}>
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            aria-hidden
            weight="fill"
            className={i < review.rating ? "size-4 text-ballpoint" : "size-4 text-rule"}
          />
        ))}
      </div>
      <blockquote className="mt-3 line-clamp-6 text-[1.0625rem] leading-relaxed text-ink">
        {review.comment}
      </blockquote>
      <figcaption className="mt-auto pt-4 text-small text-muted">
        <span className="font-semibold text-ink">{review.reviewerName}</span> on{" "}
        <Link href={`/tutors/${review.tutorSlug}`} className="font-semibold text-ballpoint hover:underline">
          {review.tutorName}
        </Link>{" "}
        · {review.courseName}
      </figcaption>
    </figure>
  );
}
