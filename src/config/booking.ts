/**
 * Single source of truth for scheduling and hold rules (D005, D006, D008).
 * Nothing here touches the database; services and the pure slot generator both
 * read these values.
 */

/** All user-facing dates and slot boundaries are Dhaka local time (D024). */
export const TIMEZONE = "Asia/Dhaka";

/** One-hour sessions only (D005). */
export const SESSION_MINUTES = 60;

/** Weekly windows and slot candidates move in 30-minute steps. */
export const SLOT_INCREMENT_MINUTES = 30;
export const AVAILABILITY_STEP_MINUTES = 30;

/** A published window must be at least one full session long. */
export const MIN_AVAILABILITY_WINDOW_MINUTES = SESSION_MINUTES;

/** A slot must start at least 2 hours from now (D006). */
export const MIN_LEAD_MINUTES = 120;

/** Slots are offered for the next 30 days (D006). */
export const BOOKING_HORIZON_DAYS = 30;

/** Student has 15 minutes to submit payment before the hold expires (D008). */
export const HOLD_MINUTES = 15;

/** Guard against a pathological number of windows on one profile. */
export const MAX_AVAILABILITY_WINDOWS = 40;

/**
 * Booking statuses that reserve the tutor's time (D009). This must mirror the
 * partial unique index in the initial migration.
 */
export const ACTIVE_BOOKING_STATUSES = [
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "COMPLETION_PENDING",
  "DISPUTED",
] as const;

/**
 * Safety cap for the number of time buttons rendered on the booking page.
 * 30 days × several windows is normally well below this.
 */
export const MAX_BOOKABLE_SLOTS_SHOWN = 200;
