import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { uniqueTargetIncludes } from "@/lib/prisma-errors";

function uniqueError(meta: Record<string, unknown>) {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
    meta,
  });
}

describe("which unique rule was broken", () => {
  it("reads the columns or the constraint name from the native engine", () => {
    expect(uniqueTargetIncludes(uniqueError({ target: ["code"] }), "code")).toBe(true);
    expect(uniqueTargetIncludes(uniqueError({ target: "Booking_code_key" }), "code")).toBe(true);
    expect(uniqueTargetIncludes(uniqueError({ target: ["tutorId", "startAt"] }), "code")).toBe(false);
  });

  it("reads the columns from the Cloudflare driver, which quotes them (D100)", () => {
    const meta = (fields: string[]) => ({
      driverAdapterError: { cause: { kind: "UniqueConstraintViolation", constraint: { fields } } },
    });
    expect(uniqueTargetIncludes(uniqueError(meta(['"code"'])), "code")).toBe(true);
    expect(uniqueTargetIncludes(uniqueError(meta(['"tutorId"', '"startAt"'])), "code")).toBe(false);
  });
});
