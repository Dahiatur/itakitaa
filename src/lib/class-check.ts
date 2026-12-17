import type { BookingStatus } from "@prisma/client";
import { autoReleaseAt } from "@/lib/completion";
import { JOIN_WINDOW_EARLY_MINUTES } from "@/lib/no-show";

/**
 * Manual class check (D074). Until classes run from a company Meet account,
 * the platform only sees Join-button clicks, so a finished class is settled
 * like this:
 *
 * - the student is asked "Did the class happen?" (app, email, SMS when on);
 * - silence for 12 hours counts as yes and the tutor is paid, as before;
 * - except when the tutor never clicked Join during the class: then the
 *   payout waits until the student says yes or the team checks it.
 */

/** Shortest reason an admin gives for releasing a held class. */
export const CLASS_CHECK_NOTE_MIN_LENGTH = 10;

/** A Join click counts from 15 minutes before the start until the end. */
export function tutorJoinedDuringClass(
  clicks: readonly Date[],
  startAt: Date,
  endAt: Date,
): boolean {
  const from = startAt.getTime() - JOIN_WINDOW_EARLY_MINUTES * 60_000;
  const to = endAt.getTime();
  return clicks.some((c) => c.getTime() >= from && c.getTime() <= to);
}

export type AutoReleaseDecision = "RELEASE" | "HOLD";

export function autoReleaseDecision(input: {
  studentConfirmed: boolean;
  tutorJoined: boolean;
}): AutoReleaseDecision {
  return input.studentConfirmed || input.tutorJoined ? "RELEASE" : "HOLD";
}

/**
 * A class still waiting after its 12-hour release time was held by the rule
 * above (released classes are COMPLETED by then) and needs the team.
 */
export function isHeldForCheck(
  booking: { status: BookingStatus; endAt: Date; disputedAt: Date | null },
  now: Date,
): boolean {
  return (
    booking.status === "COMPLETION_PENDING" &&
    !booking.disputedAt &&
    autoReleaseAt(booking.endAt).getTime() <= now.getTime()
  );
}

function ascii(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

/** One SMS segment where possible, plain ASCII so it isn't billed as Unicode. */
export function classCheckSmsText(input: {
  courseName: string;
  tutorName: string;
  url: string;
}): string {
  const full = ascii(input.courseName) || "your";
  const course = full.length > 30 ? `${full.slice(0, 28)}..` : full;
  const tutor = ascii(input.tutorName).split(" ")[0];
  return `itakitaa: Did your ${course} class${tutor ? ` with ${tutor}` : ""} happen? Tell us here: ${input.url} No answer in 12 hours counts as yes.`;
}
