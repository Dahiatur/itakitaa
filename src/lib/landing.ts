export type LandingStats = {
  /** Approved, complete, currently active tutors. */
  tutorCount: number;
  /** Visible reviews on itakitaa. */
  reviewCount: number;
  /** Average of all visible ratings, or null when nobody has reviewed yet. */
  averageRating: number | null;
  /** Sum of completed-session counters on eligible tutor profiles. */
  completedSessions: number;
};

export type LandingStatItem = { value: string; label: string };

/**
 * Only real numbers reach the landing page. A zero value is dropped rather than
 * printed as a hollow "0 tutors" badge, and no fallback number is ever invented
 * (D026). The page shows an honest onboarding line instead.
 */
export function landingStatItems(stats: LandingStats): LandingStatItem[] {
  const items: LandingStatItem[] = [];

  if (stats.tutorCount > 0) {
    items.push({
      value: String(stats.tutorCount),
      label: stats.tutorCount === 1 ? "verified tutor" : "verified tutors",
    });
  }

  if (stats.completedSessions > 0) {
    items.push({
      value: String(stats.completedSessions),
      label:
        stats.completedSessions === 1
          ? "session completed"
          : "sessions completed",
    });
  }

  if (stats.reviewCount > 0) {
    items.push({
      value: String(stats.reviewCount),
      label: stats.reviewCount === 1 ? "student review" : "student reviews",
    });

    const rating = formatAverageRating(stats.averageRating);
    if (rating) {
      items.push({ value: rating, label: "average rating" });
    }
  }

  return items;
}

/** One decimal place, or null when the value is not a usable rating. */
export function formatAverageRating(value: number | null): string | null {
  if (value === null || !Number.isFinite(value)) return null;
  const rounded = Math.round(value * 10) / 10;
  if (rounded <= 0 || rounded > 5) return null;
  return rounded.toFixed(1);
}

/** True when there is at least one approved tutor to feature. */
export function hasFeaturedTutors(stats: LandingStats | null): boolean {
  return Boolean(stats && stats.tutorCount > 0);
}
