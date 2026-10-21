import { describe, expect, it } from "vitest";
import {
  normalizeRatingAverage,
  reviewEligibility,
  reviewerDisplayName,
  summarizeRatings,
  summarizeReviewRows,
} from "@/lib/reviews";
import {
  createReviewSchema,
  restrictUserSchema,
} from "@/lib/validation/review";

describe("review eligibility", () => {
  it("allows the student once, after a completed booking", () => {
    expect(
      reviewEligibility({
        actorId: "student-1",
        studentId: "student-1",
        status: "COMPLETED",
        hasReview: false,
      }),
    ).toEqual({ eligible: true });
  });

  it("rejects a tutor or another student", () => {
    const result = reviewEligibility({
      actorId: "tutor-1",
      studentId: "student-1",
      status: "COMPLETED",
      hasReview: false,
    });

    expect(result.eligible).toBe(false);
    if (!result.eligible) {
      expect(result.code).toBe("STUDENT_ONLY");
    }
  });

  it("rejects a session that is not complete", () => {
    const result = reviewEligibility({
      actorId: "student-1",
      studentId: "student-1",
      status: "COMPLETION_PENDING",
      hasReview: false,
    });

    expect(result.eligible).toBe(false);
    if (!result.eligible) {
      expect(result.code).toBe("REVIEW_NOT_OPEN");
    }
  });

  it("rejects a duplicate review", () => {
    const result = reviewEligibility({
      actorId: "student-1",
      studentId: "student-1",
      status: "COMPLETED",
      hasReview: true,
    });

    expect(result.eligible).toBe(false);
    if (!result.eligible) {
      expect(result.code).toBe("REVIEW_ALREADY_SUBMITTED");
    }
  });
});

describe("rating aggregate math", () => {
  it("rounds the average to two decimals", () => {
    expect(summarizeRatings([5, 4, 4])).toEqual({
      ratingAvg: 4.33,
      ratingCount: 3,
    });
    expect(normalizeRatingAverage(4.666)).toBe(4.67);
    expect(normalizeRatingAverage(null)).toBe(0);
  });

  it("excludes hidden reviews from the average and count", () => {
    expect(
      summarizeReviewRows([
        { rating: 5, isHidden: false },
        { rating: 1, isHidden: true },
        { rating: 4, isHidden: false },
      ]),
    ).toEqual({ ratingAvg: 4.5, ratingCount: 2 });
  });

  it("returns zero when every review is hidden", () => {
    expect(
      summarizeReviewRows([{ rating: 5, isHidden: true }]),
    ).toEqual({ ratingAvg: 0, ratingCount: 0 });
  });
});

describe("review privacy and validation", () => {
  it("shortens a reviewer name to first name and last initial", () => {
    expect(reviewerDisplayName("Nusrat Jahan")).toBe("Nusrat J.");
    expect(reviewerDisplayName("  Rafi  ")).toBe("Rafi");
    expect(reviewerDisplayName("")).toBe("A student");
  });

  it("accepts a rating and trims an empty note to null", () => {
    expect(createReviewSchema.parse({ rating: "5", comment: "   " })).toEqual({
      rating: 5,
      comment: null,
    });
    expect(createReviewSchema.safeParse({ rating: 0 }).success).toBe(false);
    expect(createReviewSchema.safeParse({ rating: 6 }).success).toBe(false);
  });

  it("requires a reason and days for a suspension", () => {
    expect(
      restrictUserSchema.safeParse({
        action: "SUSPEND",
        reason: "Repeated harassment after a warning.",
        suspendDays: 7,
      }).success,
    ).toBe(true);
    expect(
      restrictUserSchema.safeParse({ action: "SUSPEND", reason: "short" })
        .success,
    ).toBe(false);
    expect(
      restrictUserSchema.safeParse({
        action: "SUSPEND",
        reason: "Repeated harassment after a warning.",
      }).success,
    ).toBe(false);
  });
});
