/**
 * Pure helpers for the student dashboard (D050). Splits bookings into what
 * needs attention now and what is history, and names each status in plain words.
 */
export type DashboardBookingStatus =
  | "PENDING_PAYMENT"
  | "PAYMENT_SUBMITTED"
  | "CONFIRMED"
  | "COMPLETION_PENDING"
  | "COMPLETED"
  | "DISPUTED"
  | "CANCELLED"
  | "EXPIRED";

export type StatusTone = "neutral" | "brand" | "highlight" | "warning";

export const BOOKING_STATUS_LABEL: Record<DashboardBookingStatus, string> = {
  PENDING_PAYMENT: "Waiting for payment",
  PAYMENT_SUBMITTED: "Payment in review",
  CONFIRMED: "Confirmed",
  COMPLETION_PENDING: "Done? Confirm it",
  COMPLETED: "Completed",
  DISPUTED: "We're looking into it",
  CANCELLED: "Cancelled",
  EXPIRED: "Hold ended",
};

export const BOOKING_STATUS_TONE: Record<DashboardBookingStatus, StatusTone> = {
  PENDING_PAYMENT: "warning",
  PAYMENT_SUBMITTED: "highlight",
  CONFIRMED: "brand",
  COMPLETION_PENDING: "highlight",
  COMPLETED: "neutral",
  DISPUTED: "warning",
  CANCELLED: "neutral",
  EXPIRED: "neutral",
};

/** Statuses that still need the student (or are still going to happen). */
const OPEN_STATUSES = new Set<DashboardBookingStatus>([
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "COMPLETION_PENDING",
  "DISPUTED",
]);

type Row = { status: string; startAt: Date; endAt: Date; holdExpiresAt?: Date | null };

/** The status to show: a hold whose time ran out reads "Hold ended" right away. */
export function effectiveStatus(row: Row, now: Date): string {
  if (row.status === "PENDING_PAYMENT" && row.holdExpiresAt != null && row.holdExpiresAt <= now) {
    return "EXPIRED";
  }
  return row.status;
}

/**
 * Upcoming: open bookings, soonest first. A hold that has already run out is
 * history even if the expiry job hasn't flipped its status yet.
 */
export function splitStudentBookings<T extends Row>(rows: readonly T[], now: Date) {
  const upcoming: T[] = [];
  const past: T[] = [];
  for (const row of rows) {
    const status = effectiveStatus(row, now) as DashboardBookingStatus;
    if (OPEN_STATUSES.has(status)) upcoming.push(row);
    else past.push(row);
  }
  upcoming.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  past.sort((a, b) => b.startAt.getTime() - a.startAt.getTime());
  return { upcoming, past };
}

export const BOOKING_PROGRESS_STEPS = ["Held", "Paid", "Confirmed", "Done"] as const;

/**
 * Where a booking is on the happy path, for the progress bar on the booking
 * page: the index of the current step, steps.length when everything is done,
 * or null when the booking left the happy path (cancelled, expired, disputed).
 */
export function bookingProgressStep(status: string): number | null {
  switch (status) {
    case "PENDING_PAYMENT":
      return 0;
    case "PAYMENT_SUBMITTED":
      return 1;
    case "CONFIRMED":
      return 2;
    case "COMPLETION_PENDING":
      return 3;
    case "COMPLETED":
      return BOOKING_PROGRESS_STEPS.length;
    default:
      return null;
  }
}
