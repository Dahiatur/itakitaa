import { describe, expect, it } from "vitest";
import { effectiveStatus, splitStudentBookings } from "@/lib/dashboard";

const now = new Date("2026-12-10T10:00:00Z");
const at = (h: number) => new Date(now.getTime() + h * 3_600_000);
const row = (id: string, status: string, startH: number, hold?: number) => ({
  id,
  status,
  startAt: at(startH),
  endAt: at(startH + 1),
  holdExpiresAt: hold === undefined ? null : at(hold),
});

describe("splitStudentBookings", () => {
  it("puts open bookings up top, soonest first, and history newest first", () => {
    const { upcoming, past } = splitStudentBookings(
      [
        row("later", "CONFIRMED", 48),
        row("done", "COMPLETED", -48),
        row("soon", "PAYMENT_SUBMITTED", 5),
        row("cancelled", "CANCELLED", -2),
        row("confirm-me", "COMPLETION_PENDING", -3),
      ],
      now,
    );
    expect(upcoming.map((b) => b.id)).toEqual(["confirm-me", "soon", "later"]);
    expect(past.map((b) => b.id)).toEqual(["cancelled", "done"]);
  });

  it("treats a lapsed hold as history before the expiry job runs", () => {
    const { upcoming, past } = splitStudentBookings(
      [row("live", "PENDING_PAYMENT", 24, 0.1), row("lapsed", "PENDING_PAYMENT", 24, -0.1)],
      now,
    );
    expect(upcoming.map((b) => b.id)).toEqual(["live"]);
    expect(past.map((b) => b.id)).toEqual(["lapsed"]);
    expect(effectiveStatus(past[0]!, now)).toBe("EXPIRED");
    expect(effectiveStatus(upcoming[0]!, now)).toBe("PENDING_PAYMENT");
  });
});

describe("bookingProgressStep", () => {
  it("follows the happy path and drops off it for cancelled, expired or disputed", async () => {
    const { bookingProgressStep } = await import("@/lib/dashboard");
    expect(["PENDING_PAYMENT", "PAYMENT_SUBMITTED", "CONFIRMED", "COMPLETION_PENDING", "COMPLETED"].map(bookingProgressStep)).toEqual([0, 1, 2, 3, 4]);
    expect(["CANCELLED", "EXPIRED", "DISPUTED"].map(bookingProgressStep)).toEqual([null, null, null]);
  });
});
