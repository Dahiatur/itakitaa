import { describe, expect, it } from "vitest";
import {
  generateBookingCode,
  holdExpiryFrom,
  holdSecondsRemaining,
  isActiveBookingStatus,
  isHoldExpired,
  sessionFeeFor,
} from "@/lib/booking";
import { ACTIVE_BOOKING_STATUSES } from "@/config/booking";

describe("hold rules", () => {
  it("adds exactly 15 minutes to the hold", () => {
    const now = new Date("2026-10-20T06:00:00.000Z");
    expect(holdExpiryFrom(now).toISOString()).toBe(
      "2026-10-20T06:15:00.000Z",
    );
  });

  it("treats the expiry instant as expired", () => {
    const expires = new Date("2026-10-20T06:15:00.000Z");
    expect(isHoldExpired(expires, new Date("2026-10-20T06:14:59.999Z"))).toBe(
      false,
    );
    expect(isHoldExpired(expires, new Date("2026-10-20T06:15:00.000Z"))).toBe(
      true,
    );
    expect(isHoldExpired(expires, new Date("2026-10-20T06:16:00.000Z"))).toBe(
      true,
    );
  });

  it("does not expire a booking without a hold timestamp", () => {
    expect(isHoldExpired(null, new Date())).toBe(false);
    expect(isHoldExpired(undefined, new Date())).toBe(false);
  });

  it("counts remaining seconds without going negative", () => {
    const expires = new Date("2026-10-20T06:15:00.000Z");
    expect(
      holdSecondsRemaining(expires, new Date("2026-10-20T06:14:00.000Z")),
    ).toBe(60);
    expect(
      holdSecondsRemaining(expires, new Date("2026-10-20T06:16:00.000Z")),
    ).toBe(0);
    expect(holdSecondsRemaining(null, new Date())).toBe(0);
  });
});

describe("active booking statuses", () => {
  it("mirrors the partial unique index statuses", () => {
    expect([...ACTIVE_BOOKING_STATUSES]).toEqual([
      "PENDING_PAYMENT",
      "PAYMENT_SUBMITTED",
      "CONFIRMED",
      "COMPLETION_PENDING",
      "DISPUTED",
    ]);
  });

  it("never treats terminal statuses as holding the slot", () => {
    for (const status of ["COMPLETED", "CANCELLED", "EXPIRED"]) {
      expect(isActiveBookingStatus(status)).toBe(false);
    }
    expect(isActiveBookingStatus("PENDING_PAYMENT")).toBe(true);
  });
});

describe("money and codes", () => {
  it("charges the hourly rate for a 60-minute session in whole taka", () => {
    expect(sessionFeeFor(150)).toBe(150);
    expect(sessionFeeFor(349)).toBe(349);
    expect(sessionFeeFor(200, 90)).toBe(300);
    expect(sessionFeeFor(201, 30)).toBe(100); // floor, never a float
  });

  it("generates a human-friendly booking code", () => {
    const code = generateBookingCode();
    expect(code).toMatch(/^ITK-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(generateBookingCode()).not.toBe(code);
  });
});
