import { describe, expect, it } from "vitest";
import { findSubject, MIN_TUTORS_TO_INDEX, SEO_SUBJECTS } from "@/config/seo-subjects";
import { findUniversityByName, findUniversityBySlug, UNIVERSITIES } from "@/config/universities";
import {
  breadcrumbJsonLd,
  courseMatchesSubject,
  coursesOnPage,
  isLandingIndexable,
  landingFaqs,
  landingStats,
  subjectsForTutor,
  tutorListJsonLd,
  tutorStudiesAt,
} from "@/lib/seo-landing";
import type { PublicTutorSearchResult } from "@/server/services/search-service";

function subject(slug: string) {
  const found = findSubject(slug);
  if (!found) throw new Error(`missing subject ${slug}`);
  return found;
}

function tutor(overrides: Partial<PublicTutorSearchResult> = {}): PublicTutorSearchResult {
  return {
    id: "t1",
    slug: "t1",
    name: "Test Tutor",
    university: "Shahjalal University of Science and Technology",
    department: "EEE",
    year: 4,
    photoUrl: null,
    bio: "Bio",
    hourlyRate: 300,
    courses: [{ courseName: "Electrical Circuits I", universityCode: "EEE 101" }],
    ratingAvg: 0,
    ratingCount: 0,
    sessionsCompleted: 0,
    isNew: true,
    ...overrides,
  };
}

describe("subject taxonomy", () => {
  it("has unique slugs and related links that exist", () => {
    const slugs = SEO_SUBJECTS.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of SEO_SUBJECTS) {
      for (const related of s.related) expect(slugs).toContain(related);
    }
  });

  it("gives every university a unique slug and a city", () => {
    const slugs = UNIVERSITIES.map((u) => u.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(UNIVERSITIES.every((u) => u.city.length > 0)).toBe(true);
    expect(findUniversityBySlug("sust")?.shortName).toBe("SUST");
  });
});

describe("courseMatchesSubject", () => {
  it("matches by course code prefix", () => {
    expect(courseMatchesSubject({ courseName: "Anything", universityCode: "EEE 101" }, subject("eee"))).toBe(true);
    expect(courseMatchesSubject({ courseName: "CSE-220 Data", universityCode: null }, subject("computer-science"))).toBe(true);
  });

  it("matches whole keywords, any case, and not inside other words", () => {
    expect(courseMatchesSubject({ courseName: "physics II", universityCode: null }, subject("physics"))).toBe(true);
    expect(courseMatchesSubject({ courseName: "Astrophysics", universityCode: null }, subject("physics"))).toBe(false);
  });

  it("does not treat a shorter prefix as a longer one", () => {
    // "EE" is an EEE prefix, but "ECO" must not match "EC..." style prefixes.
    expect(courseMatchesSubject({ courseName: "Intro", universityCode: "ECO 101" }, subject("eee"))).toBe(false);
    expect(courseMatchesSubject({ courseName: "Intro", universityCode: "ECO 101" }, subject("economics"))).toBe(true);
  });

  it("lets a course belong to several subjects", () => {
    const found = subjectsForTutor(
      tutor({ courses: [{ courseName: "Engineering Mathematics", universityCode: null }, { courseName: "Physics I", universityCode: "PHY 101" }] }),
    ).map((s) => s.slug);
    expect(found).toEqual(expect.arrayContaining(["mathematics", "physics"]));
  });
});

describe("tutorStudiesAt", () => {
  it("accepts the full or short university name", () => {
    const sust = findUniversityBySlug("sust")!;
    expect(tutorStudiesAt(tutor(), sust)).toBe(true);
    expect(tutorStudiesAt(tutor({ university: "sust" }), sust)).toBe(true);
    expect(tutorStudiesAt(tutor({ university: "Other university" }), sust)).toBe(false);
    expect(findUniversityByName(null)).toBeUndefined();
  });
});

describe("landingStats", () => {
  it("summarises integer rates, weighted ratings and universities", () => {
    const stats = landingStats([
      tutor({ hourlyRate: 200, ratingAvg: 5, ratingCount: 2, sessionsCompleted: 4 }),
      tutor({ hourlyRate: 400, ratingAvg: 4, ratingCount: 2, sessionsCompleted: 6, university: "BUET" }),
      tutor({ hourlyRate: 300 }),
    ]);
    expect(stats).toMatchObject({
      tutorCount: 3,
      minRate: 200,
      maxRate: 400,
      medianRate: 300,
      ratingAvg: 4.5,
      reviewCount: 4,
      sessionsCompleted: 10,
      universityCount: 2,
    });
  });

  it("hides the rating below the site-wide review minimum", () => {
    expect(landingStats([tutor({ ratingAvg: 5, ratingCount: 1 })]).ratingAvg).toBeNull();
  });

  it("handles an empty page", () => {
    expect(landingStats([])).toMatchObject({ tutorCount: 0, minRate: null, medianRate: null, ratingAvg: null });
  });
});

describe("isLandingIndexable", () => {
  it("never indexes sample content", () => {
    expect(isLandingIndexable({ sample: true, tutorCount: 50 })).toBe(false);
  });

  it("needs the minimum number of real tutors", () => {
    expect(isLandingIndexable({ sample: false, tutorCount: MIN_TUTORS_TO_INDEX - 1 })).toBe(false);
    expect(isLandingIndexable({ sample: false, tutorCount: MIN_TUTORS_TO_INDEX })).toBe(true);
  });
});

describe("coursesOnPage", () => {
  it("counts each tutor once per course and keeps only the subject's courses", () => {
    const courses = coursesOnPage(
      [
        tutor({ courses: [{ courseName: "Electrical Circuits I", universityCode: "EEE 101" }, { courseName: "Calculus", universityCode: null }] }),
        tutor({ courses: [{ courseName: "electrical circuits i", universityCode: "EEE 101" }] }),
      ],
      subject("eee"),
    );
    expect(courses).toEqual([{ label: "Electrical Circuits I", tutorCount: 2 }]);
  });
});

describe("landingFaqs", () => {
  it("quotes the real rate range only when there are tutors", () => {
    const withTutors = landingFaqs({ topic: "EEE", stats: landingStats([tutor({ hourlyRate: 250 }), tutor({ hourlyRate: 350 })]) });
    expect(withTutors[0].answer).toContain("৳250 and ৳350");
    const empty = landingFaqs({ topic: "EEE", stats: landingStats([]) });
    expect(empty.some((faq) => faq.question.includes("cost"))).toBe(false);
  });
});

describe("structured data", () => {
  it("builds absolute breadcrumb and list URLs", () => {
    const crumbs = breadcrumbJsonLd("https://example.test", [
      { name: "Home", path: "/" },
      { name: "EEE", path: "/subjects/eee" },
    ]);
    expect(crumbs.itemListElement[1]).toEqual({
      "@type": "ListItem",
      position: 2,
      name: "EEE",
      item: "https://example.test/subjects/eee",
    });
    const list = tutorListJsonLd("https://example.test", "EEE tutors", [{ slug: "a" }, { slug: "b" }]);
    expect(list.itemListElement.map((item) => item.url)).toEqual([
      "https://example.test/tutors/a",
      "https://example.test/tutors/b",
    ]);
    expect(JSON.stringify(list)).not.toContain("aggregateRating");
  });
});
