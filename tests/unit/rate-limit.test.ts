import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  rateLimitBucketCount,
  resetRateLimits,
} from "@/lib/rate-limit";

describe("rate limit", () => {
  beforeEach(() => resetRateLimits());

  it("allows requests up to the limit", () => {
    const now = 1_000_000;
    expect(checkRateLimit("a", 3, 60_000, now).allowed).toBe(true);
    expect(checkRateLimit("a", 3, 60_000, now).allowed).toBe(true);
    expect(checkRateLimit("a", 3, 60_000, now).allowed).toBe(true);
  });

  it("blocks after the limit and reports retry time", () => {
    const now = 1_000_000;
    checkRateLimit("b", 2, 60_000, now);
    checkRateLimit("b", 2, 60_000, now);
    const blocked = checkRateLimit("b", 2, 60_000, now + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(50);
  });

  it("resets after the window", () => {
    const now = 1_000_000;
    checkRateLimit("c", 1, 60_000, now);
    expect(checkRateLimit("c", 1, 60_000, now + 10).allowed).toBe(false);
    expect(checkRateLimit("c", 1, 60_000, now + 60_001).allowed).toBe(true);
  });

  it("keeps keys independent", () => {
    const now = 1_000_000;
    checkRateLimit("d", 1, 60_000, now);
    expect(checkRateLimit("e", 1, 60_000, now).allowed).toBe(true);
  });

  it("drops expired buckets instead of growing forever", () => {
    const now = 1_000_000;
    for (let index = 0; index < 2_000; index += 1) {
      checkRateLimit(`expired-${index}`, 1, 60_000, now);
    }
    expect(rateLimitBucketCount()).toBe(2_000);

    // This insert crosses the cap, so expired entries are pruned first.
    checkRateLimit("fresh", 1, 60_000, now + 60_001);
    expect(rateLimitBucketCount()).toBe(1);
  });

  it("caps the bucket map even when every bucket is still active", () => {
    const now = 1_000_000;
    for (let index = 0; index <= 2_000; index += 1) {
      checkRateLimit(`active-${index}`, 5, 60_000, now);
    }
    expect(rateLimitBucketCount()).toBe(2_000);
  });
});
