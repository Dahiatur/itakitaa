import { findUniversityByName } from "@/config/universities";
import { describe, expect, it } from "vitest";
import { parseSearchFilters } from "@/lib/search";
import {
  isSampleContentEnabled,
  isSampleId,
  sampleCohortByCode,
  sampleCourseShowcase,
  sampleOpenCohorts,
  sampleReviewHighlights,
  sampleSearchTutors,
  sampleTutorBySlug,
  SAMPLE_TUTORS,
} from "@/server/demo/sample-content";

describe("sample content", () => {
  it("follows the SAMPLE_CONTENT flag in every environment", () => {
    expect(isSampleContentEnabled({ SAMPLE_CONTENT: "on", VERCEL_ENV: "production" } as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(isSampleContentEnabled({ VERCEL_ENV: "production" } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(isSampleContentEnabled({ SAMPLE_CONTENT: "on", VERCEL_ENV: "preview" } as unknown as NodeJS.ProcessEnv)).toBe(true);
    expect(isSampleContentEnabled({ VERCEL_ENV: "preview" } as unknown as NodeJS.ProcessEnv)).toBe(false);
  });

  it("marks every sample record so booking can be switched off", () => {
    expect(SAMPLE_TUTORS.every((t) => isSampleId(t.id))).toBe(true);
    expect(sampleOpenCohorts().every((c) => isSampleId(c.id))).toBe(true);
    expect(isSampleId("cmxhf0f8u0002")).toBe(false);
  });

  it("filters search like the real one", () => {
    const parse = (q: Record<string, string>) => {
      const result = parseSearchFilters(q);
      return result.filters;
    };
    expect(sampleSearchTutors(parse({ q: "EEE 101" })).results.map((t) => t.slug)).toEqual(["sample-nabila"]);
    const female = sampleSearchTutors(parse({ female: "1" })).results;
    expect(female.length).toBeGreaterThan(0);
    expect(female.every((t) => SAMPLE_TUTORS.find((s) => s.id === t.id)?.female)).toBe(true);
    const male = sampleSearchTutors(parse({ gender: "male" })).results;
    expect(male.length).toBeGreaterThan(0);
    expect(male.every((t) => !SAMPLE_TUTORS.find((s) => s.id === t.id)?.female)).toBe(true);
    const privateUni = sampleSearchTutors(parse({ university: "private" })).results;
    expect(privateUni.length).toBeGreaterThan(0);
    expect(privateUni.every((t) => findUniversityByName(t.university)?.kind === "PRIVATE")).toBe(true);
  });

  it("keeps cohort prices on the real ladder and looks classes up by code", () => {
    const [first] = sampleOpenCohorts({ take: 1 });
    expect(first.nextSeatPrice).toBeGreaterThanOrEqual(first.seatPrice);
    expect(first.startAt.getTime()).toBeGreaterThan(Date.now());
    expect(sampleCohortByCode(first.code)?.id).toBe(first.id);
    expect(sampleCohortByCode("NOPE")).toBeNull();
  });

  it("feeds the home page rows", () => {
    expect(sampleCourseShowcase(6)).toHaveLength(6);
    expect(sampleReviewHighlights(8).length).toBeGreaterThanOrEqual(3);
    expect(sampleTutorBySlug("sample-rahat")?.reviews.length).toBeGreaterThan(0);
  });
});
