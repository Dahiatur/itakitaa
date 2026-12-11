import type { PrismaClient } from "@prisma/client";
import {
  sampleCourseShowcase,
  sampleFeaturedTutors,
  sampleLandingStats,
  sampleReviewHighlights,
} from "@/server/demo/sample-content";
import { isSampleContentOn } from "@/server/settings-cache";
import { prisma } from "@/lib/db";
import { rankCourseShowcase, type CourseShowcaseItem } from "@/lib/home";
import { reviewerDisplayName } from "@/lib/reviews";
import type { LandingStats } from "@/lib/landing";
import {
  eligibleTutorWhere,
  searchTutors,
  type PublicTutorSearchResult,
} from "./search-service";

/**
 * Real, current numbers for the landing page. Everything is derived from the
 * same eligibility rule as public search, so a pending or suspended profile is
 * never counted. Callers must handle a thrown error (database down) and show an
 * honest empty state rather than a fabricated number.
 */
export async function getLandingStats(
  client: PrismaClient = prisma,
): Promise<LandingStats> {
  if (await isSampleContentOn()) return sampleLandingStats();
  const eligible = eligibleTutorWhere();

  const [tutorCount, sessionTotals, reviewTotals] = await Promise.all([
    client.tutorProfile.count({ where: eligible }),
    client.tutorProfile.aggregate({
      where: eligible,
      _sum: { sessionsCompleted: true },
    }),
    client.review.aggregate({
      where: { isHidden: false },
      _count: { _all: true },
      _avg: { rating: true },
    }),
  ]);

  return {
    tutorCount,
    reviewCount: reviewTotals._count._all,
    averageRating: reviewTotals._avg.rating ?? null,
    completedSessions: sessionTotals._sum.sessionsCompleted ?? 0,
  };
}

/**
 * A few real approved tutors for the landing page, in the same quality order as
 * search. Reuses the public projection, so no email or Meet link can leak.
 */
export async function getFeaturedTutors(
  limit = 3,
  client: PrismaClient = prisma,
): Promise<PublicTutorSearchResult[]> {
  if (await isSampleContentOn()) return sampleFeaturedTutors(limit);
  if (limit <= 0) return [];

  const result = await searchTutors(
    {
      q: "",
      university: "",
      femaleOnly: false,
      minPrice: null,
      maxPrice: null,
      page: 1,
    },
    client,
  );

  return result.results.slice(0, limit);
}

/**
 * Course names that eligible tutors teach, most-taught first, for the one-tap
 * chips under the home search. Real data only: an empty list hides the chips.
 */
export async function getPopularCourses(
  limit = 6,
  client: PrismaClient = prisma,
): Promise<string[]> {
  return (await getCourseShowcase(limit, client)).map((course) => course.label);
}

/**
 * Courses eligible tutors teach, most-taught first, with how many tutors teach
 * each. Real data only: an empty list hides the chips and the showcase.
 */
export async function getCourseShowcase(
  limit = 10,
  client: PrismaClient = prisma,
): Promise<CourseShowcaseItem[]> {
  if (await isSampleContentOn()) return sampleCourseShowcase(limit);
  if (limit <= 0) return [];
  const rows = await client.tutorCourse.groupBy({
    by: ["courseName"],
    where: { tutor: eligibleTutorWhere() },
    _count: { tutorId: true },
    orderBy: { _count: { tutorId: "desc" } },
    take: 60,
  });
  return rankCourseShowcase(
    rows.map((row) => ({ courseName: row.courseName, tutorCount: row._count.tutorId })),
    limit,
  );
}

export type ReviewHighlight = {
  id: string;
  rating: number;
  comment: string;
  courseName: string;
  reviewerName: string;
  tutorName: string;
  tutorSlug: string;
};

/**
 * Recent, visible, written reviews from real completed bookings for the home
 * page. Nothing is edited or picked by hand; an empty list hides the section.
 */
export async function getReviewHighlights(
  limit = 8,
  client: PrismaClient = prisma,
): Promise<ReviewHighlight[]> {
  if (await isSampleContentOn()) return sampleReviewHighlights(limit);
  const rows = await client.review.findMany({
    where: {
      isHidden: false,
      rating: { gte: 4 },
      comment: { not: null },
      tutor: eligibleTutorWhere(),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      rating: true,
      comment: true,
      booking: { select: { courseName: true } },
      student: { select: { name: true } },
      tutor: { select: { slug: true, user: { select: { name: true } } } },
    },
  });
  return rows
    .filter((row) => row.comment && row.comment.trim().length >= 12)
    .map((row) => ({
      id: row.id,
      rating: row.rating,
      comment: row.comment!.trim(),
      courseName: row.booking.courseName,
      reviewerName: reviewerDisplayName(row.student.name),
      tutorName: row.tutor.user.name,
      tutorSlug: row.tutor.slug,
    }));
}
