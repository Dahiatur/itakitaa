import { describe, expect, it } from "vitest";
import {
  autoReleaseAt,
  canConfirmCompletion,
  isAutoReleaseDue,
  reminderWindow,
} from "@/lib/completion";
import { openDisputeSchema } from "@/lib/validation/completion";

const now = new Date("2026-11-02T06:00:00.000Z");

function hoursFromNow(hours: number): Date {
  return new Date(now.getTime() + hours * 3_600_000);
}

describe("completion timing", () => {
  it("sends the 24h reminder inside the right window", () => {
    expect(reminderWindow(hoursFromNow(25), now)).toBeNull();
    expect(reminderWindow(hoursFromNow(24), now)).toBe("REMINDER_24H");
    expect(reminderWindow(hoursFromNow(3), now)).toBe("REMINDER_24H");
  });

  it("sends the 2h reminder inside the right window", () => {
    expect(reminderWindow(hoursFromNow(2), now)).toBe("REMINDER_2H");
    expect(reminderWindow(hoursFromNow(1), now)).toBe("REMINDER_2H");
    expect(reminderWindow(now, now)).toBeNull();
    expect(reminderWindow(hoursFromNow(-1), now)).toBeNull();
  });

  it("auto-releases exactly 12 hours after the end", () => {
    const endAt = hoursFromNow(-1);
    expect(autoReleaseAt(endAt).toISOString()).toBe(
      hoursFromNow(11).toISOString(),
    );
    expect(isAutoReleaseDue(endAt, now)).toBe(false);
    expect(
      isAutoReleaseDue(endAt, new Date(autoReleaseAt(endAt).getTime() - 1)),
    ).toBe(false);
    expect(isAutoReleaseDue(endAt, autoReleaseAt(endAt))).toBe(true);
  });

  it("only opens confirmation after the session ends", () => {
    expect(
      canConfirmCompletion("CONFIRMED", hoursFromNow(1), now),
    ).toBe(false);
    expect(
      canConfirmCompletion("CONFIRMED", hoursFromNow(-1), now),
    ).toBe(true);
    expect(
      canConfirmCompletion("COMPLETION_PENDING", hoursFromNow(-1), now),
    ).toBe(true);
    expect(
      canConfirmCompletion("DISPUTED", hoursFromNow(-1), now),
    ).toBe(false);
    expect(
      canConfirmCompletion("COMPLETED", hoursFromNow(-1), now),
    ).toBe(false);
  });
});

describe("dispute validation", () => {
  it("requires a reason and a useful note", () => {
    const missing = openDisputeSchema.safeParse({
      reason: "TUTOR_NO_SHOW",
      details: "short",
    });
    expect(missing.success).toBe(false);

    const valid = openDisputeSchema.safeParse({
      reason: "TUTOR_NO_SHOW",
      details: "The tutor never joined the Meet call.",
    });
    expect(valid.success).toBe(true);
  });
});
