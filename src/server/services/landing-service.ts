import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import { rankPopularCourses } from "@/lib/home";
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
  if (limit <= 0) return [];
  const rows = await client.tutorCourse.groupBy({
    by: ["courseName"],
    where: { tutor: eligibleTutorWhere() },
    _count: { tutorId: true },
    orderBy: { _count: { tutorId: "desc" } },
    take: 50,
  });
  return rankPopularCourses(
    rows.map((row) => ({ courseName: row.courseName, tutorCount: row._count.tutorId })),
    limit,
  );
}
