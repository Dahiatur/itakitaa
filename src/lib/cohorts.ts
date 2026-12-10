import { randomBytes } from "crypto";
import { COHORT_RULES } from "@/config/cohorts";
import { isActiveBookingStatus, isHoldExpired } from "@/lib/booking";

/**
 * Pure group-class helpers (D049). No database access, so seat counting and
 * the fill rule can be unit tested.
 */

export type SeatBooking = {
  status: string;
  holdExpiresAt: Date | null;
};

/**
 * A seat is taken while its booking is active. An unpaid hold whose timer has
 * run out frees its seat immediately, even before cron marks it EXPIRED.
 */
export function isSeatTaken(booking: SeatBooking, now: Date): boolean {
  if (!isActiveBookingStatus(booking.status)) return false;
  if (booking.status === "PENDING_PAYMENT") {
    return !isHoldExpired(booking.holdExpiresAt, now);
  }
  return true;
}

export function seatsTaken(bookings: readonly SeatBooking[], now: Date): number {
  return bookings.filter((booking) => isSeatTaken(booking, now)).length;
}

/** Paid or paying seats: anything past the unpaid hold. */
export function seatsPaid(bookings: readonly SeatBooking[]): number {
  return bookings.filter(
    (booking) =>
      isActiveBookingStatus(booking.status) &&
      booking.status !== "PENDING_PAYMENT",
  ).length;
}

export function seatsLeft(capacity: number, taken: number): number {
  return Math.max(0, capacity - taken);
}

export type FillState =
  | "FILLING" // before the fill deadline, below the minimum
  | "ON_TRACK" // minimum reached
  | "UNDER_FILLED" // past the fill deadline and still below the minimum
  | "STARTED"; // the class has started or ended

/**
 * Where a class stands against the minimum. `paid` counts seats past the
 * unpaid hold, because a 15-minute hold is not a commitment.
 */
export function cohortFillState(input: {
  startAt: Date;
  minSeats: number;
  paid: number;
  now: Date;
  fillDeadlineHours?: number;
}): FillState {
  const deadlineHours =
    input.fillDeadlineHours ?? COHORT_RULES.fillDeadlineHours;
  const msLeft = input.startAt.getTime() - input.now.getTime();
  if (msLeft <= 0) return "STARTED";
  if (input.paid >= input.minSeats) return "ON_TRACK";
  if (msLeft <= deadlineHours * 3_600_000) return "UNDER_FILLED";
  return "FILLING";
}

/** Earliest and latest start a tutor may pick for a new class. */
export function cohortStartWindow(now: Date): { earliest: Date; latest: Date } {
  return {
    earliest: new Date(now.getTime() + COHORT_RULES.minLeadHours * 3_600_000),
    latest: new Date(
      now.getTime() + COHORT_RULES.maxLeadDays * 24 * 3_600_000,
    ),
  };
}

/** Do two half-open time ranges overlap? */
export function rangesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

/** Price added to each seat after the base, from the base seat price. */
export function seatPriceStepFor(basePrice: number): number {
  const raw = (basePrice * COHORT_RULES.priceStepPercent) / 100;
  const round = COHORT_RULES.priceStepRoundTo;
  return Math.max(round, Math.ceil(raw / round) * round);
}

/**
 * Price of seat number `seatNumber` (1-based). Seats up to `baseSeats` cost the
 * base price; each one after that costs `step` more than the previous seat.
 * The price is fixed when the seat is taken and never changes afterwards.
 */
export function seatPriceAt(input: {
  basePrice: number;
  step: number;
  baseSeats: number;
  seatNumber: number;
}): number {
  const extra = Math.max(0, input.seatNumber - input.baseSeats);
  return input.basePrice + input.step * extra;
}

/** What a full class pays in total, before commission. */
export function fullClassGross(input: {
  basePrice: number;
  step: number;
  baseSeats: number;
  capacity: number;
}): number {
  let total = 0;
  for (let n = 1; n <= input.capacity; n += 1) {
    total += seatPriceAt({ ...input, seatNumber: n });
  }
  return total;
}

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Human-friendly class code, e.g. GRP-7F3K-9Q2M. */
export function generateCohortCode(): string {
  const bytes = randomBytes(8);
  let body = "";
  for (const byte of bytes) {
    body += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return `GRP-${body.slice(0, 4)}-${body.slice(4)}`;
}
