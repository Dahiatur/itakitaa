import { describe, expect, it } from "vitest";
import { chooseUniqueSlug, slugCandidate, slugify } from "@/lib/slug";

describe("slug generation", () => {
  it("builds a readable slug", () => {
    expect(slugify("Rafiul Islam")).toBe("rafiul-islam");
    expect(slugify("  Nusrat  Jahan  ")).toBe("nusrat-jahan");
  });

  it("removes apostrophes and punctuation", () => {
    expect(slugify("Md. O'Brien")).toBe("md-obrien");
    expect(slugify("EEE — Physics & Math")).toBe("eee-physics-math");
  });

  it("falls back for names without latin characters", () => {
    expect(slugify("রাফিউল")).toBe("tutor");
    expect(slugify("")).toBe("tutor");
  });

  it("caps very long names", () => {
    const slug = slugify("a".repeat(120));
    expect(slug.length).toBeLessThanOrEqual(48);
  });

  it("appends numbers for duplicate names", () => {
    expect(slugCandidate("rafiul-islam", 1)).toBe("rafiul-islam");
    expect(slugCandidate("rafiul-islam", 2)).toBe("rafiul-islam-2");
    expect(slugCandidate("rafiul-islam", 7)).toBe("rafiul-islam-7");
  });

  it("picks the first free candidate", () => {
    const taken = new Set(["rafiul-islam", "rafiul-islam-2"]);
    expect(chooseUniqueSlug("rafiul-islam", (slug) => taken.has(slug))).toBe(
      "rafiul-islam-3",
    );
  });

  it("still returns a slug when every candidate is taken", () => {
    const slug = chooseUniqueSlug("tutor", () => true, 3);
    expect(slug.startsWith("tutor-")).toBe(true);
  });
});
