import type { Prisma, PrismaClient } from "@prisma/client";
import { LOW_RATING_THRESHOLD } from "@/config/reviews";
import { prisma } from "@/lib/db";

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
