import { describe, expect, it } from "vitest";
import {
  autoReleaseDecision,
  classCheckSmsText,
  isHeldForCheck,
  tutorJoinedDuringClass,
} from "@/lib/class-check";

const startAt = new Date("2026-12-20T12:00:00.000Z");
const endAt = new Date("2026-12-20T13:00:00.000Z");
const minutes = (n: number) => new Date(startAt.getTime() + n * 60_000);

describe("tutorJoinedDuringClass", () => {
  it("counts a click from 15 minutes before the start until the end", () => {
    expect(tutorJoinedDuringClass([minutes(-15)], startAt, endAt)).toBe(true);
    expect(tutorJoinedDuringClass([minutes(30)], startAt, endAt)).toBe(true);
    expect(tutorJoinedDuringClass([endAt], startAt, endAt)).toBe(true);
  });

  it("ignores clicks long before the class or after it ended", () => {
    expect(tutorJoinedDuringClass([minutes(-16)], startAt, endAt)).toBe(false);
    expect(tutorJoinedDuringClass([minutes(61)], startAt, endAt)).toBe(false);
    expect(tutorJoinedDuringClass([], startAt, endAt)).toBe(false);
  });
});

describe("autoReleaseDecision", () => {
  it("releases on silence when the tutor clicked Join", () => {
    expect(autoReleaseDecision({ studentConfirmed: false, tutorJoined: true })).toBe("RELEASE");
  });

  it("releases when the student said the class happened, even without a tutor click", () => {
    expect(autoReleaseDecision({ studentConfirmed: true, tutorJoined: false })).toBe("RELEASE");
  });

  it("holds for the team when the student is silent and the tutor never clicked Join", () => {
    expect(autoReleaseDecision({ studentConfirmed: false, tutorJoined: false })).toBe("HOLD");
  });
});

describe("isHeldForCheck", () => {
  const twelveHoursAfter = new Date(endAt.getTime() + 12 * 3_600_000);

  it("is a waiting class past its 12-hour release time", () => {
    expect(isHeldForCheck({ status: "COMPLETION_PENDING", endAt, disputedAt: null }, twelveHoursAfter)).toBe(true);
  });

  it("is not held before the release time, once disputed, or once complete", () => {
    expect(isHeldForCheck({ status: "COMPLETION_PENDING", endAt, disputedAt: null }, new Date(twelveHoursAfter.getTime() - 1))).toBe(false);
    expect(isHeldForCheck({ status: "COMPLETION_PENDING", endAt, disputedAt: endAt }, twelveHoursAfter)).toBe(false);
    expect(isHeldForCheck({ status: "COMPLETED", endAt, disputedAt: null }, twelveHoursAfter)).toBe(false);
  });
});

describe("classCheckSmsText", () => {
  it("asks the question in plain ASCII with the booking link", () => {
    const text = classCheckSmsText({
      courseName: "EEE 201 Circuits",
      tutorName: "Rafi Ahmed",
      url: "https://itakitaa.com/bookings/abc",
    });
    expect(text).toBe(
      "itakitaa: Did your EEE 201 Circuits class with Rafi happen? Tell us here: https://itakitaa.com/bookings/abc No answer in 12 hours counts as yes.",
    );
    expect(/^[\x20-\x7e]+$/.test(text)).toBe(true);
  });
});
