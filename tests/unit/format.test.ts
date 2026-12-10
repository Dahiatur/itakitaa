import { describe, expect, it } from "vitest";
import {
  MIN_REVIEWS_FOR_RATING,
  formatTaka,
  seatsLeftLabel,
  shouldShowRating,
} from "@/lib/format";

describe("formatTaka", () => {
  it("formats whole taka with the sign and grouping", () => {
    expect(formatTaka(350)).toBe("৳350");
    expect(formatTaka(12000)).toBe("৳12,000");
    expect(formatTaka(0)).toBe("৳0");
  });

  it("uses Bangla digits in Bangla", () => {
    expect(formatTaka(350, "bn")).toBe("৳৩৫০");
  });

  it("refuses non-integer or negative money", () => {
    expect(() => formatTaka(10.5)).toThrow();
    expect(() => formatTaka(-1)).toThrow();
    expect(() => formatTaka(Number.NaN)).toThrow();
  });
});

describe("shouldShowRating", () => {
  it("hides stars until there are enough reviews", () => {
    expect(MIN_REVIEWS_FOR_RATING).toBe(3);
    expect(shouldShowRating(0)).toBe(false);
    expect(shouldShowRating(2)).toBe(false);
    expect(shouldShowRating(3)).toBe(true);
  });
});

describe("seatsLeftLabel", () => {
  it("reads naturally for screen readers and captions", () => {
    expect(seatsLeftLabel(6, 4)).toBe("2 of 6 seats left");
    expect(seatsLeftLabel(6, 5)).toBe("1 of 6 seats left");
    expect(seatsLeftLabel(6, 6)).toBe("Full · 6 of 6 seats taken");
  });

  it("clamps bad input instead of showing negative seats", () => {
    expect(seatsLeftLabel(6, 9)).toBe("Full · 6 of 6 seats taken");
    expect(seatsLeftLabel(6, -2)).toBe("6 of 6 seats left");
  });
});
