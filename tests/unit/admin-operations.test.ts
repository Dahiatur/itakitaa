import { describe, expect, it } from "vitest";
import { paymentReviewTimer } from "@/lib/payment-review-timer";
import { bookingWhere, parseBookingFilters } from "@/server/services/admin-booking-queries";

describe("paymentReviewTimer", () => {
  const submittedAt = new Date("2026-12-11T00:00:00Z");
  const at = (h: number) => new Date(submittedAt.getTime() + h * 3_600_000);

  it("counts down the 12-hour window", () => {
    expect(paymentReviewTimer({ submittedAt, expiresAt: null, now: at(2) })).toMatchObject({
      state: "ok",
      label: "10h left",
    });
    expect(
      paymentReviewTimer({ submittedAt, expiresAt: null, now: new Date(at(10.5).getTime() + 60_000) }),
    ).toMatchObject({ state: "soon", label: "1h 29m left" });
    expect(paymentReviewTimer({ submittedAt, expiresAt: null, now: at(13) })).toMatchObject({
      state: "overdue",
      label: "Overdue by 1h",
      elapsed: 1,
    });
  });

  it("prefers the booking's stored deadline and needs a start", () => {
    expect(
      paymentReviewTimer({ submittedAt, expiresAt: at(1), now: at(0.5) })?.label,
    ).toBe("30m left");
    expect(paymentReviewTimer({ submittedAt: null, expiresAt: null })).toBeNull();
  });
});

describe("admin booking filters", () => {
  it("falls back to safe defaults for unknown values", () => {
    expect(
      parseBookingFilters({ view: "nope", kind: "x", status: "DROP", from: "2026-13-45", page: "-3" }),
    ).toEqual({ view: "upcoming", kind: "all", status: null, q: "", from: null, to: null, page: 1 });
  });

  it("builds Dhaka-day date bounds and type filters", () => {
    const filters = parseBookingFilters({ view: "all", kind: "group", from: "2026-12-11", to: "2026-12-11" });
    const where = bookingWhere(filters, new Date("2026-12-11T00:00:00Z"));
    expect(where).toEqual({
      AND: [
        { cohortId: { not: null } },
        { startAt: { gte: new Date("2026-12-10T18:00:00.000Z") } },
        { startAt: { lt: new Date("2026-12-11T18:00:00.000Z") } },
      ],
    });
  });

  it("needs action means a payment to check, a dispute, or a class held for a check", () => {
    const now = new Date("2026-12-17T12:00:00.000Z");
    expect(bookingWhere(parseBookingFilters({ view: "action" }), now)).toEqual({
      AND: [
        {
          OR: [
            { status: { in: ["PAYMENT_SUBMITTED", "DISPUTED"] } },
            {
              status: "COMPLETION_PENDING",
              disputedAt: null,
              endAt: { lte: new Date("2026-12-17T00:00:00.000Z") },
            },
          ],
        },
      ],
    });
  });
});
