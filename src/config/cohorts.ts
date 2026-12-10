import { COHORT_COMMISSION_PERCENT } from "@/config/payments";

/**
 * Group classes (cohorts), D049. Owner rules (2026-12-10): 3 students is the
 * base, the default maximum is 10 and an admin can change it, and each seat
 * after the base costs a little more. Existing classes keep the values they
 * were created with.
 */
export const COHORT_RULES = {
  /**
   * Base class size: the fewest seats a tutor can offer, the number that must
   * be paid by the fill deadline for the class to run, and the number of seats
   * sold at the base price.
   */
  baseSeats: 3,
  /** Default for the admin-editable maximum (`cohort.maxSeats` setting). */
  defaultMaxSeats: 10,
  /** Hard bounds an admin can set the maximum within. */
  maxSeatsFloor: 3,
  maxSeatsCeiling: 30,
  /**
   * Each seat after the base costs this percent of the base price more than
   * the one before, rounded up to `priceStepRoundTo` taka. At ৳300 that is
   * +৳10 a seat: seats 1–3 ৳300, seat 4 ৳310 … seat 10 ৳370.
   */
  priceStepPercent: 3,
  priceStepRoundTo: 5,
  /** Hours before the start by which `baseSeats` must be paid. */
  fillDeadlineHours: 24,
  /** A class must be published at least this far ahead, so it can fill. */
  minLeadHours: 48,
  /** And no further ahead than this. */
  maxLeadDays: 30,
  /** Allowed lengths, in minutes. */
  durations: [60, 90, 120, 150, 180] as const,
  /**
   * Free Google accounts end Meet calls with 3+ people at 60 minutes, so a
   * longer class needs the tutor to confirm their account allows it.
   */
  freeMeetGroupLimitMinutes: 60,
  /** Base seat price range in taka. */
  minSeatPrice: 100,
  maxSeatPrice: 2000,
  commissionPercent: COHORT_COMMISSION_PERCENT,
} as const;

export const COHORT_TITLE_MAX = 80;
export const COHORT_DESCRIPTION_MAX = 1000;

/** Keys for `PlatformSetting`. */
export const SETTING_COHORT_MAX_SEATS = "cohort.maxSeats";
