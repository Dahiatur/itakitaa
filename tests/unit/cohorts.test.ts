import { describe, expect, it } from "vitest";
import { COHORT_RULES } from "@/config/cohorts";
import { COHORT_COMMISSION_PERCENT, COMMISSION_PERCENT } from "@/config/payments";
import {
  cohortFillState,
  cohortStartWindow,
  fullClassGross,
  generateCohortCode,
  seatPriceAt,
  seatPriceStepFor,
  isSeatTaken,
  rangesOverlap,
  seatsLeft,
  seatsPaid,
  seatsTaken,
} from "@/lib/cohorts";
import { commissionFor, completionSplit } from "@/lib/money";
import { createCohortSchema } from "@/lib/validation/cohort";

const now = new Date("2026-12-10T06:00:00.000Z");
const later = new Date(now.getTime() + 10 * 60_000);
const earlier = new Date(now.getTime() - 60_000);

describe("seat counting", () => {
  it("counts live holds and paid seats, not lapsed holds or finished ones", () => {
    const bookings = [
      { status: "PENDING_PAYMENT", holdExpiresAt: later },
      { status: "PENDING_PAYMENT", holdExpiresAt: earlier },
      { status: "PAYMENT_SUBMITTED", holdExpiresAt: null },
      { status: "CONFIRMED", holdExpiresAt: null },
      { status: "CANCELLED", holdExpiresAt: null },
      { status: "EXPIRED", holdExpiresAt: null },
    ];
    expect(seatsTaken(bookings, now)).toBe(3);
    expect(seatsPaid(bookings)).toBe(2);
    expect(isSeatTaken(bookings[1], now)).toBe(false);
  });

  it("never reports negative seats left", () => {
    expect(seatsLeft(5, 3)).toBe(2);
    expect(seatsLeft(5, 7)).toBe(0);
  });
});

describe("fill state", () => {
  const startAt = new Date(now.getTime() + 48 * 3_600_000);

  it("is filling before the deadline and on track at the minimum", () => {
    expect(cohortFillState({ startAt, minSeats: 5, paid: 2, now })).toBe("FILLING");
    expect(cohortFillState({ startAt, minSeats: 5, paid: 5, now })).toBe("ON_TRACK");
  });

  it("is under-filled inside the fill deadline", () => {
    const soon = new Date(now.getTime() + COHORT_RULES.fillDeadlineHours * 3_600_000);
    expect(cohortFillState({ startAt: soon, minSeats: 5, paid: 4, now })).toBe("UNDER_FILLED");
    expect(cohortFillState({ startAt: soon, minSeats: 5, paid: 5, now })).toBe("ON_TRACK");
  });

  it("is started once the start time passes", () => {
    expect(cohortFillState({ startAt: earlier, minSeats: 5, paid: 0, now })).toBe("STARTED");
  });
});

describe("scheduling helpers", () => {
  it("opens the start window between the lead time and the horizon", () => {
    const window = cohortStartWindow(now);
    expect(window.earliest.getTime() - now.getTime()).toBe(COHORT_RULES.minLeadHours * 3_600_000);
    expect(window.latest.getTime() - now.getTime()).toBe(COHORT_RULES.maxLeadDays * 86_400_000);
  });

  it("treats ranges as half-open", () => {
    const a = new Date("2026-12-12T10:00:00Z");
    const b = new Date("2026-12-12T11:00:00Z");
    const c = new Date("2026-12-12T12:00:00Z");
    expect(rangesOverlap(a, b, b, c)).toBe(false);
    expect(rangesOverlap(a, c, b, c)).toBe(true);
  });

  it("makes readable class codes", () => {
    expect(generateCohortCode()).toMatch(/^GRP-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  });
});

describe("commission by booking type", () => {
  it("keeps the 1-on-1 default and applies the group rate when asked", () => {
    expect(COMMISSION_PERCENT).toBe(15);
    expect(COHORT_COMMISSION_PERCENT).toBe(25);
    expect(commissionFor(300)).toBe(45);
    expect(commissionFor(300, COHORT_COMMISSION_PERCENT)).toBe(75);
    expect(completionSplit(299, 25)).toEqual({ amount: 299, commission: 74, tutorPayout: 225 });
  });

  it("rejects an out-of-range percent", () => {
    expect(() => commissionFor(300, 101)).toThrow();
    expect(() => commissionFor(300, 12.5)).toThrow();
  });
});

describe("create cohort validation", () => {
  const valid = {
    courseId: "course_1",
    title: "EEE 201 midterm rescue",
    date: "2026-12-14",
    startTime: "19:30",
    durationMinutes: "120",
    seatPrice: "300",
    capacity: "12",
  };

  it("accepts a normal class and coerces numbers", () => {
    const parsed = createCohortSchema.parse(valid);
    expect(parsed.durationMinutes).toBe(120);
    expect(parsed.capacity).toBe(12);
    expect(parsed.description).toBeUndefined();
  });

  it("rejects a phone number or email in the title or description", () => {
    for (const extra of [
      { title: "Midterm help 01712345678" },
      { description: "Write to rafi@gmail.com first" },
    ]) {
      expect(createCohortSchema.safeParse({ ...valid, ...extra }).success).toBe(false);
    }
  });

  it("rejects capacity, price, time and length outside the rules", () => {
    expect(createCohortSchema.safeParse({ ...valid, capacity: "2" }).success).toBe(false);
    expect(createCohortSchema.safeParse({ ...valid, capacity: "31" }).success).toBe(false);
    expect(createCohortSchema.safeParse({ ...valid, seatPrice: "99" }).success).toBe(false);
    expect(createCohortSchema.safeParse({ ...valid, seatPrice: "300.5" }).success).toBe(false);
    expect(createCohortSchema.safeParse({ ...valid, startTime: "19:15" }).success).toBe(false);
    expect(createCohortSchema.safeParse({ ...valid, durationMinutes: "45" }).success).toBe(false);
  });
});

describe("seat price ladder", () => {
  it("rounds the step up to ৳5 with a ৳5 floor", () => {
    expect(seatPriceStepFor(300)).toBe(10); // 3% = 9 → 10
    expect(seatPriceStepFor(100)).toBe(5); // 3% = 3 → 5
    expect(seatPriceStepFor(500)).toBe(15); // 3% = 15
    expect(seatPriceStepFor(2000)).toBe(60);
  });

  it("charges the base for the first seats, then steps up", () => {
    const ladder = { basePrice: 300, step: 10, baseSeats: COHORT_RULES.baseSeats };
    expect([1, 2, 3, 4, 5, 10].map((n) => seatPriceAt({ ...ladder, seatNumber: n }))).toEqual([
      300, 300, 300, 310, 320, 370,
    ]);
    // 3×300 + 310+320+…+370 = 900 + 2380
    expect(fullClassGross({ ...ladder, capacity: 10 })).toBe(3280);
  });

  it("defaults to 3 base seats and a maximum of 10", () => {
    expect(COHORT_RULES.baseSeats).toBe(3);
    expect(COHORT_RULES.defaultMaxSeats).toBe(10);
  });
});
