import { describe, expect, it } from "vitest";
import { normalizePhone, registerSchema } from "@/lib/validation/auth";

const base = {
  name: "Rafiul Islam",
  password: "correct-horse",
  phone: "01712345678",
};

describe("registration validation", () => {
  it("accepts a student with a normal email", () => {
    const result = registerSchema.safeParse({
      ...base,
      role: "STUDENT",
      email: "rafiul@gmail.com",
    });
    expect(result.success).toBe(true);
  });

  it("normalizes a registration email before validating it", () => {
    const result = registerSchema.safeParse({
      ...base,
      role: "STUDENT",
      email: "  RAFIUL@GMAIL.COM  ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("rafiul@gmail.com");
    }
  });

  it("normalizes Bangladeshi phone formats", () => {
    expect(normalizePhone("+880 1712-345678")).toBe("01712345678");
    expect(normalizePhone("8801712345678")).toBe("01712345678");
    expect(normalizePhone("01712 345678")).toBe("01712345678");
  });

  it("accepts a complete tutor with a university email", () => {
    const result = registerSchema.safeParse({
      ...base,
      role: "TUTOR",
      email: "rafiul@student.sust.edu",
      gender: "MALE",
      department: "EEE",
      year: 3,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a tutor with a free email", () => {
    const result = registerSchema.safeParse({
      ...base,
      role: "TUTOR",
      email: "rafiul@gmail.com",
      gender: "MALE",
      department: "EEE",
      year: 3,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) => issue.path.includes("email")),
      ).toBe(true);
    }
  });

  it("requires tutor gender, department, and year", () => {
    const result = registerSchema.safeParse({
      ...base,
      role: "TUTOR",
      email: "rafiul@student.sust.edu",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toContain("gender");
      expect(paths).toContain("department");
      expect(paths).toContain("year");
    }
  });

  it("rejects an invalid phone and short password", () => {
    const result = registerSchema.safeParse({
      ...base,
      phone: "12345",
      password: "short",
      role: "STUDENT",
      email: "a@b.com",
    });
    expect(result.success).toBe(false);
  });
});
