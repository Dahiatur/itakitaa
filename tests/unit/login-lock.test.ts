import { describe, expect, it } from "vitest";
import {
  ACCOUNT_LOCKED_MESSAGE,
  isLoginLocked,
  nextFailedLoginState,
} from "@/lib/login-lock";

const now = new Date("2026-12-19T10:00:00Z");
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

describe("password lockout (D079)", () => {
  it("counts recent wrong passwords", () => {
    expect(nextFailedLoginState({ failedLoginCount: 3, updatedAt: minutesAgo(5) }, now)).toEqual({
      locked: false,
      failedLoginCount: 4,
    });
  });

  it("locks for 15 minutes on the tenth wrong password", () => {
    const next = nextFailedLoginState({ failedLoginCount: 9, updatedAt: minutesAgo(1) }, now);
    expect(next).toEqual({
      locked: true,
      failedLoginCount: 0,
      lockedUntil: new Date("2026-12-19T10:15:00Z"),
    });
  });

  it("forgets failures older than an hour, so slow guessing never locks", () => {
    expect(nextFailedLoginState({ failedLoginCount: 9, updatedAt: minutesAgo(61) }, now)).toEqual({
      locked: false,
      failedLoginCount: 1,
    });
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
