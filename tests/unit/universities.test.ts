import { describe, expect, it } from "vitest";
import {
  emailDomain,
  findUniversityByDomain,
  isUniversityEmail,
  suggestUniversityFromEmail,
} from "@/config/universities";

describe("university email detection", () => {
  it("rejects free email providers for tutors", () => {
    expect(isUniversityEmail("rafiul@gmail.com")).toBe(false);
    expect(isUniversityEmail("rafiul@yahoo.com")).toBe(false);
  });

  it("accepts known university domains and subdomains", () => {
    expect(isUniversityEmail("rafiul@sust.edu")).toBe(true);
    expect(isUniversityEmail("rafiul@student.sust.edu")).toBe(true);
    expect(isUniversityEmail("rafiul@student.buet.ac.bd")).toBe(true);
    expect(isUniversityEmail("rafiul@iut-dhaka.edu")).toBe(true);
  });

  it("accepts any .edu.bd or .ac.bd domain as manual review", () => {
    expect(isUniversityEmail("student@someuniversity.edu.bd")).toBe(true);
    expect(isUniversityEmail("student@somecollege.ac.bd")).toBe(true);
    expect(suggestUniversityFromEmail("student@someuniversity.edu.bd")).toBe(
      "Other university",
    );
  });

  it("rejects arbitrary commercial domains", () => {
    expect(isUniversityEmail("student@random.com")).toBe(false);
    expect(isUniversityEmail("not-an-email")).toBe(false);
  });

  it("maps known domains to display names", () => {
    expect(suggestUniversityFromEmail("a@student.sust.edu")).toBe(
      "Shahjalal University of Science and Technology",
    );
    expect(findUniversityByDomain("student.sust.edu")?.shortName).toBe("SUST");
  });

  it("extracts the domain safely", () => {
    expect(emailDomain("A@Student.SUST.EDU")).toBe("student.sust.edu");
    expect(emailDomain("broken")).toBe("");
  });
});
