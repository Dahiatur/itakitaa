/**
 * Pure rules for the subject and university landing pages (D066): which
 * courses belong to a subject, the facts each page shows, whether a page may
 * be indexed, and its structured data. No database access, so it is unit-tested.
 */
import {
  LANDING_TUTOR_LIMIT,
  MIN_TUTORS_TO_INDEX,
  SEO_SUBJECTS,
  type SeoSubject,
} from "@/config/seo-subjects";
import { findUniversityByName, type University } from "@/config/universities";
import { shouldShowRating } from "@/lib/format";
import { rankCourseShowcase, type CourseShowcaseItem } from "@/lib/home";
import type {
  PublicTutorCourse,
  PublicTutorSearchResult,
} from "@/server/services/search-service";

const CODE_PREFIX = /^\s*([A-Za-z]{2,5})[\s-]?\d{3,4}/;

function codePrefixOf(text: string | null | undefined): string | null {
  const match = text?.match(CODE_PREFIX);
  return match ? match[1].toUpperCase() : null;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const keywordPatterns = new Map<string, RegExp>();
function keywordPattern(keyword: string): RegExp {
  let pattern = keywordPatterns.get(keyword);
  if (!pattern) {
    pattern = new RegExp(`\\b${escapeRegExp(keyword)}\\b`, "i");
    keywordPatterns.set(keyword, pattern);
  }
  return pattern;
}

export function courseMatchesSubject(
  course: PublicTutorCourse,
  subject: SeoSubject,
): boolean {
  const prefixes = [codePrefixOf(course.universityCode), codePrefixOf(course.courseName)];
  if (prefixes.some((prefix) => prefix && subject.codePrefixes.includes(prefix))) {
    return true;
  }
  return subject.keywords.some((keyword) => keywordPattern(keyword).test(course.courseName));
}

export function tutorTeachesSubject(
  tutor: Pick<PublicTutorSearchResult, "courses">,
  subject: SeoSubject,
): boolean {
  return tutor.courses.some((course) => courseMatchesSubject(course, subject));
}

export function subjectsForTutor(
  tutor: Pick<PublicTutorSearchResult, "courses">,
): SeoSubject[] {
  return SEO_SUBJECTS.filter((subject) => tutorTeachesSubject(tutor, subject));
}

export function tutorStudiesAt(
  tutor: Pick<PublicTutorSearchResult, "university">,
  university: University,
): boolean {
  return findUniversityByName(tutor.university)?.slug === university.slug;
}

export type LandingStats = {
  tutorCount: number;
  minRate: number | null;
  maxRate: number | null;
  medianRate: number | null;
  /** Weighted by review count; null below the site-wide minimum of reviews. */
  ratingAvg: number | null;
  reviewCount: number;
  sessionsCompleted: number;
  universityCount: number;
};

/** Integer taka: the lower middle value when the count is even. */
function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

export function landingStats(tutors: readonly PublicTutorSearchResult[]): LandingStats {
  const rates = tutors.map((tutor) => tutor.hourlyRate);
  const reviewCount = tutors.reduce((sum, tutor) => sum + tutor.ratingCount, 0);
  const ratingTotal = tutors.reduce((sum, tutor) => sum + tutor.ratingAvg * tutor.ratingCount, 0);
  const universities = new Set(
    tutors.map((tutor) => tutor.university?.trim().toLowerCase()).filter(Boolean),
  );
  return {
    tutorCount: tutors.length,
    minRate: rates.length ? Math.min(...rates) : null,
    maxRate: rates.length ? Math.max(...rates) : null,
    medianRate: median(rates),
    ratingAvg: shouldShowRating(reviewCount) ? Math.round((ratingTotal / reviewCount) * 10) / 10 : null,
    reviewCount,
    sessionsCompleted: tutors.reduce((sum, tutor) => sum + tutor.sessionsCompleted, 0),
    universityCount: universities.size,
  };
}

/**
 * Sample tutors (D052) are never indexed, and a page with fewer than
 * `MIN_TUTORS_TO_INDEX` real tutors stays out of search results: Google treats
 * near-empty location and category pages as thin or doorway content.
 */
export function isLandingIndexable(input: { sample: boolean; tutorCount: number }): boolean {
  return !input.sample && input.tutorCount >= MIN_TUTORS_TO_INDEX;
}

/** The courses on a page, merged across spelling variants, most tutors first. */
export function coursesOnPage(
  tutors: readonly PublicTutorSearchResult[],
  subject: SeoSubject | null,
  limit = 16,
): CourseShowcaseItem[] {
  const counts = new Map<string, { courseName: string; tutorCount: number }>();
  for (const tutor of tutors) {
    const seen = new Set<string>();
    for (const course of tutor.courses) {
      if (subject && !courseMatchesSubject(course, subject)) continue;
      const key = course.courseName.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const row = counts.get(key) ?? { courseName: course.courseName, tutorCount: 0 };
      row.tutorCount += 1;
      counts.set(key, row);
    }
  }
  return rankCourseShowcase([...counts.values()], limit);
}

export type LandingFaq = { question: string; answer: string };

/**
 * Questions people ask before booking, answered from the page's own numbers.
 * They are shown on the page; we don't add FAQPage markup because Google only
 * shows FAQ results for government and health sites since 2023.
 */
export function landingFaqs(input: {
  topic: string;
  stats: LandingStats;
  universityName?: string | null;
}): LandingFaq[] {
  const { topic, stats } = input;
  const faqs: LandingFaq[] = [];
  if (stats.tutorCount > 0 && stats.minRate !== null && stats.maxRate !== null) {
    const range =
      stats.minRate === stats.maxRate
        ? `৳${stats.minRate} an hour`
        : `between ৳${stats.minRate} and ৳${stats.maxRate} an hour, and the middle rate is ৳${stats.medianRate}`;
    faqs.push({
      question: `How much does ${topic} tutoring cost?`,
      answer: `Each tutor sets their own rate. Right now ${topic} tutors here charge ${range}. You pay for one session at a time with bKash, and the price is shown before you book.`,
    });
  }
  faqs.push(
    {
      question: "How do the sessions work?",
      answer:
        "Sessions are one-on-one over Google Meet, so you can learn from anywhere in Bangladesh. Pick an open time on a tutor's profile, pay with bKash, and the Meet link appears on your booking once our team confirms the payment.",
    },
    {
      question: input.universityName
        ? `Are these tutors really ${input.universityName} students?`
        : "Who are the tutors?",
      answer:
        "Every tutor signs up with their university email address, and our team reviews each profile, photo and intro video before it goes live. Ratings come only from students who completed a booked session.",
    },
    {
      question: "What if the session doesn't happen?",
      answer:
        "If your tutor doesn't show up, you choose a full refund or a new time. If you cancel, the refund depends on how much notice you give; the booking page shows the exact amount before you confirm.",
    },
  );
  return faqs;
}

export type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(baseUrl: string, crumbs: readonly Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: `${baseUrl}${crumb.path}`,
    })),
  };
}

/**
 * A summary list of tutor profile URLs, as Google's carousel guide describes.
 * Ratings are left out on purpose: review markup on a page about our own
 * listings would be self-serving.
 */
export function tutorListJsonLd(
  baseUrl: string,
  name: string,
  tutors: readonly Pick<PublicTutorSearchResult, "slug">[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: tutors.length,
    itemListElement: tutors.slice(0, LANDING_TUTOR_LIMIT).map((tutor, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${baseUrl}/tutors/${tutor.slug}`,
    })),
  };
}

/** Keep the description inside what search results show. */
export function metaDescription(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

export function rateSummary(stats: LandingStats): string {
  if (stats.minRate === null || stats.maxRate === null) return "";
  return stats.minRate === stats.maxRate
    ? `৳${stats.minRate}/hour`
    : `৳${stats.minRate}–৳${stats.maxRate}/hour`;
}
