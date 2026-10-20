import { describe, expect, it } from "vitest";
import {
  canEditTutorProfile,
  canSubmitTutorProfile,
  getTutorApprovalBlockers,
  isTutorProfileComplete,
  type TutorReadinessInput,
} from "@/lib/tutor-rules";

const ready: TutorReadinessInput = {
  bio: "I am a third-year EEE student at SUST. I like breaking hard chapters into small, calm steps and I always start from what you already know.",
  hourlyRate: 200,
  courses: ["Electrical Circuits I"],
  demoVideoKey: "tutor-media/user_1/video/demo.mp4",
  photoKey: "tutor-media/user_1/photo/me.jpg",
  meetLink: "https://meet.google.com/abc-defg-hij",
  email: "rafiul@student.sust.edu",
  emailVerified: true,
};

describe("tutor approval readiness", () => {
  it("approves a complete profile", () => {
    expect(getTutorApprovalBlockers(ready)).toEqual([]);
    expect(isTutorProfileComplete(ready)).toBe(true);
  });

  it("asks for each missing piece", () => {
    const cases: Array<[Partial<TutorReadinessInput>, string]> = [
      [{ photoKey: null }, "photo"],
      [{ bio: "" }, "bio"],
      [{ courses: [] }, "course"],
      [{ demoVideoKey: null }, "demo video"],
      [{ meetLink: null }, "Meet link"],
      [{ hourlyRate: 400 }, "rate"],
      [{ emailVerified: false }, "Verify your email"],
      [{ email: "rafiul@gmail.com" }, "university"],
    ];

    for (const [patch, expected] of cases) {
      const blockers = getTutorApprovalBlockers({ ...ready, ...patch });
      expect(blockers.length).toBeGreaterThan(0);
      expect(blockers.join(" ").toLowerCase()).toContain(expected.toLowerCase());
    }
  });

  it("does not accept a free email even when verified", () => {
    const blockers = getTutorApprovalBlockers({
      ...ready,
      email: "someone@gmail.com",
      emailVerified: true,
    });
    expect(blockers.join(" ")).toContain("university");
  });

  it("requires a whole-taka rate in range", () => {
    expect(
      getTutorApprovalBlockers({ ...ready, hourlyRate: 200.5 }).join(" "),
    ).toContain("rate");
  });
});

describe("tutor status transitions", () => {
  it("allows edits for drafts and rejected profiles only", () => {
    expect(canEditTutorProfile("DRAFT")).toBe(true);
    expect(canEditTutorProfile("REJECTED")).toBe(true);
    expect(canEditTutorProfile("PENDING_REVIEW")).toBe(false);
    expect(canEditTutorProfile("APPROVED")).toBe(false);
    expect(canEditTutorProfile("SUSPENDED")).toBe(false);
  });

  it("allows submission from drafts and rejections", () => {
    expect(canSubmitTutorProfile("DRAFT")).toBe(true);
    expect(canSubmitTutorProfile("REJECTED")).toBe(true);
    expect(canSubmitTutorProfile("PENDING_REVIEW")).toBe(false);
    expect(canSubmitTutorProfile("APPROVED")).toBe(false);
  });
});
