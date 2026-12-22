import { describe, expect, it } from "vitest";
import {
  changeListText,
  parseChangeItems,
  sectionLabels,
  tutorChangeRequestSchema,
  unchangedSections,
} from "@/lib/tutor-changes";

const items = [
  { section: "photo" as const, note: "Use a clearer photo." },
  { section: "video" as const, note: "The sound is missing." },
];

describe("tutor change requests", () => {
  it("needs at least one section, each once, with a note", () => {
    expect(tutorChangeRequestSchema.safeParse({ items }).success).toBe(true);
    expect(tutorChangeRequestSchema.safeParse({ items: [] }).success).toBe(false);
    expect(tutorChangeRequestSchema.safeParse({ items: [items[0], items[0]] }).success).toBe(false);
    expect(tutorChangeRequestSchema.safeParse({ items: [{ section: "photo", note: "  " }] }).success).toBe(false);
    expect(tutorChangeRequestSchema.safeParse({ items: [{ section: "name", note: "Change it." }] }).success).toBe(false);
  });

  it("writes one line per section, then the message", () => {
    expect(changeListText(items, "Thanks!")).toBe(
      "Profile photo: Use a clearer photo.\nDemo video: The sound is missing.\nThanks!",
    );
    expect(sectionLabels(items)).toBe("Profile photo, Demo video");
  });

  it("reads stored items safely", () => {
    expect(parseChangeItems(items)).toEqual(items);
    expect(parseChangeItems("broken")).toEqual([]);
  });

  it("finds the asked sections a sent change left alone", () => {
    expect(unchangedSections(items, ["photoKey", "bio"])).toEqual(["video"]);
    expect(unchangedSections([{ section: "studies", note: "Check it." }], ["year"])).toEqual([]);
  });
});
