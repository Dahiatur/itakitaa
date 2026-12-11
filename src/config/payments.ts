import type { CancellationReason } from "@prisma/client";

/**
 * One source of truth for money policy (D010–D012). Everything here is plain
 * data so the cancellation table can be tested without a database and the
 * rules cannot drift apart between the student page, admin actions, and cron.
 *
 * Percentages are whole numbers and are applied with `Math.floor`. Refunds are
 * a percentage of `Payment.amountDue`; tutor compensation is a percentage of
 * `Booking.sessionFee`.
 */

/**
 * Platform commission on a completed 1-on-1 session (D010). Each booking
 * snapshots its rate in `Booking.commissionPercent` when it is created, so
 * changing this number only affects new bookings (D049).
 */
export const COMMISSION_PERCENT = 15;

/**
 * Platform commission on a group-class (cohort) seat (D049). Proposed default,
 * pending owner confirmation; change it here. Each cohort snapshots the rate
 * when it is created, and each seat booking copies it from the cohort.
 */
export const COHORT_COMMISSION_PERCENT = 25;

/**
 * Commission rates as the settings centre resolves them (D059). The two
 * constants above are the defaults; the live rates come from
 * `getPlatformSettings()`.
 */
export type CommissionRates = { oneOnOnePercent: number; cohortPercent: number };

export const DEFAULT_COMMISSION_RATES: CommissionRates = {
  oneOnOnePercent: COMMISSION_PERCENT,
  cohortPercent: COHORT_COMMISSION_PERCENT,
};

/** Admin has 12 hours to review a submitted payment (D008). */
export const PAYMENT_REVIEW_HOURS = 12;

/** Platform-funded extra when a tutor doesn't show (D012). */
export const TUTOR_NO_SHOW_GOODWILL_BDT = 20;

export type CancellationTermsKey =
  | "STUDENT_EARLY"
  | "STUDENT_4_24H"
  | "STUDENT_1_4H"
  | "STUDENT_LATE"
  | "STUDENT_NO_SHOW"
  | "TUTOR_NO_SHOW"
  | "TUTOR_CANCELLED"
  | "PAYMENT_REJECTED"
  | "PAYMENT_REVIEW_EXPIRED"
  | "ADMIN_CANCELLED";

export type CancellationTerms = {
  key: CancellationTermsKey;
  /** Stored on the booking when this rule is applied. */
  cancellationReason: CancellationReason;
  /**
   * Minimum whole hours before the session start for a time-based rule.
   * `null` means the rule is declared by a human (no-show/tutor cancel).
   */
  minHoursBeforeStart: number | null;
  /** Percent of Payment.amountDue returned to the student. */
  refundPercent: number;
  /** Percent of Booking.sessionFee paid to the tutor. */
  tutorCompPercent: number;
  /** Fixed platform-funded goodwill, on top of the session refund. */
  goodwill: number;
};

/**
 * Student-cancellation ladder. Order matters: the first rule whose minimum
 * hours has been reached wins, so >=24h is checked before >=4h.
 */
export const STUDENT_CANCELLATION_LADDER: readonly CancellationTerms[] = [
  {
    key: "STUDENT_EARLY",
    cancellationReason: "STUDENT_EARLY",
    minHoursBeforeStart: 24,
    refundPercent: 100,
    tutorCompPercent: 0,
    goodwill: 0,
  },
  {
    key: "STUDENT_4_24H",
    cancellationReason: "STUDENT_4_24H",
    minHoursBeforeStart: 4,
    refundPercent: 90,
    tutorCompPercent: 0,
    goodwill: 0,
  },
  {
    key: "STUDENT_1_4H",
    cancellationReason: "STUDENT_1_4H",
    minHoursBeforeStart: 1,
    refundPercent: 70,
    tutorCompPercent: 10,
    goodwill: 0,
  },
  {
    key: "STUDENT_LATE",
    cancellationReason: "STUDENT_LATE",
    minHoursBeforeStart: 0,
    refundPercent: 50,
    tutorCompPercent: 30,
    goodwill: 0,
  },
] as const;

/**
 * Student didn't join but the tutor did (owner rule, D049): no refund, and the
 * tutor is paid exactly as for a completed session. `markNoShow` replaces the
 * percent with the booking's own payout share (100 minus its snapshotted
 * commission), so a group seat pays out at its 25% rate.
 */
export const STUDENT_NO_SHOW_TERMS: CancellationTerms = {
  key: "STUDENT_NO_SHOW",
  cancellationReason: "STUDENT_NO_SHOW",
  minHoursBeforeStart: null,
  refundPercent: 0,
  tutorCompPercent: 100 - COMMISSION_PERCENT,
  goodwill: 0,
};

export const TUTOR_NO_SHOW_TERMS: CancellationTerms = {
  key: "TUTOR_NO_SHOW",
  cancellationReason: "TUTOR_NO_SHOW",
  minHoursBeforeStart: null,
  refundPercent: 100,
  tutorCompPercent: 0,
  goodwill: TUTOR_NO_SHOW_GOODWILL_BDT,
};

export const TUTOR_CANCELLED_TERMS: CancellationTerms = {
  key: "TUTOR_CANCELLED",
  cancellationReason: "TUTOR_CANCELLED",
  minHoursBeforeStart: null,
  refundPercent: 100,
  tutorCompPercent: 0,
  goodwill: 0,
};

export const PAYMENT_REJECTED_TERMS: CancellationTerms = {
  key: "PAYMENT_REJECTED",
  cancellationReason: "PAYMENT_REJECTED",
  minHoursBeforeStart: null,
  refundPercent: 100,
  tutorCompPercent: 0,
  goodwill: 0,
};

export const PAYMENT_REVIEW_EXPIRED_TERMS: CancellationTerms = {
  key: "PAYMENT_REVIEW_EXPIRED",
  cancellationReason: "PAYMENT_REVIEW_EXPIRED",
  minHoursBeforeStart: null,
  refundPercent: 100,
  tutorCompPercent: 0,
  goodwill: 0,
};

export const ADMIN_CANCELLED_TERMS: CancellationTerms = {
  key: "ADMIN_CANCELLED",
  cancellationReason: "ADMIN_CANCELLED",
  minHoursBeforeStart: null,
  refundPercent: 100,
  tutorCompPercent: 0,
  goodwill: 0,
};

export const CANCELLATION_TERMS_BY_KEY: Record<
  CancellationTermsKey,
  CancellationTerms
> = {
  STUDENT_EARLY: STUDENT_CANCELLATION_LADDER[0],
  STUDENT_4_24H: STUDENT_CANCELLATION_LADDER[1],
  STUDENT_1_4H: STUDENT_CANCELLATION_LADDER[2],
  STUDENT_LATE: STUDENT_CANCELLATION_LADDER[3],
  STUDENT_NO_SHOW: STUDENT_NO_SHOW_TERMS,
  TUTOR_NO_SHOW: TUTOR_NO_SHOW_TERMS,
  TUTOR_CANCELLED: TUTOR_CANCELLED_TERMS,
  PAYMENT_REJECTED: PAYMENT_REJECTED_TERMS,
  PAYMENT_REVIEW_EXPIRED: PAYMENT_REVIEW_EXPIRED_TERMS,
  ADMIN_CANCELLED: ADMIN_CANCELLED_TERMS,
};

/** Human-readable rule label used in refund reasons and audit metadata. */
export const CANCELLATION_TERMS_LABEL: Record<CancellationTermsKey, string> = {
  STUDENT_EARLY: "Student cancelled 24+ hours before the session",
  STUDENT_4_24H: "Student cancelled 4–24 hours before the session",
  STUDENT_1_4H: "Student cancelled 1–4 hours before the session",
  STUDENT_LATE: "Student cancelled less than 1 hour before the session",
  STUDENT_NO_SHOW: "Student did not join the session",
  TUTOR_NO_SHOW: "Tutor did not join the session",
  TUTOR_CANCELLED: "Tutor cancelled the confirmed session",
  PAYMENT_REJECTED: "Payment could not be confirmed",
  PAYMENT_REVIEW_EXPIRED: "Payment review expired",
  ADMIN_CANCELLED: "Cancelled by the itakitaa team",
};
