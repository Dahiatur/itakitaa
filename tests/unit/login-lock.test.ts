import { describe, expect, it } from "vitest";
import {
  ACCOUNT_LOCKED_MESSAGE,
  failureWindowStart,
  isLoginLocked,
  lockEnd,
} from "@/lib/login-lock";

const now = new Date("2026-12-19T10:00:00Z");
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

describe("password lockout (D079)", () => {
  it("counts failures from the last hour only", () => {
    expect(failureWindowStart(now)).toEqual(minutesAgo(60));
  });

  it("locks for 15 minutes", () => {
    expect(lockEnd(now)).toEqual(new Date("2026-12-19T10:15:00Z"));
  });

  it("knows when a lock has run out", () => {
    expect(isLoginLocked({ lockedUntil: null }, now)).toBe(false);
    expect(isLoginLocked({ lockedUntil: minutesAgo(-5) }, now)).toBe(true);
    expect(isLoginLocked({ lockedUntil: minutesAgo(1) }, now)).toBe(false);
  });

  it("tells the owner the ways back in", () => {
    expect(ACCOUNT_LOCKED_MESSAGE).toContain("reset your password");
    expect(ACCOUNT_LOCKED_MESSAGE).toContain("Google");
  });
});
