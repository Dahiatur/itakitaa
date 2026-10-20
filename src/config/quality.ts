/**
 * Search ranking weights. Kept in one place so the formula is easy to reason
 * about and tune after launch. See `src/lib/search.ts` for the calculation.
 *
 * The score is a sum of small, bounded parts:
 *   rating     0–30
 *   sessions   0–25
 *   completion 0–20
 *   demo      0 or 10
 *   newcomer   0 or 5 (temporary, only until a tutor's first review)
 */
export const QUALITY_WEIGHTS = {
  /** ratingAvg (0–5) × 6 → 0–30 */
  ratingMultiplier: 6,
  /** Only the first 50 completed sessions count. */
  sessionCap: 50,
  /** Each completed session is worth 0.5 → 0–25 */
  sessionMultiplier: 0.5,
  /** completion rate × 20 → 0–20 */
  completionMultiplier: 20,
  /** A demo video is a real signal of effort. */
  demoBonus: 10,
  /** Gives brand-new tutors a fair chance to appear near the top. */
  newcomerBonus: 5,
} as const;

/** Search pages show 20 tutors at a time. */
export const SEARCH_PAGE_SIZE = 20;

/**
 * At launch we fetch at most 200 eligible tutors, score them in TypeScript,
 * and paginate in memory (decision D018). This is plenty for one university
 * and subject area. Revisit this cap before expanding to many universities or
 * once there are consistently more than 200 eligible tutors — scoring will
 * need to move into SQL at that point.
 */
export const SEARCH_FETCH_LIMIT = 200;
