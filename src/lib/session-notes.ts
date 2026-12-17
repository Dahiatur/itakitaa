import type { BookingStatus } from "@prisma/client";
import { NOTE_EDIT_DAYS } from "@/config/notes";

/**
 * Who can write a session note, and when (D069). Pure, so it can be tested
 * without a database.
 */

/** A session that took place (or is being checked) can have a note. */
const NOTE_STATUSES: readonly BookingStatus[] = [
  "CONFIRMED",
  "COMPLETION_PENDING",
  "COMPLETED",
  "DISPUTED",
];

export type NoteWindow =
  | { open: true; closesAt: Date }
  | { open: false; reason: "NOT_YET" | "CLOSED" | "NOT_HELD"; message: string };

export function noteWindow(input: {
  status: BookingStatus;
  endAt: Date;
  now: Date;
}): NoteWindow {
  if (!NOTE_STATUSES.includes(input.status)) {
    return {
      open: false,
      reason: "NOT_HELD",
      message: "Notes are only for sessions that took place.",
    };
  }
  if (input.endAt.getTime() > input.now.getTime()) {
    return {
      open: false,
      reason: "NOT_YET",
      message: "You can write notes once the session has ended.",
    };
  }
  const closesAt = new Date(input.endAt.getTime() + NOTE_EDIT_DAYS * 86_400_000);
  if (input.now.getTime() > closesAt.getTime()) {
    return {
      open: false,
      reason: "CLOSED",
      message: `Notes can be written or changed for ${NOTE_EDIT_DAYS} days after a session.`,
    };
  }
  return { open: true, closesAt };
}

/** Seats in a group class that should receive a copy of the class note. */
export function isSeatForClassNote(status: BookingStatus): boolean {
  return NOTE_STATUSES.includes(status);
}
