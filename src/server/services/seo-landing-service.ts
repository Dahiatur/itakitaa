/**
 * Data for the subject and university landing pages (D066). Reads the same
 * eligible-tutor list as search, so a page can never show a tutor that search
 * would hide, then groups it with the pure rules in `@/lib/seo-landing`.
 */
import { cache } from "react";
import { SEO_SUBJECTS, type SeoSubject } from "@/config/seo-subjects";
import { findUniversityByName, UNIVERSITIES, type University } from "@/config/universities";
import type { CourseShowcaseItem } from "@/lib/home";
import { logger } from "@/lib/logger";
import {
  courseMatchesSubject,
  coursesOnPage,
  isLandingIndexable,
  landingStats,
  tutorStudiesAt,
  tutorTeachesSubject,
  type LandingStats,
} from "@/lib/seo-landing";
import {
  listOpenCohorts,
  type PublicCohort,
} from "@/server/services/cohort-service";
import {
  listDiscoverableTutors,
  type PublicTutorSearchResult,
} from "@/server/services/search-service";

/** One read per request, shared by generateMetadata and the page. */
const discoverable = cache(() => listDiscoverableTutors());
const openCohorts = cache(async (): Promise<PublicCohort[]> => {
  try {
    return await listOpenCohorts({ take: 100 });
  } catch (error) {
    logger.warn("Could not load group classes for a landing page", {
      error: error instanceof Error ? error.message : String(error),
    });
    return [];
  }
});

export type LinkCount<T> = { item: T; tutorCount: number };

export type LandingPageData = {
  tutors: PublicTutorSearchResult[];
  stats: LandingStats;
  courses: CourseShowcaseItem[];
  cohorts: PublicCohort[];
  indexable: boolean;
  sample: boolean;
};

function cohortStudiesAt(cohort: PublicCohort, university: University): boolean {
  return (
    findUniversityByName(cohort.tutor.university)?.slug === university.slug ||
    findUniversityByName(cohort.university)?.slug === university.slug
  );
}

function cohortInSubject(cohort: PublicCohort, subject: SeoSubject): boolean {
  return courseMatchesSubject({ courseName: cohort.courseName, universityCode: null }, subject);
}

function pageData(
  tutors: PublicTutorSearchResult[],
  sample: boolean,
  subject: SeoSubject | null,
  cohorts: PublicCohort[],
): LandingPageData {
  const stats = landingStats(tutors);
  return {
    tutors,
    stats,
    courses: coursesOnPage(tutors, subject),
    cohorts: cohorts.slice(0, 4),
    indexable: isLandingIndexable({ sample, tutorCount: stats.tutorCount }),
    sample,
  };
}

function countBy<T>(
  items: readonly T[],
  tutors: readonly PublicTutorSearchResult[],
  test: (tutor: PublicTutorSearchResult, item: T) => boolean,
): LinkCount<T>[] {
  return items
    .map((item) => ({ item, tutorCount: tutors.filter((tutor) => test(tutor, item)).length }))
    .filter((row) => row.tutorCount > 0)
    .sort((a, b) => b.tutorCount - a.tutorCount);
}

export type SubjectLanding = LandingPageData & {
  universities: LinkCount<University>[];
  related: LinkCount<SeoSubject>[];
};

export async function getSubjectLanding(
  subject: SeoSubject,
  university: University | null = null,
): Promise<SubjectLanding> {
  const [{ tutors: all, sample }, cohorts] = await Promise.all([discoverable(), openCohorts()]);
  const inSubject = all.filter((tutor) => tutorTeachesSubject(tutor, subject));
  const tutors = university
    ? inSubject.filter((tutor) => tutorStudiesAt(tutor, university))
    : inSubject;
  const relatedSubjects = subject.related
    .map((slug) => SEO_SUBJECTS.find((candidate) => candidate.slug === slug))
    .filter((candidate): candidate is SeoSubject => Boolean(candidate));

  return {
    ...pageData(
      tutors,
      sample,
      subject,
      cohorts.filter(
        (cohort) =>
          cohortInSubject(cohort, subject) && (!university || cohortStudiesAt(cohort, university)),
      ),
    ),
    universities: countBy(UNIVERSITIES, inSubject, tutorStudiesAt),
    related: relatedSubjects.map((item) => ({
      item,
      tutorCount: (university
        ? all.filter((tutor) => tutorStudiesAt(tutor, university))
        : all
      ).filter((tutor) => tutorTeachesSubject(tutor, item)).length,
    })),
  };
}

export type UniversityLanding = LandingPageData & {
  subjects: LinkCount<SeoSubject>[];
};

export async function getUniversityLanding(university: University): Promise<UniversityLanding> {
  const [{ tutors: all, sample }, cohorts] = await Promise.all([discoverable(), openCohorts()]);
  const tutors = all.filter((tutor) => tutorStudiesAt(tutor, university));
  return {
    ...pageData(
      tutors,
      sample,
      null,
      cohorts.filter((cohort) => cohortStudiesAt(cohort, university)),
    ),
    subjects: countBy(SEO_SUBJECTS, tutors, tutorTeachesSubject),
  };
}

export type LandingHub = {
  subjects: Array<LinkCount<SeoSubject> & { indexable: boolean }>;
  universities: Array<LinkCount<University> & { indexable: boolean }>;
  tutorCount: number;
  sample: boolean;
};

/** Counts for the hub pages and the sitemap. Includes subjects with no tutors yet. */
export async function getLandingHub(): Promise<LandingHub> {
  const { tutors, sample } = await discoverable();
  const withFlag = <T,>(item: T, tutorCount: number) => ({
    item,
    tutorCount,
    indexable: isLandingIndexable({ sample, tutorCount }),
  });
  return {
    subjects: SEO_SUBJECTS.map((subject) =>
      withFlag(subject, tutors.filter((tutor) => tutorTeachesSubject(tutor, subject)).length),
    ),
    universities: UNIVERSITIES.map((university) =>
      withFlag(university, tutors.filter((tutor) => tutorStudiesAt(tutor, university)).length),
    ),
    tutorCount: tutors.length,
    sample,
  };
}

/**
 * Landing page paths worth indexing: each subject, university and
 * subject-at-university page with enough real tutors. Empty when sample
 * content is on.
 */
export async function listIndexableLandingPaths(): Promise<string[]> {
  const { tutors, sample } = await discoverable();
  if (sample) return [];
  const paths: string[] = [];
  for (const subject of SEO_SUBJECTS) {
    const inSubject = tutors.filter((tutor) => tutorTeachesSubject(tutor, subject));
    if (isLandingIndexable({ sample, tutorCount: inSubject.length })) {
      paths.push(`/subjects/${subject.slug}`);
    }
    for (const university of UNIVERSITIES) {
      const count = inSubject.filter((tutor) => tutorStudiesAt(tutor, university)).length;
      if (isLandingIndexable({ sample, tutorCount: count })) {
        paths.push(`/subjects/${subject.slug}/${university.slug}`);
      }
    }
  }
  for (const university of UNIVERSITIES) {
    const count = tutors.filter((tutor) => tutorStudiesAt(tutor, university)).length;
    if (isLandingIndexable({ sample, tutorCount: count })) {
      paths.push(`/universities/${university.slug}`);
    }
  }
  return paths;
}
