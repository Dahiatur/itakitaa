import { describe, expect, it } from "vitest";
import {
  dhakaDateKey,
  dhakaTimeLabel,
  generateSlots,
  groupSlotsForDisplay,
  type AvailabilityWindowLike,
} from "@/lib/slots";

const MONDAY_9_TO_12: AvailabilityWindowLike = {
  dayOfWeek: 1,
  startMinute: 9 * 60,
  endMinute: 12 * 60,
};

function utcIsos(slots: Array<{ startAt: Date }>): string[] {
  return slots.map((slot) => slot.startAt.toISOString());
}

describe("generateSlots", () => {
  it("generates 60-minute sessions on the hour in UTC", () => {
    // 06:00 Monday in Dhaka.
    const now = new Date("2026-10-19T00:00:00.000Z");
    const slots = generateSlots({
      now,
      windows: [MONDAY_9_TO_12],
      horizonDays: 1,
    });

    expect(utcIsos(slots)).toEqual([
      "2026-10-19T03:00:00.000Z",
      "2026-10-19T04:00:00.000Z",
      "2026-10-19T05:00:00.000Z",
    ]);

    for (const slot of slots) {
      expect(slot.endAt.getTime() - slot.startAt.getTime()).toBe(60 * 60_000);
    }
  });

  it("only starts on the Dhaka wall-clock hour, even in :30 windows", () => {
    const now = new Date("2026-10-19T00:00:00.000Z");
    const slots = generateSlots({
      now,
      windows: [{ dayOfWeek: 1, startMinute: 9 * 60 + 30, endMinute: 12 * 60 + 30 }],
      horizonDays: 1,
    });

    expect(utcIsos(slots)).toEqual([
      "2026-10-19T04:00:00.000Z",
      "2026-10-19T05:00:00.000Z",
    ]);
  });

  it("returns nothing when the window is on a day outside the horizon", () => {
    const now = new Date("2026-10-19T00:00:00.000Z"); // Monday 06:00 Dhaka
    const slots = generateSlots({
      now,
      windows: [{ dayOfWeek: 2, startMinute: 9 * 60, endMinute: 12 * 60 }],
      horizonDays: 1,
    });

    expect(slots).toEqual([]);
  });

  it("maps Sunday = 0 and handles the Dhaka midnight boundary", () => {
    // Sunday 18:00 UTC is Monday 00:00 in Dhaka.
    const now = new Date("2026-10-18T18:00:00.000Z");
    const slots = generateSlots({
      now,
      windows: [{ dayOfWeek: 1, startMinute: 0, endMinute: 3 * 60 }],
      horizonDays: 1,
    });

    // 00:00 and 01:00 are inside the window but before the 2-hour lead.
    expect(utcIsos(slots)).toEqual(["2026-10-18T20:00:00.000Z"]);
    expect(dhakaTimeLabel(slots[0].startAt)).toBe("2:00 AM");
  });

  it("treats the 2-hour lead boundary as inclusive", () => {
    const now = new Date("2026-10-19T00:00:00.000Z"); // 06:00 Dhaka
    const atBoundary = generateSlots({
      now,
      windows: [{ dayOfWeek: 1, startMinute: 8 * 60, endMinute: 10 * 60 }],
      horizonDays: 1,
    });
    const tooEarly = generateSlots({
      now,
      windows: [{ dayOfWeek: 1, startMinute: 7 * 60, endMinute: 10 * 60 }],
      horizonDays: 1,
    });

    expect(utcIsos(atBoundary)).toEqual([
      "2026-10-19T02:00:00.000Z",
      "2026-10-19T03:00:00.000Z",
    ]);
    expect(utcIsos(tooEarly)).toEqual(utcIsos(atBoundary));
  });

  it("stops exactly at the 30-day horizon", () => {
    const now = new Date("2026-10-20T00:00:00.000Z"); // Tuesday 06:00 Dhaka
    // Thursday 05:00–08:00 Dhaka. The final Thursday is 2026-11-19.
    const slots = generateSlots({
      now,
      windows: [{ dayOfWeek: 4, startMinute: 5 * 60, endMinute: 8 * 60 }],
      horizonDays: 30,
    });

    const starts = utcIsos(slots);
    expect(starts).toContain("2026-11-19T00:00:00.000Z"); // 06:00 Dhaka
    expect(starts).not.toContain("2026-11-19T01:00:00.000Z"); // 07:00 Dhaka
    expect(starts).toContain("2026-10-21T23:00:00.000Z"); // first Thursday 05:00

    const latest = now.getTime() + 30 * 24 * 60 * 60_000;
    for (const slot of slots) {
      expect(slot.startAt.getTime()).toBeLessThanOrEqual(latest);
      expect(slot.startAt.getTime()).toBeGreaterThanOrEqual(
        now.getTime() + 2 * 60 * 60_000,
      );
    }
  });

  it("excludes slots that overlap a busy booking, but not adjacent ones", () => {
    const now = new Date("2026-10-19T00:00:00.000Z");

    const overlapping = generateSlots({
      now,
      windows: [MONDAY_9_TO_12],
      busy: [
        {
          startAt: new Date("2026-10-19T04:30:00.000Z"), // 10:30 Dhaka
          endAt: new Date("2026-10-19T05:30:00.000Z"), // 11:30 Dhaka
        },
      ],
      horizonDays: 1,
    });
    expect(utcIsos(overlapping)).toEqual(["2026-10-19T03:00:00.000Z"]);

    const adjacent = generateSlots({
      now,
      windows: [MONDAY_9_TO_12],
      busy: [
        {
          startAt: new Date("2026-10-19T05:00:00.000Z"), // 11:00 Dhaka
          endAt: new Date("2026-10-19T06:00:00.000Z"), // 12:00 Dhaka
        },
      ],
      horizonDays: 1,
    });
    expect(utcIsos(adjacent)).toEqual([
      "2026-10-19T03:00:00.000Z",
      "2026-10-19T04:00:00.000Z",
    ]);
  });

  it("never duplicates slots from overlapping or repeated windows", () => {
    const now = new Date("2026-10-19T00:00:00.000Z");
    const slots = generateSlots({
      now,
      windows: [
        MONDAY_9_TO_12,
        MONDAY_9_TO_12,
        { dayOfWeek: 1, startMinute: 10 * 60, endMinute: 12 * 60 },
      ],
      horizonDays: 1,
    });

    expect(utcIsos(slots)).toEqual([
      "2026-10-19T03:00:00.000Z",
      "2026-10-19T04:00:00.000Z",
      "2026-10-19T05:00:00.000Z",
    ]);
  });

  it("ignores windows shorter than one session and malformed windows", () => {
    const now = new Date("2026-10-19T00:00:00.000Z");
    const slots = generateSlots({
      now,
      windows: [
        { dayOfWeek: 1, startMinute: 9 * 60, endMinute: 9 * 60 + 30 },
        { dayOfWeek: 9, startMinute: 9 * 60, endMinute: 12 * 60 },
        { dayOfWeek: 1, startMinute: 11 * 60, endMinute: 10 * 60 },
      ],
      horizonDays: 1,
    });

    expect(slots).toEqual([]);
  });
});

describe("Dhaka display helpers", () => {
  it("keys and labels use Asia/Dhaka, not the server timezone", () => {
    const slot = new Date("2026-10-18T18:00:00.000Z"); // Monday 00:00 Dhaka
    expect(dhakaDateKey(slot)).toBe("2026-10-19");
    expect(dhakaTimeLabel(slot)).toBe("12:00 AM");
  });

  it("groups slots by Dhaka date with server-computed labels", () => {
    const slots = generateSlots({
      now: new Date("2026-10-19T00:00:00.000Z"),
      windows: [MONDAY_9_TO_12],
      horizonDays: 1,
    });

    const groups = groupSlotsForDisplay(slots);
    expect(groups).toHaveLength(1);
    expect(groups[0].dateKey).toBe("2026-10-19");
    expect(groups[0].slots.map((slot) => slot.timeLabel)).toEqual([
      "9:00 AM",
      "10:00 AM",
      "11:00 AM",
    ]);
  });
});
