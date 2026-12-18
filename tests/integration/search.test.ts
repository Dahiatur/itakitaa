import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, type TutorStatus } from "@prisma/client";
import type { SearchFilters } from "@/lib/search";
import {
  eligibleTutorWhere,
  getPublicTutorBySlug,
  listApprovedTutorSlugs,
  searchTutors,
} from "@/server/services/search-service";
import {
  getFeaturedTutors,
  getLandingStats,
} from "@/server/services/landing-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

type SeedOptions = {
  key: string;
  name: string;
  gender?: "FEMALE" | "MALE" | "OTHER";
  university?: string;
  department?: string;
  year?: number;
  rate?: number;
  status?: TutorStatus;
  isBanned?: boolean;
  suspendedUntil?: Date | null;
  photo?: boolean;
  demo?: boolean;
  meet?: boolean;
  bio?: string;
  courses?: Array<{ courseName: string; universityCode?: string }>;
  ratingAvg?: number;
  ratingCount?: number;
  sessionsCompleted?: number;
  sessionsCancelled?: number;
  createdAt?: Date;
};

type SeededTutor = {
  userId: string;
  profileId: string;
  slug: string;
  email: string;
};

function baseFilters(overrides: Partial<SearchFilters> = {}): SearchFilters {
  return {
    q: "",
    university: "",
    gender: "",
    minPrice: null,
    maxPrice: null,
    page: 1,
    ...overrides,
  };
}

describeWithDatabase("public search and tutor profiles", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });

  const seeded: SeededTutor[] = [];

  async function seedTutor(options: SeedOptions): Promise<SeededTutor> {
    const email = `m3-${options.key}-${suffix}@example.test`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "not-used-in-this-test",
        name: `${options.name} ${suffix}`,
        role: "TUTOR",
        gender: options.gender ?? "FEMALE",
        university:
          options.university ??
          "Shahjalal University of Science and Technology",
        department: options.department ?? "EEE",
        year: options.year ?? 3,
        avatarKey: options.photo === false
          ? null
          : `tutor-media/placeholder-${options.key}/photo/me.png`,
        emailVerifiedAt: new Date(),
        isBanned: options.isBanned ?? false,
        suspendedUntil: options.suspendedUntil ?? null,
      },
    });

    const profile = await prisma.tutorProfile.create({
      data: {
        userId: user.id,
        slug: `m3-${options.key}-${suffix}`,
        bio:
          options.bio ??
          `A calm ${options.department ?? "EEE"} tutor who breaks hard chapters into small steps and practises exam-style questions with students.`,
        hourlyRate: options.rate ?? 200,
        demoVideoKey:
          options.demo === false
            ? null
            : `tutor-media/placeholder-${options.key}/video/demo.mp4`,
        meetLink:
          options.meet === false
            ? null
            : `https://meet.google.com/m3-${options.key}-${suffix}`,
        status: options.status ?? "APPROVED",
        ratingAvg: options.ratingAvg ?? 0,
        ratingCount: options.ratingCount ?? 0,
        sessionsCompleted: options.sessionsCompleted ?? 0,
        sessionsCancelled: options.sessionsCancelled ?? 0,
        approvedAt:
          (options.status ?? "APPROVED") === "APPROVED" ? new Date() : null,
        createdAt: options.createdAt ?? new Date(),
        courses: {
          create: (options.courses ?? [
            { courseName: "Electrical Circuits I", universityCode: "EEE 101" },
          ]).map((course) => ({
            courseName: course.courseName,
            universityCode: course.universityCode ?? null,
          })),
        },
      },
    });

    const row = {
      userId: user.id,
      profileId: profile.id,
      slug: profile.slug,
      email,
    };
    seeded.push(row);
    return row;
  }

  let alpha: SeededTutor;
  let beta: SeededTutor;
  let gamma: SeededTutor;
  let delta: SeededTutor;
  let pending: SeededTutor;
  let rejected: SeededTutor;
  let banned: SeededTutor;
  let suspended: SeededTutor;
  let incomplete: SeededTutor;

  beforeAll(async () => {
    alpha = await seedTutor({
      key: "alpha",
      name: "M3 Alpha",
      gender: "FEMALE",
      university: "Shahjalal University of Science and Technology",
      rate: 200,
      ratingAvg: 4.8,
      ratingCount: 10,
      sessionsCompleted: 20,
      sessionsCancelled: 1,
      courses: [
        { courseName: "Electrical Circuits I", universityCode: "EEE 101" },
        { courseName: "Signals and Systems", universityCode: "EEE 203" },
      ],
    });

    beta = await seedTutor({
      key: "beta",
      name: "M3 Beta",
      gender: "MALE",
      university: "Bangladesh University of Engineering and Technology",
      department: "EEE",
      rate: 300,
      ratingAvg: 4.2,
      ratingCount: 4,
      sessionsCompleted: 5,
      sessionsCancelled: 1,
      courses: [
        { courseName: "Power System Analysis", universityCode: "EEE 401" },
        {
          courseName: `M3 Signals Lab ${suffix}`,
          universityCode: `M3${suffix}`,
        },
      ],
    });

    gamma = await seedTutor({
      key: "gamma",
      name: "M3 Gamma",
      gender: "FEMALE",
      university: "University of Dhaka",
      department: "Mathematics",
      rate: 150,
      ratingAvg: 0,
      ratingCount: 0,
      sessionsCompleted: 0,
      sessionsCancelled: 0,
      courses: [{ courseName: "Calculus", universityCode: "MATH 101" }],
    });

    delta = await seedTutor({
      key: "delta",
      name: "M3 Delta",
      gender: "MALE",
      university: "Shahjalal University of Science and Technology",
      department: "CSE",
      rate: 250,
      ratingAvg: 4.9,
      ratingCount: 20,
      sessionsCompleted: 40,
      sessionsCancelled: 0,
      courses: [{ courseName: "Data Structures", universityCode: "CSE 203" }],
    });

    pending = await seedTutor({
      key: "pending",
      name: "M3 Pending",
      status: "PENDING_REVIEW",
      ratingAvg: 5,
      ratingCount: 30,
      sessionsCompleted: 80,
    });

    rejected = await seedTutor({
      key: "rejected",
      name: "M3 Rejected",
      status: "REJECTED",
    });

    banned = await seedTutor({
      key: "banned",
      name: "M3 Banned",
      isBanned: true,
      ratingAvg: 5,
      ratingCount: 40,
      sessionsCompleted: 100,
    });

    suspended = await seedTutor({
      key: "suspended",
      name: "M3 Suspended",
      suspendedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
      ratingAvg: 5,
      ratingCount: 40,
      sessionsCompleted: 100,
    });

    incomplete = await seedTutor({
      key: "incomplete",
      name: "M3 Incomplete",
      demo: false,
    });
  }, 120_000);

  afterAll(async () => {
    if (seeded.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: seeded.map((tutor) => tutor.userId) } },
      });
    }
    await prisma.$disconnect();
  }, 60_000);

  it(
    "returns only eligible approved tutors",
    async () => {
      const result = await searchTutors(
        baseFilters({ q: suffix }),
        prisma,
      );
      const ids = result.results.map((tutor) => tutor.id).sort();
      const expected = [alpha, beta, gamma, delta]
        .map((tutor) => tutor.profileId)
        .sort();

      expect(ids).toEqual(expected);
      expect(result.total).toBe(4);
      expect(ids).not.toContain(pending.profileId);
      expect(ids).not.toContain(rejected.profileId);
      expect(ids).not.toContain(banned.profileId);
      expect(ids).not.toContain(suspended.profileId);
      expect(ids).not.toContain(incomplete.profileId);
    },
    90_000,
  );

  it(
    "ranks by quality score, not by price",
    async () => {
      const result = await searchTutors(
        baseFilters({ q: suffix }),
        prisma,
      );

      // Delta has the strongest record, then Alpha. Gamma is a newcomer with
      // only the demo + newcomer boost, so she ranks last even at ৳150.
      expect(result.results.map((tutor) => tutor.id)).toEqual([
        delta.profileId,
        alpha.profileId,
        beta.profileId,
        gamma.profileId,
      ]);
    },
    90_000,
  );

  it(
    "filters by exact university, university group, gender, and price range",
    async () => {
      const byUniversity = await searchTutors(
        baseFilters({
          q: suffix,
          university: "Shahjalal University of Science and Technology",
        }),
        prisma,
      );
      expect(new Set(byUniversity.results.map((tutor) => tutor.id))).toEqual(
        new Set([alpha.profileId, delta.profileId]),
      );

      const publicUni = await searchTutors(
        baseFilters({ q: suffix, university: "public" }),
        prisma,
      );
      expect(new Set(publicUni.results.map((tutor) => tutor.id))).toEqual(
        new Set([alpha.profileId, beta.profileId, gamma.profileId, delta.profileId]),
      );
      const privateUni = await searchTutors(
        baseFilters({ q: suffix, university: "private" }),
        prisma,
      );
      expect(privateUni.results).toEqual([]);

      const femaleOnly = await searchTutors(
        baseFilters({ q: suffix, gender: "FEMALE" }),
        prisma,
      );
      expect(new Set(femaleOnly.results.map((tutor) => tutor.id))).toEqual(
        new Set([alpha.profileId, gamma.profileId]),
      );
      const maleOnly = await searchTutors(
        baseFilters({ q: suffix, gender: "MALE" }),
        prisma,
      );
      expect(new Set(maleOnly.results.map((tutor) => tutor.id))).toEqual(
        new Set([beta.profileId, delta.profileId]),
      );

      const cheap = await searchTutors(
        baseFilters({ q: suffix, minPrice: 150, maxPrice: 200 }),
        prisma,
      );
      expect(new Set(cheap.results.map((tutor) => tutor.id))).toEqual(
        new Set([alpha.profileId, gamma.profileId]),
      );

      const expensive = await searchTutors(
        baseFilters({ q: suffix, minPrice: 251 }),
        prisma,
      );
      expect(expensive.results.map((tutor) => tutor.id)).toEqual([
        beta.profileId,
      ]);
    },
    90_000,
  );

  it(
    "matches tutor names, course names, and university codes case-insensitively",
    async () => {
      const byName = await searchTutors(
        baseFilters({ q: suffix.toUpperCase() }),
        prisma,
      );
      expect(byName.total).toBe(4);

      const byCourse = await searchTutors(
        baseFilters({ q: `signals lab ${suffix}` }),
        prisma,
      );
      expect(byCourse.results.map((tutor) => tutor.id)).toEqual([
        beta.profileId,
      ]);

      const byCode = await searchTutors(
        baseFilters({ q: `m3${suffix}` }),
        prisma,
      );
      expect(byCode.results.map((tutor) => tutor.id)).toEqual([
        beta.profileId,
      ]);
    },
    90_000,
  );

  it(
    "never exposes email or Meet links in search results",
    async () => {
      const result = await searchTutors(
        baseFilters({ q: suffix }),
        prisma,
      );

      expect(result.results).toHaveLength(4);
      for (const tutor of result.results) {
        expect(tutor).not.toHaveProperty("meetLink");
        expect(tutor).not.toHaveProperty("email");
        expect(Object.keys(tutor).sort()).toEqual(
          [
            "bio",
            "courses",
            "department",
            "hourlyRate",
            "id",
            "isNew",
            "name",
            "photoUrl",
            "ratingAvg",
            "ratingCount",
            "sessionsCompleted",
            "slug",
            "university",
            "year",
          ].sort(),
        );
      }

      const serialized = JSON.stringify(result.results);
      expect(serialized).not.toContain("meet.google.com");
      expect(serialized).not.toContain("@example.test");
    },
    90_000,
  );

  it(
    "serves approved profiles and hides every other status or ban",
    async () => {
      const profile = await getPublicTutorBySlug(alpha.slug, prisma);
      expect(profile).not.toBeNull();
      expect(profile).not.toHaveProperty("meetLink");
      expect(profile).not.toHaveProperty("email");
      expect(profile?.videoUrl).toBeTruthy();
      expect(JSON.stringify(profile)).not.toContain("meet.google.com");
      expect(JSON.stringify(profile)).not.toContain("@example.test");

      for (const hidden of [
        pending,
        rejected,
        banned,
        suspended,
        incomplete,
      ]) {
        await expect(
          getPublicTutorBySlug(hidden.slug, prisma),
        ).resolves.toBeNull();
      }

      await expect(
        getPublicTutorBySlug(`missing-${suffix}`, prisma),
      ).resolves.toBeNull();
    },
    90_000,
  );

  it(
    "lists only eligible slugs for the sitemap",
    async () => {
      const rows = await listApprovedTutorSlugs(prisma);
      const slugs = rows.map((row) => row.slug);

      expect(slugs).toContain(alpha.slug);
      expect(slugs).toContain(beta.slug);
      expect(slugs).toContain(gamma.slug);
      expect(slugs).toContain(delta.slug);
      expect(slugs).not.toContain(pending.slug);
      expect(slugs).not.toContain(rejected.slug);
      expect(slugs).not.toContain(banned.slug);
      expect(slugs).not.toContain(suspended.slug);
      expect(slugs).not.toContain(incomplete.slug);

      expect(Object.keys(rows[0]).sort()).toEqual(["slug", "updatedAt"]);
    },
    90_000,
  );

  it(
    "builds landing numbers and featured tutors from eligible rows only",
    async () => {
      const stats = await getLandingStats(prisma);
      const directCount = await prisma.tutorProfile.count({
        where: eligibleTutorWhere(),
      });

      // The landing page must agree with the same eligibility rule as search.
      expect(stats.tutorCount).toBe(directCount);
      expect(stats.tutorCount).toBeGreaterThanOrEqual(4);
      expect(stats.completedSessions).toBeGreaterThanOrEqual(65);

      if (stats.reviewCount === 0) {
        expect(stats.averageRating).toBeNull();
      } else {
        expect(stats.averageRating).not.toBeNull();
        expect(stats.averageRating ?? 0).toBeGreaterThanOrEqual(1);
        expect(stats.averageRating ?? 6).toBeLessThanOrEqual(5);
      }

      const featured = await getFeaturedTutors(3, prisma);
      expect(featured.length).toBeGreaterThan(0);
      expect(featured.length).toBeLessThanOrEqual(3);

      const eligibleIds = new Set(
        (
          await prisma.tutorProfile.findMany({
            where: eligibleTutorWhere(),
            select: { id: true },
          })
        ).map((row) => row.id),
      );

      for (const tutor of featured) {
        expect(eligibleIds.has(tutor.id)).toBe(true);
        expect(tutor).not.toHaveProperty("meetLink");
        expect(tutor).not.toHaveProperty("email");
      }

      expect(featured.map((tutor) => tutor.id)).not.toContain(
        pending.profileId,
      );

      const serialized = JSON.stringify(featured);
      expect(serialized).not.toContain("meet.google.com");
      expect(serialized).not.toContain("@example.test");
    },
    90_000,
  );
});
