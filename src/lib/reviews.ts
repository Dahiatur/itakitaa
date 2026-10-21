import type { BookingStatus } from "@prisma/client";
import { LOW_RATING_THRESHOLD } from "@/config/reviews";

export type ReviewEligibilityCode =
  | "STUDENT_ONLY"
  | "REVIEW_NOT_OPEN"
  | "REVIEW_ALREADY_SUBMITTED";

export type ReviewEligibility =
  | { eligible: true }
  | { eligible: false; code: ReviewEligibilityCode; message: string };

/**
 * One review, from the student, after a completed booking. The service uses
 * the same rule as the tests so a tutor or an early request cannot create one.
 */
export function reviewEligibility(input: {
  actorId: string;
  studentId: string;
  status: BookingStatus;
  hasReview: boolean;
}): ReviewEligibility {
  if (input.actorId !== input.studentId) {
    return {
      eligible: false,
      code: "STUDENT_ONLY",
      message: "Only the student who attended this session can leave a review.",
    };
  }

  if (input.status !== "COMPLETED") {
    return {
      eligible: false,
      code: "REVIEW_NOT_OPEN",
      message: "You can leave a review once the session is complete.",
    };
  }

  if (input.hasReview) {
    return {
      eligible: false,
      code: "REVIEW_ALREADY_SUBMITTED",
      message: "You've already reviewed this session.",
    };
  }

  return { eligible: true };
}

export type RatingSummary = {
  ratingAvg: number;
  ratingCount: number;
};

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Canonical average math. The database aggregate and this function must agree:
 * two decimal places, 0 when there are no visible reviews, clamped to 0-5.
 */
export function normalizeRatingAverage(value: number | null | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 0;
  }
  return roundToTwo(Math.min(5, Math.max(0, value)));
}

export function summarizeRatings(ratings: number[]): RatingSummary {
  const valid = ratings.filter(
    (rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5,
  );
  if (valid.length === 0) return { ratingAvg: 0, ratingCount: 0 };

  const sum = valid.reduce((total, rating) => total + rating, 0);
  return {
    ratingAvg: normalizeRatingAverage(sum / valid.length),
    ratingCount: valid.length,
  };
}

/** Hidden reviews never affect the public rating or count. */
export function summarizeReviewRows(
  rows: Array<{ rating: number; isHidden: boolean }>,
): RatingSummary {
  return summarizeRatings(
    rows.filter((row) => !row.isHidden).map((row) => row.rating),
  );
}

/** "Nusrat Jahan" becomes "Nusrat J." so public pages never expose a full name. */
export function reviewerDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A student";
  if (parts.length === 1) return parts[0];

  const first = parts[0];
  const lastInitial = parts[parts.length - 1][0]?.toUpperCase();
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

export function isLowRating(rating: number): boolean {
  return rating <= LOW_RATING_THRESHOLD;
}
