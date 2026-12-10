import { describe, expect, it } from "vitest";
import {
  departmentDisplayName,
  universityShortName,
  universityYearLabel,
} from "@/lib/academics";

describe("academic labels", () => {
  it("spells out known department codes and keeps others", () => {
    expect(departmentDisplayName("CSE")).toBe("Computer Science and Engineering");
    expect(departmentDisplayName("eee")).toBe("Electrical and Electronic Engineering");
    expect(departmentDisplayName("Mathematics")).toBe("Mathematics");
    expect(departmentDisplayName("  ")).toBeNull();
  });

  it("shortens known universities and keeps unknown ones", () => {
    expect(
      universityShortName("Bangladesh University of Engineering and Technology"),
    ).toBe("BUET");
    expect(universityShortName("Some Other University")).toBe("Some Other University");
  });

  it("joins university and year", () => {
    expect(
      universityYearLabel("Bangladesh University of Engineering and Technology", 4),
    ).toBe("BUET (Year 4)");
    expect(universityYearLabel(null, 2)).toBe("Year 2");
    expect(universityYearLabel(null, null)).toBeNull();
  });
});
