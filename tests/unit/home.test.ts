import { describe, expect, it } from "vitest";
import {
  rankCourseShowcase,
  rankPopularCourses,
  toTutorSummary,
} from "@/lib/home";

describe("rankPopularCourses", () => {
  it("orders by tutor count, then name, and caps the list", () => {
    const rows = [
      { courseName: "Signals", tutorCount: 2 },
      { courseName: "EEE 101", tutorCount: 5 },
      { courseName: "Calculus", tutorCount: 2 },
      { courseName: "Math 2", tutorCount: 1 },
    ];
    expect(rankPopularCourses(rows, 3)).toEqual([
      "EEE 101",
      "Calculus",
      "Signals",
    ]);
  });

  it("drops blanks and merges case and spacing variants", () => {
    const rows = [
      { courseName: "  ", tutorCount: 9 },
      { courseName: "eee 101", tutorCount: 1 },
      { courseName: "EEE  101", tutorCount: 2 },
    ];
    expect(rankPopularCourses(rows, 5)).toEqual(["EEE 101"]);
  });
});

describe("rankCourseShowcase", () => {
  it("keeps merged tutor counts for the showcase", () => {
    const rows = [
      { courseName: "eee 101", tutorCount: 1 },
      { courseName: "EEE 101", tutorCount: 2 },
      { courseName: "Math 2", tutorCount: 2 },
    ];
    expect(rankCourseShowcase(rows, 5)).toEqual([
      { label: "EEE 101", tutorCount: 3 },
      { label: "Math 2", tutorCount: 2 },
    ]);
  });
});

describe("toTutorSummary", () => {
  const base = {
    id: "t1",
    slug: "sample-a",
    name: "Sample A",
    university: "SUST",
    department: "EEE",
    year: 4,
    photoUrl: null,
    bio: "",
    hourlyRate: 300,
    courses: [{ courseName: "EEE 101", universityCode: null }],
    ratingAvg: 4.5,
    ratingCount: 2,
    sessionsCompleted: 3,
    isNew: false,
  };

  it("builds the study line and never claims an unchecked grade", () => {
    const s = toTutorSummary(base);
    expect(s.href).toBe("/tutors/sample-a");
    expect(s.studyLine).toBe("EEE, SUST · Year 4");
    expect(s.verified).toBe(true);
    expect(s.proof).toBeUndefined();
    expect(s.ratingCount).toBe(2);
  });

  it("omits missing study parts", () => {
    expect(
      toTutorSummary({ ...base, department: null, year: null }).studyLine,
    ).toBe("SUST");
  });
});
