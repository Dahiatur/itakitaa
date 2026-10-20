import { describe, expect, it } from "vitest";
import {
  generateToken,
  hashToken,
  isTokenExpired,
  tokenExpiry,
  VERIFICATION_TOKEN_HOURS,
} from "@/lib/tokens";

describe("tokens", () => {
  it("generates 32 random bytes as hex", () => {
    const token = generateToken();
    expect(token).toMatch(/^[a-f0-9]{64}$/);
  });

  it("generates unique tokens", () => {
    const tokens = new Set(Array.from({ length: 20 }, () => generateToken()));
    expect(tokens.size).toBe(20);
  });

  it("hashes deterministically and never returns the raw token", () => {
    const token = generateToken();
    const hash = hashToken(token);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).toBe(hashToken(token));
    expect(hash).not.toBe(token);
  });

  it("sets expiry in the future", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const expiry = tokenExpiry(VERIFICATION_TOKEN_HOURS, now);
    expect(expiry.toISOString()).toBe("2026-01-02T00:00:00.000Z");
    expect(isTokenExpired(expiry, now)).toBe(false);
  });

  it("treats the exact expiry moment as expired", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const expiry = new Date("2026-01-01T00:00:00Z");
    expect(isTokenExpired(expiry, now)).toBe(true);
  });
});
