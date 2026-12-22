/**
 * Pure helpers for the dashboards (D050, D089). Sorts bookings into what needs
 * doing, what is coming and what is history, and names each status in plain words.
 */
import { DateTime } from "luxon";
import { TIMEZONE } from "@/config/booking";
import { JOIN_WINDOW_EARLY_MINUTES } from "@/lib/no-show";
import { dhakaDateLabel } from "@/lib/slots";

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
  COMPLETION_PENDING: "Awaiting confirmation",
  COMPLETED: "Completed",
  DISPUTED: "Under review",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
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

export type DashboardSide = "student" | "tutor";

export type DashboardRow = Row & {
  studentConfirmedAt: Date | null;
  tutorConfirmedAt: Date | null;
};

export type TodoKind = "pay" | "confirm" | "disputed";

const TODO_ORDER: Record<TodoKind, number> = { pay: 0, confirm: 1, disputed: 2 };

/**
 * Sorts one person's bookings for their dashboard. Each booking lands in exactly
 * one place: the next session, something to do, coming up, or history.
 */
export function sortDashboard<T extends DashboardRow>(rows: readonly T[], side: DashboardSide, now: Date) {
  const todo: { kind: TodoKind; row: T }[] = [];
  const open: T[] = [];
  const ended: T[] = [];

  for (const row of rows) {
    const status = effectiveStatus(row, now);
    const over = row.endAt <= now;
    const live = status === "CONFIRMED" || status === "COMPLETION_PENDING";

    if (status === "DISPUTED") todo.push({ kind: "disputed", row });
    else if (status === "PENDING_PAYMENT") {
      if (side === "student") todo.push({ kind: "pay", row });
      else open.push(row);
    } else if (live && over) {
      const mine = side === "student" ? row.studentConfirmedAt : row.tutorConfirmedAt;
      if (mine) ended.push(row);
      else todo.push({ kind: "confirm", row });
    } else if ((live || status === "PAYMENT_SUBMITTED") && !over) open.push(row);
    else ended.push(row);
  }

  open.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  ended.sort((a, b) => b.startAt.getTime() - a.startAt.getTime());
  todo.sort(
    (a, b) => TODO_ORDER[a.kind] - TODO_ORDER[b.kind] || a.row.startAt.getTime() - b.row.startAt.getTime(),
  );

  const next = open.find((row) => row.status === "CONFIRMED" || row.status === "COMPLETION_PENDING") ?? null;
  return { next, todo, upcoming: open.filter((row) => row !== next), ended };
}

/** The seats of one group class become one entry; 1-on-1 sessions stay alone. */
export function groupByClass<T extends { id: string; cohortId: string | null }>(rows: readonly T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = row.cohortId ?? row.id;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.values()];
}

const SEAT_RANK = [
  "CONFIRMED",
  "COMPLETION_PENDING",
  "DISPUTED",
  "COMPLETED",
  "PAYMENT_SUBMITTED",
  "PENDING_PAYMENT",
  "CANCELLED",
  "EXPIRED",
];

/** The seat that speaks for a group class: the one furthest along. */
export function leadSeat<T extends Row>(group: readonly T[], now: Date): T {
  const rank = (row: T) => SEAT_RANK.indexOf(effectiveStatus(row, now));
  return [...group].sort((a, b) => rank(a) - rank(b))[0]!;
}

/**
 * A dropped seat (cancelled or lapsed) is not a past class for the tutor while
 * the class still has other seats, or has not happened yet.
 */
export function pastForTutor<T extends Row & { cohortId: string | null }>(
  ended: readonly T[],
  all: readonly T[],
  now: Date,
): T[] {
  const dropped = (row: T) => ["CANCELLED", "EXPIRED"].includes(effectiveStatus(row, now));
  const alive = new Set(all.filter((row) => !dropped(row)).map((row) => row.cohortId));
  return ended.filter(
    (row) => !row.cohortId || !dropped(row) || (!alive.has(row.cohortId) && row.endAt <= now),
  );
}

/** The same window in which a Join click counts as turning up (D074). */
export function canJoinNow(startAt: Date, endAt: Date, now: Date): boolean {
  return now.getTime() >= startAt.getTime() - JOIN_WINDOW_EARLY_MINUTES * 60_000 && now < endAt;
}

/** "Today", "Tomorrow" or the date, by the calendar in Dhaka. */
export function dayLabel(date: Date, now: Date): string {
  const day = (value: Date) => DateTime.fromJSDate(value, { zone: TIMEZONE }).startOf("day");
  const days = Math.round(day(date).diff(day(now), "days").days);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return dhakaDateLabel(date);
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
