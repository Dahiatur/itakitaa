import { describe, expect, it } from "vitest";
import { SEARCH_PAGE_SIZE } from "@/config/quality";
import {
  buildSearchHref,
  compareRankedTutors,
  computeQualityScore,
  matchesTutorQuery,
  paginateRanked,
  parseSearchFilters,
  rankTutors,
  type RankableTutor,
  type SearchFilters,
} from "@/lib/search";

function rankable(overrides: Partial<RankableTutor> = {}): RankableTutor {
  return {
    ratingAvg: 0,
    ratingCount: 0,
    sessionsCompleted: 0,
    sessionsCancelled: 0,
    demoVideoKey: "tutor-media/user/video/demo.mp4",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function filters(overrides: Partial<SearchFilters> = {}): SearchFilters {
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

describe("quality score", () => {
  it("adds the documented weights", () => {
    const score = computeQualityScore(
      rankable({
        ratingAvg: 4.5,
        ratingCount: 10,
        sessionsCompleted: 20,
        sessionsCancelled: 5,
      }),
    );

    expect(score.ratingScore).toBe(27); // 4.5 × 6
    expect(score.sessionScore).toBe(10); // 20 × 0.5
    expect(score.completionRate).toBeCloseTo(0.8);
    expect(score.completionScore).toBe(16); // 0.8 × 20
    expect(score.demoScore).toBe(10);
    expect(score.newcomerBoost).toBe(0);
    expect(score.score).toBe(63);
  });

  it("caps completed sessions at 50", () => {
    const score = computeQualityScore(
      rankable({
        ratingAvg: 5,
        ratingCount: 3,
        sessionsCompleted: 80,
        sessionsCancelled: 20,
      }),
    );

    expect(score.sessionScore).toBe(25);
    expect(score.completionScore).toBe(16);
    expect(score.score).toBe(30 + 25 + 16 + 10);
  });

  it("gives the newcomer boost only before the first review", () => {
    const newcomer = computeQualityScore(
      rankable({ ratingAvg: 0, ratingCount: 0 }),
    );
    const reviewed = computeQualityScore(
      rankable({ ratingAvg: 0, ratingCount: 1 }),
    );

    expect(newcomer.newcomerBoost).toBe(5);
    expect(newcomer.score).toBe(15); // demo 10 + newcomer 5
    expect(reviewed.newcomerBoost).toBe(0);
    expect(reviewed.score).toBe(10);
  });

  it("uses zero completion when there are no finished sessions", () => {
    const score = computeQualityScore(
      rankable({ ratingCount: 2, ratingAvg: 4 }),
    );

    expect(score.completionRate).toBe(0);
    expect(score.completionScore).toBe(0);
  });

  it("does not reward a cancelled-only history", () => {
    const score = computeQualityScore(
      rankable({
        ratingCount: 2,
        ratingAvg: 4,
        sessionsCompleted: 0,
        sessionsCancelled: 6,
      }),
    );

    expect(score.sessionScore).toBe(0);
    expect(score.completionRate).toBe(0);
  });

  it("clamps defensive rating and session values", () => {
    const score = computeQualityScore(
      rankable({
        ratingAvg: 9,
        ratingCount: -2,
        sessionsCompleted: -10,
        sessionsCancelled: -4,
      }),
    );

    expect(score.ratingScore).toBe(30);
    expect(score.sessionScore).toBe(0);
    expect(score.completionRate).toBe(0);
    expect(score.newcomerBoost).toBe(5);
  });
});

describe("ranking tie-breaks", () => {
  function scored(tutor: RankableTutor) {
    return { ...tutor, quality: computeQualityScore(tutor) };
  }

  it("sorts by score descending", () => {
    const strong = scored(
      rankable({ ratingAvg: 5, ratingCount: 4, sessionsCompleted: 20 }),
    );
    const weak = scored(
      rankable({ ratingAvg: 3, ratingCount: 4, sessionsCompleted: 2 }),
    );

    expect(compareRankedTutors(strong, weak)).toBeLessThan(0);
    expect(compareRankedTutors(weak, strong)).toBeGreaterThan(0);
  });

  it("breaks equal scores by review count, then newest profile", () => {
    const moreReviews = rankable({
      ratingAvg: 4,
      ratingCount: 8,
      sessionsCompleted: 10,
      sessionsCancelled: 1,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    const fewerReviewsOlder = rankable({
      ratingAvg: 4,
      ratingCount: 6,
      sessionsCompleted: 10,
      sessionsCancelled: 1,
      createdAt: new Date("2026-02-01T00:00:00.000Z"),
    });
    const fewerReviewsNewer = rankable({
      ratingAvg: 4,
      ratingCount: 6,
      sessionsCompleted: 10,
      sessionsCancelled: 1,
      createdAt: new Date("2026-03-01T00:00:00.000Z"),
    });

    expect(computeQualityScore(moreReviews).score).toBe(
      computeQualityScore(fewerReviewsOlder).score,
    );

    const ranked = rankTutors([
      fewerReviewsOlder,
      moreReviews,
      fewerReviewsNewer,
    ]);

    expect(ranked.map((row) => row.ratingCount)).toEqual([8, 6, 6]);
    expect(ranked[1].createdAt.toISOString()).toBe(
      "2026-03-01T00:00:00.000Z",
    );
    expect(ranked[2].createdAt.toISOString()).toBe(
      "2026-02-01T00:00:00.000Z",
    );
  });
});

describe("query matching", () => {
  const tutor = {
    name: "Ayesha Rahman",
    courses: [
      { courseName: "Electrical Circuits I", universityCode: "EEE 101" },
      { courseName: "Signals and Systems", universityCode: null },
    ],
  };

  it("matches the tutor name case-insensitively", () => {
    expect(matchesTutorQuery(tutor, "ayesha")).toBe(true);
    expect(matchesTutorQuery(tutor, "RAHMAN")).toBe(true);
  });

  it("matches a course name", () => {
    expect(matchesTutorQuery(tutor, "electrical")).toBe(true);
    expect(matchesTutorQuery(tutor, "signals and")).toBe(true);
  });

  it("matches a university course code", () => {
    expect(matchesTutorQuery(tutor, "eee 101")).toBe(true);
    expect(matchesTutorQuery(tutor, "101")).toBe(true);
  });

  it("does not match unrelated fields or an empty course code", () => {
    expect(matchesTutorQuery(tutor, "sust")).toBe(false);
    expect(matchesTutorQuery(tutor, "physics")).toBe(false);
    expect(matchesTutorQuery(tutor, "null")).toBe(false);
  });

  it("treats a blank query as no filter", () => {
    expect(matchesTutorQuery(tutor, "")).toBe(true);
    expect(matchesTutorQuery(tutor, "   ")).toBe(true);
  });
});

describe("filter parsing", () => {
  it("keeps valid values", () => {
    const { filters: parsed, error } = parseSearchFilters({
      q: "  EEE 101 ",
      university:
        "Shahjalal University of Science and Technology",
      gender: "female",
      minPrice: "150",
      maxPrice: "300",
      page: "2",
    });

    expect(error).toBeNull();
    expect(parsed.q).toBe("EEE 101");
    expect(parsed.university).toBe(
      "Shahjalal University of Science and Technology",
    );
    expect(parsed.gender).toBe("FEMALE");
    expect(parsed.minPrice).toBe(150);
    expect(parsed.maxPrice).toBe(300);
    expect(parsed.page).toBe(2);
  });

  it("reads the tutor gender filter, including old female=1 links", () => {
    expect(parseSearchFilters({}).filters.gender).toBe("");
    expect(parseSearchFilters({ gender: "male" }).filters.gender).toBe("MALE");
    expect(parseSearchFilters({ gender: "Female" }).filters.gender).toBe("FEMALE");
    expect(parseSearchFilters({ gender: "other" }).filters.gender).toBe("");
    expect(parseSearchFilters({ female: "on" }).filters.gender).toBe("FEMALE");
  });

  it("rejects prices outside the tutor range", () => {
    expect(parseSearchFilters({ minPrice: "149" }).error).toContain(
      "৳150",
    );
    expect(parseSearchFilters({ maxPrice: "351" }).error).toContain(
      "৳350",
    );
  });

  it("rejects decimals, words, and a reversed range", () => {
    expect(parseSearchFilters({ minPrice: "150.5" }).error).toContain(
      "whole number",
    );
    expect(parseSearchFilters({ maxPrice: "cheap" }).error).toContain(
      "whole number",
    );
    expect(
      parseSearchFilters({ minPrice: "300", maxPrice: "200" }).error,
    ).toContain("can't be higher");
  });

  it("falls back to page one for a bad page number", () => {
    const result = parseSearchFilters({ page: "nope" });
    expect(result.filters.page).toBe(1);
    expect(result.error).toContain("page number");
  });
});

describe("pagination", () => {
  const rows = Array.from({ length: 25 }, (_, index) => index + 1);

  it("uses 20 per page and reports the total", () => {
    const first = paginateRanked(rows, 1);
    expect(first.pageSize).toBe(SEARCH_PAGE_SIZE);
    expect(first.items).toHaveLength(20);
    expect(first.total).toBe(25);
    expect(first.pageCount).toBe(2);

    const second = paginateRanked(rows, 2);
    expect(second.items).toEqual([21, 22, 23, 24, 25]);
  });

  it("clamps a page past the end to the last page", () => {
    const result = paginateRanked(rows, 99);
    expect(result.page).toBe(2);
    expect(result.items).toEqual([21, 22, 23, 24, 25]);
  });

  it("handles an empty result set", () => {
    const result = paginateRanked([], 3);
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.page).toBe(1);
    expect(result.pageCount).toBe(1);
  });
});

describe("search URLs", () => {
  it("preserves every active filter in pagination links", () => {
    const href = buildSearchHref(
      filters({
        q: "EEE 101",
        university: "University of Dhaka",
        gender: "MALE",
        minPrice: 150,
        maxPrice: 250,
        page: 2,
      }),
      { page: 3 },
    );

    const url = new URL(href, "https://example.test");
    expect(url.pathname).toBe("/search");
    expect(url.searchParams.get("q")).toBe("EEE 101");
    expect(url.searchParams.get("university")).toBe("University of Dhaka");
    expect(url.searchParams.get("gender")).toBe("male");
    expect(url.searchParams.get("minPrice")).toBe("150");
    expect(url.searchParams.get("maxPrice")).toBe("250");
    expect(url.searchParams.get("page")).toBe("3");
  });

  it("drops the page parameter on the first page and when cleared", () => {
    expect(buildSearchHref(filters({ q: "physics" }), { page: 1 })).toBe(
      "/search?q=physics",
    );
    expect(buildSearchHref(filters(), { page: 1 })).toBe("/search");
  });
});
