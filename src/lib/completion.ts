import type { BookingStatus } from "@prisma/client";
import {
  AUTO_RELEASE_HOURS,
  REMINDER_24H_HOURS,
  REMINDER_2H_HOURS,
} from "@/config/completion";

/**
 * Pure completion timing helpers. Cron tasks pass their own `now` so the
 * boundaries can be tested without waiting for a clock.
 */

export type ReminderWindow = "REMINDER_24H" | "REMINDER_2H" | null;

export function autoReleaseAt(endAt: Date): Date {
  return new Date(endAt.getTime() + AUTO_RELEASE_HOURS * 60 * 60 * 1000);
}

export function isAutoReleaseDue(endAt: Date, now: Date): boolean {
  return autoReleaseAt(endAt).getTime() <= now.getTime();
}

/**
 * The 24-hour reminder covers (2h, 24h], and the 2-hour reminder covers
 * (0, 2h]. Once the start time has passed there is nothing to remind.
 */
export function reminderWindow(startAt: Date, now: Date): ReminderWindow {
  const hoursUntilStart = (startAt.getTime() - now.getTime()) / 3_600_000;

  if (hoursUntilStart <= 0) return null;
  if (hoursUntilStart <= REMINDER_2H_HOURS) return "REMINDER_2H";
  if (hoursUntilStart <= REMINDER_24H_HOURS) return "REMINDER_24H";
  return null;
}

/** A participant can confirm only after the session has ended. */
export function canConfirmCompletion(
  status: BookingStatus,
  endAt: Date,
  now: Date,
): boolean {
  return (
    (status === "CONFIRMED" || status === "COMPLETION_PENDING") &&
    endAt.getTime() <= now.getTime()
  );
}
