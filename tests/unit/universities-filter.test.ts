import { describe, expect, it } from "vitest";
import {
  matchesUniversityFilter,
  UNIVERSITIES,
  universityNamesOfKind,
} from "@/config/universities";

describe("university filter groups (D076)", () => {
  it("puts every listed university in exactly one group", () => {
    const pub = universityNamesOfKind("PUBLIC");
    const priv = universityNamesOfKind("PRIVATE");
    for (const university of UNIVERSITIES) {
      expect(pub.includes(university.name) !== priv.includes(university.name)).toBe(true);
    }
  });

  it("matches groups, exact names, and leaves unknown universities out of groups", () => {
    expect(matchesUniversityFilter("University of Dhaka", "public")).toBe(true);
    expect(matchesUniversityFilter("BRAC University", "public")).toBe(false);
    expect(matchesUniversityFilter("BRAC University", "private")).toBe(true);
    expect(matchesUniversityFilter("NSU", "private")).toBe(true);
    expect(matchesUniversityFilter("Other university", "private")).toBe(false);
    expect(matchesUniversityFilter("University of Dhaka", "University of Dhaka")).toBe(true);
    expect(matchesUniversityFilter(null, "")).toBe(true);
  });

  it("keeps slugs unique", () => {
    const slugs = UNIVERSITIES.map((u) => u.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
