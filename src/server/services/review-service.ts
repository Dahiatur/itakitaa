import type { Prisma, PrismaClient } from "@prisma/client";
import { REVIEW_HELD_PHONE_REASON, REVIEW_REQUEST_WINDOW_DAYS } from "@/config/reviews";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { containsPhoneNumber } from "@/lib/flags";
import { logger } from "@/lib/logger";
import { normalizeRatingAverage, reviewEligibility } from "@/lib/reviews";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import type { CreateReviewInput } from "@/lib/validation/review";
import { sendReviewRequestEmail } from "@/lib/email/review-emails";
import { sendHeldReviewAdminAlert } from "@/lib/email/safety-emails";
import { assertAccountActive } from "@/server/services/account-service";

export type DbClient = PrismaClient;

const reviewBookingSelect = {
  id: true,
  code: true,
  status: true,
  courseName: true,
  completedAt: true,
  studentId: true,
  tutorId: true,
  student: { select: { id: true, name: true, email: true } },
  tutor: {
    select: {
      id: true,
      userId: true,
      slug: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
  review: { select: { id: true } },
} satisfies Prisma.BookingSelect;

export type ReviewResult = {
  reviewId: string;
  bookingId: string;
  rating: number;
  comment: string | null;
  ratingAvg: number;
  ratingCount: number;
  createdAt: Date;
};

function notFound(): ApiError {
  return new ApiError(
    "BOOKING_NOT_FOUND",
    "We couldn't find that completed booking on your account.",
    404,
  );
}

async function lockTutorProfile(
  tx: Prisma.TransactionClient,
  tutorId: string,
): Promise<void> {
  // Serialize aggregate updates for the same tutor. Without this, two reviews
  // arriving together could each aggregate before the other commits and leave
  // a rating that does not match the visible rows.
  await tx.$queryRaw`SELECT id FROM "TutorProfile" WHERE id = ${tutorId} FOR UPDATE`;
}

export async function recomputeTutorRating(
  tx: Prisma.TransactionClient,
  tutorId: string,
): Promise<{ ratingAvg: number; ratingCount: number }> {
  const aggregate = await tx.review.aggregate({
    where: { tutorId, isHidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  });

  const ratingAvg = normalizeRatingAverage(aggregate._avg.rating);
  const ratingCount = aggregate._count._all;

  await tx.tutorProfile.update({
    where: { id: tutorId },
    data: { ratingAvg, ratingCount },
  });

  return { ratingAvg, ratingCount };
}

/**
 * A student can leave exactly one review after completion. The booking's tutor
 * and student come from the database, never from the request, so a caller
 * cannot review a different tutor or invent a completed booking.
 */
export async function createReview(
  actorId: string,
  bookingId: string,
  input: CreateReviewInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<ReviewResult> {
  await assertAccountActive(actorId, options, client);

  const booking = await client.booking.findFirst({
    where: { id: bookingId, studentId: actorId },
    select: reviewBookingSelect,
  });

  if (!booking) throw notFound();

  const eligibility = reviewEligibility({
    actorId,
    studentId: booking.studentId,
    status: booking.status,
    hasReview: Boolean(booking.review),
  });

  if (!eligibility.eligible) {
    throw new ApiError(
      eligibility.code,
      eligibility.message,
      eligibility.code === "REVIEW_ALREADY_SUBMITTED" ? 409 : 422,
    );
  }

  // D097: a note with a phone number is saved hidden, so it stays off the
  // public profile and out of the rating until an admin unhides it.
  const held = input.comment !== null && containsPhoneNumber(input.comment);
  let result: ReviewResult;

  try {
    result = await client.$transaction(
      async (tx) => {
        const current = await tx.booking.findFirst({
          where: { id: booking.id, studentId: actorId },
          select: reviewBookingSelect,
        });

        if (!current) throw notFound();

        const currentEligibility = reviewEligibility({
          actorId,
          studentId: current.studentId,
          status: current.status,
          hasReview: Boolean(current.review),
        });

        if (!currentEligibility.eligible) {
          throw new ApiError(
            currentEligibility.code,
            currentEligibility.message,
            currentEligibility.code === "REVIEW_ALREADY_SUBMITTED"
              ? 409
              : 422,
          );
        }

        await lockTutorProfile(tx, current.tutorId);

        const review = await tx.review.create({
          data: {
            bookingId: current.id,
            studentId: current.studentId,
            tutorId: current.tutorId,
            rating: input.rating,
            comment: input.comment,
            isHidden: held,
            hiddenReason: held ? REVIEW_HELD_PHONE_REASON : null,
          },
          select: {
            id: true,
            rating: true,
            comment: true,
            createdAt: true,
          },
        });

        const summary = await recomputeTutorRating(tx, current.tutorId);

        return {
          reviewId: review.id,
          bookingId: current.id,
          rating: review.rating,
          comment: review.comment,
          ratingAvg: summary.ratingAvg,
          ratingCount: summary.ratingCount,
          createdAt: review.createdAt,
        };
      },
      { maxWait: 5_000, timeout: 20_000 },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(
        "REVIEW_ALREADY_SUBMITTED",
        "You've already reviewed this session.",
        409,
      );
    }
    throw error;
  }

  if (held) {
    // Best effort: the review is saved and listed under hidden reviews anyway.
    try {
      await sendHeldReviewAdminAlert({
        reviewId: result.reviewId,
        bookingId: result.bookingId,
        bookingCode: booking.code,
        studentName: booking.student.name,
        client,
      });
    } catch (error) {
      logger.error("Could not send held review alert", error, { reviewId: result.reviewId });
    }
  }

  return result;
}

async function requireAdminActor(
  adminId: string,
  client: DbClient,
): Promise<void> {
  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });

  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError(
      "FORBIDDEN",
      "That area is only for the itakitaa team.",
      403,
    );
  }
}

export type ModerationReviewResult = {
  reviewId: string;
  tutorId: string;
  isHidden: boolean;
  ratingAvg: number;
  ratingCount: number;
};

async function setReviewHidden(
  adminId: string,
  reviewId: string,
  hidden: boolean,
  reason: string | null,
  client: DbClient,
): Promise<ModerationReviewResult> {
  await requireAdminActor(adminId, client);

  const existing = await client.review.findUnique({
    where: { id: reviewId },
    select: { id: true, tutorId: true, isHidden: true, rating: true },
  });

  if (!existing) {
    throw new ApiError(
      "REVIEW_NOT_FOUND",
      "We couldn't find that review. Refresh the page and try again.",
      404,
    );
  }

  if (existing.isHidden === hidden) {
    throw new ApiError(
      "REVIEW_STATE_UNCHANGED",
      hidden
        ? "That review is already hidden."
        : "That review is already visible.",
      409,
    );
  }

  return client.$transaction(
    async (tx) => {
      await lockTutorProfile(tx, existing.tutorId);

      const updated = await tx.review.updateMany({
        where: { id: reviewId, isHidden: !hidden },
        data: {
          isHidden: hidden,
          hiddenReason: hidden ? reason : null,
        },
      });

      if (updated.count === 0) {
        throw new ApiError(
          "REVIEW_STATE_UNCHANGED",
          "That review just changed. Refresh the page and try again.",
          409,
        );
      }

      const summary = await recomputeTutorRating(tx, existing.tutorId);

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: hidden ? "REVIEW_HIDDEN" : "REVIEW_UNHIDDEN",
          entityType: "Review",
          entityId: reviewId,
          metadata: {
            tutorId: existing.tutorId,
            rating: existing.rating,
            hiddenReason: reason,
            ratingAvg: summary.ratingAvg,
            ratingCount: summary.ratingCount,
          },
        },
      });

      return {
        reviewId,
        tutorId: existing.tutorId,
        isHidden: hidden,
        ratingAvg: summary.ratingAvg,
        ratingCount: summary.ratingCount,
      };
    },
    { maxWait: 5_000, timeout: 20_000 },
  );
}

export async function hideReview(
  adminId: string,
  reviewId: string,
  reason: string,
  client: DbClient = prisma,
): Promise<ModerationReviewResult> {
  return setReviewHidden(adminId, reviewId, true, reason.trim(), client);
}

export async function unhideReview(
  adminId: string,
  reviewId: string,
  client: DbClient = prisma,
): Promise<ModerationReviewResult> {
  return setReviewHidden(adminId, reviewId, false, null, client);
}

export type ReviewRequestResult = {
  scanned: number;
  sent: number;
  duplicate: number;
  failed: number;
};

/**
 * Cron task: ask students to review completed sessions, once per booking. The
 * unique dedupe key makes a second tick a no-op, and a booking with a review is
 * never selected again.
 */
export async function sendDueReviewRequests(
  options: { now?: Date; limit?: number } = {},
  client: DbClient = prisma,
): Promise<ReviewRequestResult> {
  const now = options.now ?? new Date();
  const since = new Date(
    now.getTime() - REVIEW_REQUEST_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  );

  const due = await client.booking.findMany({
    where: {
      status: "COMPLETED",
      completedAt: { gte: since, lte: now },
      review: { is: null },
    },
    select: {
      id: true,
      code: true,
      courseName: true,
      student: { select: { id: true, name: true, email: true } },
      tutor: { select: { user: { select: { name: true } } } },
    },
    orderBy: { completedAt: "asc" },
    take: options.limit ?? 100,
  });

  let sent = 0;
  let duplicate = 0;
  let failed = 0;

  for (const booking of due) {
    const result = await sendReviewRequestEmail({
      bookingId: booking.id,
      bookingCode: booking.code,
      courseName: booking.courseName,
      student: booking.student,
      tutorName: booking.tutor.user.name,
      client,
    });

    if (result === "sent") sent += 1;
    else if (result === "duplicate") duplicate += 1;
    else failed += 1;
  }

  return { scanned: due.length, sent, duplicate, failed };
}
