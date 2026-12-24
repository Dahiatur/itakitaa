import {
  REVIEW_HELD_PHONE_REASON,
  REVIEW_MAX_RATING,
  REVIEW_MIN_RATING,
} from "@/config/reviews";

const reviewDate = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

export function BookingReviewCard(props: {
  review: {
    id: string;
    rating: number;
    comment: string | null;
    isHidden: boolean;
    hiddenReason: string | null;
    createdAt: Date;
  };
}) {
  const rating = Math.max(
    REVIEW_MIN_RATING,
    Math.min(REVIEW_MAX_RATING, props.review.rating),
  );
  const filled = "\u2605".repeat(rating);
  const empty = "\u2605".repeat(REVIEW_MAX_RATING - rating);

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">Your review</h2>
        <span className="text-xs text-muted">
          {reviewDate.format(props.review.createdAt)}
        </span>
      </div>
      <p
        className="mt-2 text-lg text-accent"
        aria-label={`${rating} out of ${REVIEW_MAX_RATING}`}
      >
        {filled}
        <span className="text-line">{empty}</span>
      </p>
      {props.review.comment ? (
        <p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm leading-6">
          {props.review.comment}
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted">You didn&apos;t add a note.</p>
      )}

      {props.review.isHidden && props.review.hiddenReason !== REVIEW_HELD_PHONE_REASON ? (
        <div className="mt-3 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-3 text-sm leading-6">
          <p className="font-semibold">This review is hidden from the public.</p>
          <p className="mt-1 text-muted">
            {props.review.hiddenReason
              ? `Our team's note: ${props.review.hiddenReason}`
              : "Our team hid it while they look into a concern."}{" "}
            If you think this is a mistake, contact support and a person will
            read it again.
          </p>
        </div>
      ) : null}
    </section>
  );
}
