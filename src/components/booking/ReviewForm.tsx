"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  REVIEW_COMMENT_MAX_LENGTH,
  REVIEW_MAX_RATING,
  REVIEW_MIN_RATING,
} from "@/config/reviews";
import { postJson } from "@/lib/client-api";

type ReviewResponse = {
  reviewId: string;
  rating: number;
  message: string;
};

const RATING_CHOICES = Array.from(
  { length: REVIEW_MAX_RATING - REVIEW_MIN_RATING + 1 },
  (_, index) => REVIEW_MIN_RATING + index,
);

export function ReviewForm(props: { bookingId: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);

    const result = await postJson<ReviewResponse>(
      `/api/bookings/${props.bookingId}/review`,
      { rating, comment },
    );

    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setDone(result.data.message);
    router.refresh();
  }

  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-base font-bold">How was your session?</h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        A short review helps the next student choose with confidence. Only
        students with a completed booking can leave one. Your first name and
        last initial will show next to it; your email and phone stay private.
      </p>

      {done ? (
        <div className="success-box mt-4" role="status">
          {done}
        </div>
      ) : null}

      <div className="mt-4" role="group" aria-label="Rating from 1 to 5">
        <p className="label">Your rating</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {RATING_CHOICES.map((value) => (
            <button
              key={value}
              type="button"
              className={
                value === rating
                  ? "btn-primary min-h-11 min-w-11 px-0 py-0 text-lg"
                  : "btn-secondary min-h-11 min-w-11 px-0 py-0 text-lg"
              }
              aria-pressed={value === rating}
              aria-label={`${value} out of 5`}
              disabled={busy || Boolean(done)}
              onClick={() => setRating(value)}
            >
              {value}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">
          {rating === 5
            ? "Excellent"
            : rating === 4
              ? "Good"
              : rating === 3
                ? "Okay"
                : rating === 2
                  ? "Not great"
                  : "Poor"}
        </p>
      </div>

      <label htmlFor="review-comment" className="label mt-4">
        Anything you&apos;d like to add? (optional)
      </label>
      <textarea
        id="review-comment"
        className="field min-h-28 resize-y"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        maxLength={REVIEW_COMMENT_MAX_LENGTH}
        placeholder="What went well? What should the next student know?"
        disabled={busy || Boolean(done)}
      />
      <p className="mt-1 text-right text-xs text-muted">
        {comment.length}/{REVIEW_COMMENT_MAX_LENGTH}
      </p>

      {error ? (
        <p className="error-box mt-3" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        className="btn-primary mt-4 w-full"
        disabled={busy || Boolean(done)}
        onClick={() => void submit()}
      >
        {busy ? "Saving..." : done ? "Review saved" : "Post my review"}
      </button>
    </section>
  );
}
