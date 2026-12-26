import { randomBytes } from "crypto";
import {
  ACTIVE_BOOKING_STATUSES,
  HOLD_MINUTES,
  SESSION_MINUTES,
} from "@/config/booking";

export function isActiveBookingStatus(status: string): boolean {
  return (ACTIVE_BOOKING_STATUSES as readonly string[]).includes(status);
}

/**
 * An unpaid hold is over at exactly `holdExpiresAt`. A missing expiry on a
 * pending booking is treated as still held: better to be conservative than to
 * release a slot we cannot reason about.
 */
export function isHoldExpired(
  holdExpiresAt: Date | null | undefined,
  now: Date,
): boolean {
  if (!holdExpiresAt) return false;
  return holdExpiresAt.getTime() <= now.getTime();
}

export function holdExpiryFrom(now: Date): Date {
  return new Date(now.getTime() + HOLD_MINUTES * 60_000);
}

/** Whole seconds left on a hold, never negative. Drives the countdown UI. */
export function holdSecondsRemaining(
  holdExpiresAt: Date | null | undefined,
  now: Date,
): number {
  if (!holdExpiresAt) return 0;
  return Math.max(
    0,
    Math.ceil((holdExpiresAt.getTime() - now.getTime()) / 1000),
  );
}

/**
 * Integer taka only (D010). A 60-minute session costs exactly the hourly rate.
 */
export function sessionFeeFor(
  hourlyRate: number,
  durationMinutes = SESSION_MINUTES,
): number {
  return Math.floor((hourlyRate * durationMinutes) / 60);
}

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Human-friendly booking code, e.g. ITK-7F3K-9Q2M. */
export function generateBookingCode(): string {
  const bytes = randomBytes(8);
  let body = "";
  for (const byte of bytes) {
    body += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return `ITK-${body.slice(0, 4)}-${body.slice(4)}`;
}

/** Why a tutor's account shouldn't be taking new classes, or null. */
export function tutorRestriction(
  tutor: { status: string; user: { isBanned: boolean; suspendedUntil: Date | null } },
  now: Date,
): string | null {
  if (tutor.user.isBanned) return "This tutor's account is banned";
  if (tutor.user.suspendedUntil && tutor.user.suspendedUntil > now) return "This tutor's account is suspended";
  if (tutor.status === "SUSPENDED") return "This tutor's profile is paused";
  return null;
}
