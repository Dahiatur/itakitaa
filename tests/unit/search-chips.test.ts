import { describe, expect, it } from "vitest";
import { activeFilterChips } from "@/lib/search-chips";

const none = {
  q: "EEE 101",
  university: "",
  gender: "" as const,
  minPrice: null,
  maxPrice: null,
  page: 3,
};

describe("activeFilterChips", () => {
  it("is empty when only the text query is set", () => {
    expect(activeFilterChips(none)).toEqual([]);
  });

  it("keeps the query and other filters when one is removed, and resets the page", () => {
    const chips = activeFilterChips({
      ...none,
      university: "SUST",
      gender: "FEMALE",
      minPrice: 200,
      maxPrice: null,
    });
    expect(chips.map((c) => c.label)).toEqual([
      "SUST",
      "From ৳200",
      "Female tutor",
    ]);
    const uni = chips[0]!.removeHref;
    expect(uni).toContain("q=EEE+101");
    expect(uni).toContain("gender=female");
    expect(uni).not.toContain("university=");
    expect(uni).not.toContain("page=");
  });

  it("names university groups in plain words", () => {
    expect(activeFilterChips({ ...none, university: "private" })[0]!.label).toBe(
      "Private university",
    );
  });

  it("labels a full price range", () => {
    expect(
      activeFilterChips({ ...none, minPrice: 150, maxPrice: 300 })[0]!.label,
    ).toBe("৳150–300");
  });
});
