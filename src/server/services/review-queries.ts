import type { Prisma, PrismaClient } from "@prisma/client";
import { LOW_RATING_THRESHOLD, REVIEW_REQUEST_WINDOW_DAYS } from "@/config/reviews";
import { prisma } from "@/lib/db";
import { reviewerDisplayName } from "@/lib/reviews";

export type DbClient = PrismaClient;

const adminReviewInclude = {
  booking: {
    select: {
      id: true,
      code: true,
      courseName: true,
      startAt: true,
      status: true,
    },
  },
  student: { select: { id: true, name: true } },
  tutor: {
    select: {
      id: true,
      slug: true,
      userId: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
} satisfies Prisma.ReviewInclude;

export type AdminReviewRow = Prisma.ReviewGetPayload<{
  include: typeof adminReviewInclude;
}>;

export type AdminReviewQueue = {
  lowRatings: AdminReviewRow[];
  hidden: AdminReviewRow[];
  recent: AdminReviewRow[];
};

export async function listLowRatingReviews(
  client: DbClient = prisma,
  take = 50,
): Promise<AdminReviewRow[]> {
  return client.review.findMany({
    where: { isHidden: false, rating: { lte: LOW_RATING_THRESHOLD } },
    orderBy: { createdAt: "desc" },
    take,
    include: adminReviewInclude,
  });
}

export async function listHiddenReviews(
  client: DbClient = prisma,
  take = 50,
): Promise<AdminReviewRow[]> {
  return client.review.findMany({
    where: { isHidden: true },
    orderBy: { createdAt: "desc" },
    take,
    include: adminReviewInclude,
  });
}

export async function listRecentReviews(
  client: DbClient = prisma,
  take = 50,
): Promise<AdminReviewRow[]> {
  return client.review.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: adminReviewInclude,
  });
}

export async function getAdminReviewQueue(
  client: DbClient = prisma,
): Promise<AdminReviewQueue> {
  const [lowRatings, hidden, recent] = await Promise.all([
    listLowRatingReviews(client),
    listHiddenReviews(client),
    listRecentReviews(client),
  ]);

  return { lowRatings, hidden, recent };
}

export type AwaitingReviewRow = {
  id: string;
  courseName: string;
  startAt: Date;
  cohort: { title: string } | null;
  tutor: { user: { name: string } };
};

/**
 * Completed sessions the student can still rate (D066): no review yet and
 * finished within the review-request window. Newest first.
 */
export async function listBookingsAwaitingReview(
  studentId: string,
  options: { now?: Date; take?: number } = {},
  client: DbClient = prisma,
): Promise<AwaitingReviewRow[]> {
  const now = options.now ?? new Date();
  const since = new Date(now.getTime() - REVIEW_REQUEST_WINDOW_DAYS * 86_400_000);
  return client.booking.findMany({
    where: {
      studentId,
      status: "COMPLETED",
      completedAt: { gte: since },
      review: { is: null },
    },
    select: {
      id: true,
      courseName: true,
      startAt: true,
      cohort: { select: { title: true } },
      tutor: { select: { user: { select: { name: true } } } },
    },
    orderBy: { completedAt: "desc" },
    take: options.take ?? 3,
  });
}

export type TutorRatingSummary = {
  ratingAvg: number;
  ratingCount: number;
  latest: Array<{
    id: string;
    rating: number;
    comment: string | null;
    createdAt: Date;
    courseName: string;
    studentName: string;
  }>;
};

/** What a tutor sees about their own reviews: visible ones only (D066). */
export async function getTutorRatingSummary(
  tutorUserId: string,
  client: DbClient = prisma,
): Promise<TutorRatingSummary | null> {
  const profile = await client.tutorProfile.findUnique({
    where: { userId: tutorUserId },
    select: {
      ratingAvg: true,
      ratingCount: true,
      reviews: {
        where: { isHidden: false },
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          booking: { select: { courseName: true, cohort: { select: { title: true } } } },
          student: { select: { name: true } },
        },
      },
    },
  });
  if (!profile) return null;
  return {
    ratingAvg: profile.ratingAvg,
    ratingCount: profile.ratingCount,
    latest: profile.reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      courseName: review.booking.cohort?.title ?? review.booking.courseName,
      studentName: reviewerDisplayName(review.student.name),
    })),
  };
}
