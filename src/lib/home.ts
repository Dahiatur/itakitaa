/**
 * Pure helpers for the home page (D050 Phase 2). No database access here, so
 * the rules are unit-tested and reused by the service layer.
 */
import type { TutorSummary } from "@/components/kit/TutorSummaryCard";
import { COMMISSION_PERCENT } from "@/config/payments";
import { tutorPayoutFor } from "@/lib/money";
import type { PublicTutorSearchResult } from "@/server/services/search-service";

export type CourseCountRow = { courseName: string; tutorCount: number };

/**
 * Course chips for the hero: the courses most eligible tutors teach. Case and
 * spacing variants ("eee 101", "EEE  101") count as one course; the label shown
 * is the most common spelling, with spaces tidied.
 */
export function rankPopularCourses(
  rows: readonly CourseCountRow[],
  limit: number,
): string[] {
  return rankCourseShowcase(rows, limit).map((course) => course.label);
}

export type CourseShowcaseItem = { label: string; tutorCount: number };

/** Same ranking as rankPopularCourses, keeping the merged tutor count for showcase cards. */
export function rankCourseShowcase(
  rows: readonly CourseCountRow[],
  limit: number,
): CourseShowcaseItem[] {
  const groups = new Map<
    string,
    { label: string; best: number; total: number }
  >();
  for (const row of rows) {
    const label = row.courseName.trim().replace(/\s+/g, " ");
    if (!label) continue;
    const key = label.toLowerCase();
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { label, best: row.tutorCount, total: row.tutorCount });
    } else {
      group.total += row.tutorCount;
      if (row.tutorCount > group.best) {
        group.best = row.tutorCount;
        group.label = label;
      }
    }
  }
  return [...groups.values()]
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
    .slice(0, Math.max(0, limit))
    .map((g) => ({ label: g.label, tutorCount: g.total }));
}

export const WEEKS_PER_MONTH_ESTIMATE = 4;
export const MAX_WEEKLY_HOURS_ESTIMATE = 20;

/** What a tutor keeps after the 15% commission, for the "become a tutor" calculator. */
export function estimateTutorEarnings(
  hourlyRate: number,
  hoursPerWeek: number,
  commissionPercent: number = COMMISSION_PERCENT,
) {
  const hours = Math.min(
    MAX_WEEKLY_HOURS_ESTIMATE,
    Math.max(0, Math.floor(hoursPerWeek)),
  );
  const perSession = tutorPayoutFor(hourlyRate, commissionPercent);
  const perWeek = perSession * hours;
  return { perSession, perWeek, perMonth: perWeek * WEEKS_PER_MONTH_ESTIMATE };
}

/**
 * Public search row → compact card. The stamp only claims what approval really
 * checks (a university email); course grades are not verified yet.
 */
export function toTutorSummary(tutor: PublicTutorSearchResult): TutorSummary {
  const where = [tutor.department, tutor.university].filter(Boolean).join(", ");
  const studyLine = [where, tutor.year ? `Year ${tutor.year}` : ""]
    .filter(Boolean)
    .join(" · ");
  return {
    href: `/tutors/${tutor.slug}`,
    name: tutor.name,
    studyLine: studyLine || null,
    photoUrl: tutor.photoUrl,
    hourlyRate: tutor.hourlyRate,
    proof: "Verified tutor",
    ratingAvg: tutor.ratingAvg,
    ratingCount: tutor.ratingCount,
    courses: tutor.courses.map((c) => c.universityCode ?? c.courseName),
  };
}
