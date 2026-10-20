import { describe, expect, it } from "vitest";
import {
  MAX_HOURLY_RATE,
  MIN_HOURLY_RATE,
  isValidMeetLink,
  tutorProfileSchema,
} from "@/lib/validation/tutor";

const base = {
  bio: "I am a third-year EEE student at SUST. I like breaking hard chapters into small, calm steps and I always start from what you already know.",
  hourlyRate: 200,
  meetLink: "https://meet.google.com/abc-defg-hij",
  university: "Shahjalal University of Science and Technology",
  department: "EEE",
  year: 3,
  gender: "MALE",
  photoKey: "tutor-media/user_1/photo/abc.jpg",
  demoVideoKey: "tutor-media/user_1/video/def.mp4",
  courses: [{ courseName: "Electrical Circuits I", universityCode: "EEE 101" }],
};

describe("tutor profile validation", () => {
  it("accepts a complete profile", () => {
    const result = tutorProfileSchema.safeParse(base);
    expect(result.success).toBe(true);
  });

  it("accepts the boundary rates", () => {
    for (const rate of [MIN_HOURLY_RATE, MAX_HOURLY_RATE]) {
      const result = tutorProfileSchema.safeParse({ ...base, hourlyRate: rate });
      expect(result.success).toBe(true);
    }
  });

  it("rejects rates outside 150–350", () => {
    for (const rate of [149, 351, 0, -150]) {
      const result = tutorProfileSchema.safeParse({ ...base, hourlyRate: rate });
      expect(result.success).toBe(false);
    }
  });

  it("rejects decimal taka", () => {
    const result = tutorProfileSchema.safeParse({
      ...base,
      hourlyRate: 200.5,
    });
    expect(result.success).toBe(false);
  });

  it("requires a short, real bio", () => {
    const result = tutorProfileSchema.safeParse({ ...base, bio: "Hi" });
    expect(result.success).toBe(false);
  });

  it("requires at least one course", () => {
    const result = tutorProfileSchema.safeParse({ ...base, courses: [] });
    expect(result.success).toBe(false);
  });

  it("deduplicates courses case-insensitively", () => {
    const result = tutorProfileSchema.safeParse({
      ...base,
      courses: [
        { courseName: "Physics" },
        { courseName: " physics " },
        { courseName: "Calculus" },
      ],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.courses).toHaveLength(2);
    }
  });

  it("accepts normal Google Meet links", () => {
    expect(isValidMeetLink("https://meet.google.com/abc-defg-hij")).toBe(true);
    expect(
      isValidMeetLink("https://meet.google.com/lookup/abc123?authuser=0"),
    ).toBe(true);
  });

  it("rejects non-Google, insecure, and lookalike Meet links", () => {
    expect(isValidMeetLink("https://zoom.us/j/123")).toBe(false);
    expect(isValidMeetLink("http://meet.google.com/abc-defg-hij")).toBe(false);
    expect(
      isValidMeetLink("https://meet.google.com.evil.test/abc-defg-hij"),
    ).toBe(false);
    expect(isValidMeetLink("https://meet.google.com/")).toBe(false);
    expect(isValidMeetLink("javascript:alert(1)")).toBe(false);
    expect(isValidMeetLink("")).toBe(false);
  });

  it("blocks a javascript link through the schema", () => {
    const result = tutorProfileSchema.safeParse({
      ...base,
      meetLink: "javascript:alert(1)",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path.includes("meetLink"))).toBe(
        true,
      );
    }
  });
});
