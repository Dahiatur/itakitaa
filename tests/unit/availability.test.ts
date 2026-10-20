import { describe, expect, it } from "vitest";
import {
  availabilityMinuteOptions,
  findOverlappingWindow,
  formatMinuteLabel,
  validateWindowShape,
  windowsOverlap,
} from "@/lib/availability";

describe("weekly window validation", () => {
  it("accepts clean 30-minute windows of at least 60 minutes", () => {
    expect(
      validateWindowShape({ dayOfWeek: 1, startMinute: 540, endMinute: 660 }),
    ).toEqual({ ok: true });
    expect(
      validateWindowShape({ dayOfWeek: 6, startMinute: 0, endMinute: 1440 }),
    ).toEqual({ ok: true });
  });

  it("rejects windows shorter than one session", () => {
    const result = validateWindowShape({
      dayOfWeek: 1,
      startMinute: 540,
      endMinute: 570,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.endMinute).toContain("at least 60 minutes");
  });

  it("rejects non-30-minute steps", () => {
    expect(
      validateWindowShape({ dayOfWeek: 1, startMinute: 555, endMinute: 675 }).ok,
    ).toBe(false);
    expect(
      validateWindowShape({ dayOfWeek: 1, startMinute: 540, endMinute: 665 }).ok,
    ).toBe(false);
  });

  it("rejects an end time that is not after the start", () => {
    expect(
      validateWindowShape({ dayOfWeek: 1, startMinute: 600, endMinute: 600 }).ok,
    ).toBe(false);
    expect(
      validateWindowShape({ dayOfWeek: 1, startMinute: 660, endMinute: 540 }).ok,
    ).toBe(false);
  });

  it("rejects an impossible day or minute-of-day", () => {
    expect(
      validateWindowShape({ dayOfWeek: 7, startMinute: 540, endMinute: 660 }).ok,
    ).toBe(false);
    expect(
      validateWindowShape({ dayOfWeek: 1, startMinute: -30, endMinute: 660 }).ok,
    ).toBe(false);
    expect(
      validateWindowShape({ dayOfWeek: 1, startMinute: 540, endMinute: 1500 })
        .ok,
    ).toBe(false);
  });
});

describe("weekly window overlap", () => {
  it("flags overlapping windows on the same day", () => {
    expect(
      windowsOverlap(
        { dayOfWeek: 1, startMinute: 540, endMinute: 660 },
        { dayOfWeek: 1, startMinute: 600, endMinute: 720 },
      ),
    ).toBe(true);
  });

  it("allows back-to-back windows", () => {
    expect(
      windowsOverlap(
        { dayOfWeek: 1, startMinute: 540, endMinute: 600 },
        { dayOfWeek: 1, startMinute: 600, endMinute: 660 },
      ),
    ).toBe(false);
  });

  it("ignores the same times on a different day", () => {
    expect(
      windowsOverlap(
        { dayOfWeek: 1, startMinute: 540, endMinute: 660 },
        { dayOfWeek: 2, startMinute: 540, endMinute: 660 },
      ),
    ).toBe(false);
  });

  it("returns the conflicting window for a warm error message", () => {
    const existing = [
      { dayOfWeek: 1, startMinute: 540, endMinute: 660 },
      { dayOfWeek: 1, startMinute: 900, endMinute: 1020 },
    ];
    expect(
      findOverlappingWindow(
        { dayOfWeek: 1, startMinute: 600, endMinute: 720 },
        existing,
      ),
    ).toEqual(existing[0]);
    expect(
      findOverlappingWindow(
        { dayOfWeek: 1, startMinute: 720, endMinute: 900 },
        existing,
      ),
    ).toBeNull();
  });
});

describe("availability editor helpers", () => {
  it("formats minute-of-day labels", () => {
    expect(formatMinuteLabel(0)).toBe("12:00 AM");
    expect(formatMinuteLabel(540)).toBe("9:00 AM");
    expect(formatMinuteLabel(750)).toBe("12:30 PM");
    expect(formatMinuteLabel(1380)).toBe("11:00 PM");
    expect(formatMinuteLabel(1440)).toBe("Midnight");
  });

  it("offers 30-minute step options for start and end", () => {
    const starts = availabilityMinuteOptions("start");
    const ends = availabilityMinuteOptions("end");

    expect(starts).toHaveLength(48);
    expect(starts[0]).toBe(0);
    expect(starts[starts.length - 1]).toBe(1410);
    expect(ends).toHaveLength(48);
    expect(ends[0]).toBe(30);
    expect(ends[ends.length - 1]).toBe(1440);
    for (const minute of [...starts, ...ends]) {
      expect(minute % 30).toBe(0);
    }
  });
});
