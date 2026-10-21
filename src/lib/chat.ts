import type { BookingStatus } from "@prisma/client";
import { CHAT_READ_ONLY_DAYS } from "@/config/chat";

/** Terminal states close the composer but keep the transcript readable. */
export const CHAT_TERMINAL_STATUSES = [
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
] as const;

export type ChatAccess = {
  /** Participants can read the transcript. */
  readable: boolean;
  /** Participants can send new messages. */
  writable: boolean;
  /** Set only when a terminal booking's seven-day window has ended. */
  closedAt: Date | null;
};

export type ChatBookingTiming = {
  status: BookingStatus;
  endAt: Date;
  completedAt?: Date | null;
  cancelledAt?: Date | null;
};

function terminalDate(booking: ChatBookingTiming): Date | null {
  if (booking.status === "COMPLETED") {
    return booking.completedAt ?? booking.endAt;
  }
  if (booking.status === "CANCELLED" || booking.status === "EXPIRED") {
    return booking.cancelledAt ?? booking.endAt;
  }
  return null;
}

/**
 * Chat is available from PENDING_PAYMENT onward. After a terminal state the
 * transcript is read-only for seven days, then participants lose access.
 */
export function getChatAccess(
  booking: ChatBookingTiming,
  now: Date,
): ChatAccess {
  const terminalAt = terminalDate(booking);
  if (!terminalAt) {
    return { readable: true, writable: true, closedAt: null };
  }

  const closedAt = new Date(
    terminalAt.getTime() + CHAT_READ_ONLY_DAYS * 24 * 60 * 60 * 1000,
  );

  return {
    readable: now.getTime() < closedAt.getTime(),
    writable: false,
    closedAt,
  };
}

export function chatChannelName(bookingId: string): string {
  return `private-booking-${bookingId}`;
}
