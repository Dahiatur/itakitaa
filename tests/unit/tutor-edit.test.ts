import { describe, expect, it } from "vitest";
import { checksForChanges, diffTutorProfile } from "@/lib/tutor-edit";
import type { TutorProfileInput } from "@/lib/validation/tutor";

const live: TutorProfileInput = {
  bio: "A bio",
  hourlyRate: 200,
  meetLink: "https://meet.google.com/abc",
  university: "SUST",
  department: "EEE",
  year: 3,
  gender: "FEMALE",
  photoKey: "p",
  demoVideoKey: "v",
  courses: [{ courseName: "Circuits" }, { courseName: "Signals", universityCode: "EEE 201" }],
};

describe("diffTutorProfile (D084)", () => {
  it("ignores course order, letter case and empty codes", () => {
    const same = {
      ...live,
      courses: [
        { courseName: "signals", universityCode: "EEE 201" },
        { courseName: "CIRCUITS", universityCode: "" },
      ],
    };
    expect(diffTutorProfile(live, same)).toEqual([]);
  });

  it("lists each changed field and the checks it needs", () => {
    const changes = diffTutorProfile(live, { ...live, hourlyRate: 250, bio: "New", demoVideoKey: "v2" });
    expect(changes.map((c) => c.field)).toEqual(["bio", "hourlyRate", "demoVideoKey"]);
    expect(changes[1]).toMatchObject({ before: "৳200", after: "৳250" });
    expect(checksForChanges(changes).sort()).toEqual(["contact", "demo"]);
  });
});
