import { describe, expect, it } from "vitest";
import {
  bookingProgressStep,
  canJoinNow,
  dayLabel,
  effectiveStatus,
  groupByClass,
  leadSeat,
  pastForTutor,
  sortDashboard,
} from "@/lib/dashboard";

const now = new Date("2026-12-10T10:00:00Z");
const at = (h: number) => new Date(now.getTime() + h * 3_600_000);
const row = (id: string, status: string, startH: number, extra: Record<string, unknown> = {}) => ({
  id,
  status,
  startAt: at(startH),
  endAt: at(startH + 1),
  holdExpiresAt: null as Date | null,
  cohortId: null as string | null,
  studentConfirmedAt: null as Date | null,
  tutorConfirmedAt: null as Date | null,
  ...extra,
});
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe("sortDashboard", () => {
  it("picks the soonest confirmed session as next and keeps the rest in order", () => {
    const view = sortDashboard(
      [row("later", "CONFIRMED", 48), row("review", "PAYMENT_SUBMITTED", 2), row("soon", "CONFIRMED", 5)],
      "student",
      now,
    );
    expect(view.next?.id).toBe("soon");
    expect(ids(view.upcoming)).toEqual(["review", "later"]);
    expect(view.todo).toEqual([]);
  });

  it("keeps a session in progress as next", () => {
    const view = sortDashboard([row("live", "CONFIRMED", -0.5), row("later", "CONFIRMED", 5)], "tutor", now);
    expect(view.next?.id).toBe("live");
  });

  it("asks each side to confirm an ended session until that side has", () => {
    const rows = [row("ended", "CONFIRMED", -3, { studentConfirmedAt: at(-1) })];
    const tutor = sortDashboard(rows, "tutor", now);
    expect(tutor.todo.map((t) => [t.kind, t.row.id])).toEqual([["confirm", "ended"]]);
    const student = sortDashboard(rows, "student", now);
    expect(student.todo).toEqual([]);
    expect(ids(student.ended)).toEqual(["ended"]);
    expect(student.next).toBeNull();
  });

  it("asks only the student to pay, and drops a lapsed hold into history", () => {
    const rows = [
      row("live", "PENDING_PAYMENT", 24, { holdExpiresAt: at(0.1) }),
      row("lapsed", "PENDING_PAYMENT", 24, { holdExpiresAt: at(-0.1) }),
    ];
    const student = sortDashboard(rows, "student", now);
    expect(student.todo.map((t) => [t.kind, t.row.id])).toEqual([["pay", "live"]]);
    expect(ids(student.ended)).toEqual(["lapsed"]);
    const tutor = sortDashboard(rows, "tutor", now);
    expect(tutor.todo).toEqual([]);
    expect(ids(tutor.upcoming)).toEqual(["live"]);
    expect(effectiveStatus(student.ended[0]!, now)).toBe("EXPIRED");
  });

  it("lists a dispute for both sides and history newest first", () => {
    const view = sortDashboard(
      [row("done", "COMPLETED", -48), row("fight", "DISPUTED", -5), row("cancelled", "CANCELLED", -2)],
      "tutor",
      now,
    );
    expect(view.todo.map((t) => [t.kind, t.row.id])).toEqual([["disputed", "fight"]]);
    expect(ids(view.ended)).toEqual(["cancelled", "done"]);
  });
});

describe("groupByClass", () => {
  it("collapses the seats of one group class and leaves 1-on-1 sessions alone", () => {
    const groups = groupByClass([
      row("a", "CONFIRMED", 1, { cohortId: "c1" }),
      row("solo", "CONFIRMED", 2),
      row("b", "CONFIRMED", 1, { cohortId: "c1" }),
    ]);
    expect(groups.map(ids)).toEqual([["a", "b"], ["solo"]]);
  });
});

describe("canJoinNow", () => {
  it("opens 15 minutes before the start and closes at the end", () => {
    expect(canJoinNow(at(0.3), at(1.3), now)).toBe(false);
    expect(canJoinNow(at(0.25), at(1.25), now)).toBe(true);
    expect(canJoinNow(at(-1), at(0), now)).toBe(false);
  });
});

describe("dayLabel", () => {
  it("counts calendar days in Dhaka, not hours", () => {
    const lateEvening = new Date("2026-12-10T17:30:00Z"); // 11:30 PM in Dhaka
    expect(dayLabel(new Date("2026-12-10T17:45:00Z"), lateEvening)).toBe("Today");
    expect(dayLabel(new Date("2026-12-10T18:30:00Z"), lateEvening)).toBe("Tomorrow");
    expect(dayLabel(new Date("2026-12-13T05:00:00Z"), lateEvening)).toBe("Sun, 13 Dec");
  });
});

describe("a group class with mixed seats", () => {
  const paid = row("paid", "CONFIRMED", 24, { cohortId: "c1" });
  const unpaid = row("unpaid", "PENDING_PAYMENT", 24, { cohortId: "c1", holdExpiresAt: at(0.1) });
  const lapsed = row("lapsed", "PENDING_PAYMENT", 24, { cohortId: "c1", holdExpiresAt: at(-0.1) });
  const done = row("done", "COMPLETED", -24, { cohortId: "c2" });
  const dropped = row("dropped", "CANCELLED", -24, { cohortId: "c2" });
  const solo = row("solo", "CANCELLED", 24);

  it("is led by a paid seat, never by an unpaid or dead one", () => {
    expect(leadSeat([lapsed, unpaid, paid], now).id).toBe("paid");
    expect(leadSeat([dropped, done], now).id).toBe("done");
  });

  it("keeps a dropped seat out of the tutor's past sessions", () => {
    const all = [paid, lapsed, done, dropped, solo];
    expect(ids(pastForTutor([lapsed, done, dropped, solo], all, now))).toEqual(["done", "solo"]);
    // A class still to come is not history, even with every seat gone.
    expect(pastForTutor([lapsed], [lapsed], now)).toEqual([]);
  });
});

describe("bookingProgressStep", () => {
  it("follows the happy path and drops off it for cancelled, expired or disputed", async () => {
    const { bookingProgressStep } = await import("@/lib/dashboard");
    expect(["PENDING_PAYMENT", "PAYMENT_SUBMITTED", "CONFIRMED", "COMPLETION_PENDING", "COMPLETED"].map(bookingProgressStep)).toEqual([0, 1, 2, 3, 4]);
    expect(["CANCELLED", "EXPIRED", "DISPUTED"].map(bookingProgressStep)).toEqual([null, null, null]);
  });
});
