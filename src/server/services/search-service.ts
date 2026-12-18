import type { Prisma, PrismaClient } from "@prisma/client";
import {
  sampleDiscoverableTutors,
  sampleSearchTutors,
  sampleTutorBySlug,
} from "@/server/demo/sample-content";
import { isSampleContentOn } from "@/server/settings-cache";
import { PUBLIC_REVIEW_LIMIT } from "@/config/reviews";
import { SEARCH_FETCH_LIMIT, SEARCH_PAGE_SIZE } from "@/config/quality";
import { prisma } from "@/lib/db";
import { findUniversityGroup, universityNamesOfKind } from "@/config/universities";
import { reviewerDisplayName } from "@/lib/reviews";
import {
  matchesTutorQuery,
  paginateRanked,
  rankTutors,
  type SearchFilters,
} from "@/lib/search";
import {
  MAX_HOURLY_RATE,
  MIN_HOURLY_RATE,
} from "@/lib/validation/tutor";
import { getMediaUrl } from "@/server/storage";

export type DbClient = PrismaClient;

/**
 * Public reads only. Deliberately does not select `meetLink`, `user.email`, or
 * any moderation/suspension fields, so they cannot leak into search results or
 * profile pages by accident.
 */
export const publicTutorSelect = {
  id: true,
  slug: true,
  bio: true,
  hourlyRate: true,
  demoVideoKey: true,
  ratingAvg: true,
  ratingCount: true,
  sessionsCompleted: true,
  sessionsCancelled: true,
  createdAt: true,
  user: {
    select: {
      name: true,
      avatarKey: true,
      university: true,
      department: true,
      year: true,
    },
  },
  courses: {
    select: { courseName: true, universityCode: true },
    orderBy: { courseName: "asc" as const },
  },
} satisfies Prisma.TutorProfileSelect;

type PublicTutorRow = Prisma.TutorProfileGetPayload<{
  select: typeof publicTutorSelect;
}>;

const publicTutorProfileSelect = {
  ...publicTutorSelect,
  reviews: {
    where: { isHidden: false },
    orderBy: { createdAt: "desc" as const },
    take: PUBLIC_REVIEW_LIMIT,
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      student: { select: { name: true } },
      booking: { select: { courseName: true } },
    },
  },
} satisfies Prisma.TutorProfileSelect;

export type PublicTutorCourse = {
  courseName: string;
  universityCode: string | null;
};

export type PublicTutorSearchResult = {
  id: string;
  slug: string;
  name: string;
  university: string | null;
  department: string | null;
  year: number | null;
  photoUrl: string | null;
  bio: string;
  hourlyRate: number;
  courses: PublicTutorCourse[];
  ratingAvg: number;
  ratingCount: number;
  sessionsCompleted: number;
  isNew: boolean;
};

export type PublicTutorReview = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: Date;
  courseName: string;
  reviewerName: string;
};

export type PublicTutorProfile = PublicTutorSearchResult & {
  videoUrl: string | null;
  reviews: PublicTutorReview[];
};

export type SearchTutorsResult = {
  results: PublicTutorSearchResult[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
};

/**
 * The single definition of "eligible for public discovery": approved, complete,
 * inside the rate range, and attached to a real, currently active user.
 */
export function eligibleTutorWhere(
  now: Date = new Date(),
): Prisma.TutorProfileWhereInput {
  return {
    status: "APPROVED",
    bio: { not: "" },
    demoVideoKey: { not: null },
    meetLink: { not: null },
    hourlyRate: { gte: MIN_HOURLY_RATE, lte: MAX_HOURLY_RATE },
    courses: { some: {} },
    user: {
      isBanned: false,
      avatarKey: { not: null },
      OR: [{ suspendedUntil: null }, { suspendedUntil: { lte: now } }],
    },
  };
}

export function buildTutorSearchWhere(
  filters: SearchFilters,
  now: Date = new Date(),
): Prisma.TutorProfileWhereInput {
  const conditions: Prisma.TutorProfileWhereInput[] = [
    eligibleTutorWhere(now),
  ];

  if (filters.q) {
    conditions.push({
      OR: [
        {
          user: {
            name: { contains: filters.q, mode: "insensitive" },
          },
        },
        {
          courses: {
            some: {
              courseName: { contains: filters.q, mode: "insensitive" },
            },
          },
        },
        {
          courses: {
            some: {
              universityCode: { contains: filters.q, mode: "insensitive" },
            },
          },
        },
      ],
    });
  }

  if (filters.university) {
    const group = findUniversityGroup(filters.university);
    conditions.push({
      user: {
        university: group
          ? { in: universityNamesOfKind(group.kind), mode: "insensitive" }
          : filters.university,
      },
    });
  }

  // Male or female only (D076); OTHER and unset are never a filter value.
  if (filters.gender) {
    conditions.push({ user: { gender: filters.gender } });
  }

  if (filters.minPrice !== null) {
    conditions.push({ hourlyRate: { gte: filters.minPrice } });
  }
  if (filters.maxPrice !== null) {
    conditions.push({ hourlyRate: { lte: filters.maxPrice } });
  }

  return { AND: conditions };
}

function toPublicTutor(row: PublicTutorRow): PublicTutorSearchResult {
  return {
    id: row.id,
    slug: row.slug,
    name: row.user.name,
    university: row.user.university,
    department: row.user.department,
    year: row.user.year,
    photoUrl: getMediaUrl(row.user.avatarKey),
    bio: row.bio,
    hourlyRate: row.hourlyRate,
    courses: row.courses.map((course) => ({
      courseName: course.courseName,
      universityCode: course.universityCode,
    })),
    ratingAvg: row.ratingAvg,
    ratingCount: row.ratingCount,
    sessionsCompleted: row.sessionsCompleted,
    isNew: row.ratingCount === 0,
  };
}

export async function searchTutors(
  filters: SearchFilters,
  client: DbClient = prisma,
): Promise<SearchTutorsResult> {
  if (await isSampleContentOn()) return sampleSearchTutors(filters);
  const rows = await client.tutorProfile.findMany({
    where: buildTutorSearchWhere(filters),
    select: publicTutorSelect,
    // Newest first before the cap so a full backlog does not always favour the
    // oldest profiles. Final ordering is score-based below.
    orderBy: [{ createdAt: "desc" }],
    take: SEARCH_FETCH_LIMIT,
  });

  // SQL already applies the query filter. This keeps the exact matching rule
  // in one tested place and acts as a defensive guard.
  const matching = filters.q
    ? rows.filter((row) =>
        matchesTutorQuery(
          { name: row.user.name, courses: row.courses },
          filters.q,
        ),
      )
    : rows;

  const ranked = paginateRanked(rankTutors(matching), filters.page);

  return {
    results: ranked.items.map(toPublicTutor),
    total: ranked.total,
    page: ranked.page,
    pageCount: ranked.pageCount,
    pageSize: ranked.pageSize,
  };
}

export async function getPublicTutorBySlug(
  slug: string,
  client: DbClient = prisma,
): Promise<PublicTutorProfile | null> {
  if (await isSampleContentOn()) return sampleTutorBySlug(slug);
  if (!slug) return null;

  const row = await client.tutorProfile.findFirst({
    where: { ...eligibleTutorWhere(), slug },
    select: publicTutorProfileSelect,
  });

  if (!row) return null;

  return {
    ...toPublicTutor(row),
    videoUrl: getMediaUrl(row.demoVideoKey),
    reviews: row.reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
      courseName: review.booking.courseName,
      reviewerName: reviewerDisplayName(review.student.name),
    })),
  };
}

/**
 * Approved profile URLs for the sitemap. Only slugs and timestamps leave this
 * function; no names, emails, or media keys.
 */
export async function listApprovedTutorSlugs(
  client: DbClient = prisma,
): Promise<Array<{ slug: string; updatedAt: Date }>> {
  return client.tutorProfile.findMany({
    where: eligibleTutorWhere(),
    select: { slug: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
  });
}

export type DiscoverableTutors = {
  tutors: PublicTutorSearchResult[];
  /** True when the list is D052 sample content, which must never be indexed. */
  sample: boolean;
};

/**
 * Every tutor eligible for public discovery, ranked like search. The subject
 * and university landing pages (D073) group these in memory; at launch scale
 * that is one query instead of one per page.
 */
export async function listDiscoverableTutors(
  client: DbClient = prisma,
): Promise<DiscoverableTutors> {
  if (await isSampleContentOn()) {
    return { tutors: sampleDiscoverableTutors(), sample: true };
  }
  const rows = await client.tutorProfile.findMany({
    where: eligibleTutorWhere(),
    select: publicTutorSelect,
    orderBy: [{ createdAt: "desc" }],
    take: SEARCH_FETCH_LIMIT,
  });
  return { tutors: rankTutors(rows).map(toPublicTutor), sample: false };
}
