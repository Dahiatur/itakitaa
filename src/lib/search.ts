import {
  MAX_HOURLY_RATE,
  MIN_HOURLY_RATE,
} from "@/lib/validation/tutor";
import {
  QUALITY_WEIGHTS,
  SEARCH_FETCH_LIMIT,
  SEARCH_PAGE_SIZE,
} from "@/config/quality";

/** "" means any tutor. Only male and female are offered as filters (D076). */
export type TutorGenderFilter = "" | "MALE" | "FEMALE";

export type SearchFilters = {
  q: string;
  /** A university's full name, a group value ("public", "private"), or "". */
  university: string;
  gender: TutorGenderFilter;
  minPrice: number | null;
  maxPrice: number | null;
  page: number;
};

export type SearchFilterInput = Record<
  string,
  string | string[] | undefined
>;

export type SearchFilterParseResult = {
  filters: SearchFilters;
  /** A warm, user-facing message, or null when every filter is valid. */
  error: string | null;
};

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function parsePrice(value: string, label: string): {
  value: number | null;
  error: string | null;
} {
  const trimmed = value.trim();
  if (!trimmed) return { value: null, error: null };

  if (!/^\d+$/.test(trimmed)) {
    return {
      value: null,
      error: `Please enter the ${label} as a whole number of taka.`,
    };
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed)) {
    return {
      value: null,
      error: `Please enter the ${label} as a whole number of taka.`,
    };
  }

  if (parsed < MIN_HOURLY_RATE || parsed > MAX_HOURLY_RATE) {
    return {
      value: null,
      error: `Price filters need to stay between ৳${MIN_HOURLY_RATE} and ৳${MAX_HOURLY_RATE}.`,
    };
  }

  return { value: parsed, error: null };
}

/**
 * Turns URL search params into validated search filters. Unknown or malformed
 * values never reach Prisma; the page shows the warm error instead.
 */
export function parseSearchFilters(
  raw: SearchFilterInput,
): SearchFilterParseResult {
  const q = firstValue(raw.q).replaceAll("\0", "").trim().slice(0, 120);
  const university = firstValue(raw.university).replaceAll("\0", "").trim().slice(0, 160);
  const genderRaw = firstValue(raw.gender).trim().toLowerCase();
  // `female=1` is the old checkbox; shared links still use it.
  const legacyFemale = ["1", "true", "on", "yes"].includes(
    firstValue(raw.female).trim().toLowerCase(),
  );
  const gender: TutorGenderFilter =
    genderRaw === "male"
      ? "MALE"
      : genderRaw === "female" || legacyFemale
        ? "FEMALE"
        : "";

  const min = parsePrice(firstValue(raw.minPrice), "minimum price");
  const max = parsePrice(firstValue(raw.maxPrice), "maximum price");

  let error = min.error ?? max.error ?? null;

  if (!error && min.value !== null && max.value !== null && min.value > max.value) {
    error = "The minimum price can't be higher than the maximum price.";
  }

  let page = 1;
  const pageRaw = firstValue(raw.page).trim();
  if (pageRaw) {
    if (!/^\d+$/.test(pageRaw)) {
      error = error ?? "That page number doesn't look right. Showing the first page instead.";
    } else {
      const parsedPage = Number.parseInt(pageRaw, 10);
      if (parsedPage >= 1) page = parsedPage;
      else error = error ?? "That page number doesn't look right. Showing the first page instead.";
    }
  }

  return {
    filters: {
      q,
      university,
      gender,
      minPrice: min.value,
      maxPrice: max.value,
      page,
    },
    error,
  };
}

/** Rebuilds a /search link while keeping every active filter in the URL. */
export function buildSearchHref(
  filters: Pick<
    SearchFilters,
    "q" | "university" | "gender" | "minPrice" | "maxPrice" | "page"
  >,
  overrides: { page?: number } = {},
): string {
  const params = new URLSearchParams();

  if (filters.q) params.set("q", filters.q);
  if (filters.university) params.set("university", filters.university);
  if (filters.gender) params.set("gender", filters.gender.toLowerCase());
  if (filters.minPrice !== null) params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice !== null) params.set("maxPrice", String(filters.maxPrice));

  const page = overrides.page ?? filters.page;
  if (page > 1) params.set("page", String(page));

  const query = params.toString();
  return query ? `/search?${query}` : "/search";
}

export type RankableTutor = {
  ratingAvg: number;
  ratingCount: number;
  sessionsCompleted: number;
  sessionsCancelled: number;
  demoVideoKey: string | null;
  createdAt: Date;
};

export type QualityBreakdown = {
  ratingScore: number;
  sessionScore: number;
  completionRate: number;
  completionScore: number;
  demoScore: number;
  newcomerBoost: number;
  score: number;
};

function wholeNumber(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.trunc(value));
}

/**
 * The search quality score from PLAN.md §7 and D018. Every part is bounded, so
 * one very strong signal cannot drown out the others.
 */
export function computeQualityScore(tutor: RankableTutor): QualityBreakdown {
  const safeRating = Number.isFinite(tutor.ratingAvg)
    ? Math.min(5, Math.max(0, tutor.ratingAvg))
    : 0;
  const ratingCount = wholeNumber(tutor.ratingCount);
  const completed = wholeNumber(tutor.sessionsCompleted);
  const cancelled = wholeNumber(tutor.sessionsCancelled);

  const ratingScore = safeRating * QUALITY_WEIGHTS.ratingMultiplier;
  const sessionScore =
    Math.min(completed, QUALITY_WEIGHTS.sessionCap) *
    QUALITY_WEIGHTS.sessionMultiplier;

  const finishedSessions = completed + cancelled;
  const completionRate =
    finishedSessions === 0 ? 0 : completed / finishedSessions;
  const completionScore = completionRate * QUALITY_WEIGHTS.completionMultiplier;

  const demoScore = tutor.demoVideoKey ? QUALITY_WEIGHTS.demoBonus : 0;
  const newcomerBoost =
    ratingCount === 0 ? QUALITY_WEIGHTS.newcomerBonus : 0;

  return {
    ratingScore,
    sessionScore,
    completionRate,
    completionScore,
    demoScore,
    newcomerBoost,
    score:
      ratingScore +
      sessionScore +
      completionScore +
      demoScore +
      newcomerBoost,
  };
}

type Scored<T> = T & { quality: QualityBreakdown };

/**
 * Default order: score desc, then reviews desc, then newest profile first.
 * Never cheapest-first — price is a filter, not a ranking signal.
 */
export function compareRankedTutors<T extends RankableTutor>(
  a: Scored<T>,
  b: Scored<T>,
): number {
  if (b.quality.score !== a.quality.score) {
    return b.quality.score - a.quality.score;
  }

  const ratingCountDiff = b.ratingCount - a.ratingCount;
  if (ratingCountDiff !== 0) return ratingCountDiff;

  return b.createdAt.getTime() - a.createdAt.getTime();
}

export function rankTutors<T extends RankableTutor>(rows: T[]): Scored<T>[] {
  return rows
    .map((row) => ({ ...row, quality: computeQualityScore(row) }))
    .sort(compareRankedTutors);
}

export type PaginatedResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
};

/**
 * In-memory pagination after ranking. Pages past the end clamp to the last
 * page so an old shared link still shows useful results.
 */
export function paginateRanked<T>(
  rows: T[],
  page: number,
  pageSize = SEARCH_PAGE_SIZE,
): PaginatedResult<T> {
  const size = Math.max(1, Math.trunc(pageSize));
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const safePage = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
  const start = (safePage - 1) * size;

  return {
    items: rows.slice(start, start + size),
    total,
    page: safePage,
    pageCount,
    pageSize: size,
  };
}

export type SearchMatchInput = {
  name: string;
  courses: Array<{
    courseName: string;
    universityCode?: string | null;
  }>;
};

/**
 * Case-insensitive contains across tutor name, course name, and university
 * code — the same rule as the SQL filter. SQL narrows the rows; this guard is
 * the tested, shared definition of "matches the query".
 */
export function matchesTutorQuery(
  input: SearchMatchInput,
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;

  if (input.name.toLowerCase().includes(needle)) return true;

  return input.courses.some(
    (course) =>
      course.courseName.toLowerCase().includes(needle) ||
      (course.universityCode ?? "").toLowerCase().includes(needle),
  );
}

export { SEARCH_FETCH_LIMIT, SEARCH_PAGE_SIZE };
