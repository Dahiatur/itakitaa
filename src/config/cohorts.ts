import { COHORT_COMMISSION_PERCENT } from "@/config/payments";

/**
 * Group classes (cohorts), D049. Every number here is a proposed default
 * awaiting owner confirmation, kept in one place so it is a one-line change.
 * Existing cohorts keep the values they were created with.
 */
export const COHORT_RULES = {
  /** Most seats a tutor can offer in one class. */
  maxCapacity: 15,
  /** Fewest seats a tutor can offer; below this it is really 1-on-1. */
  minCapacity: 5,
  /**
   * Seats that must be sold by `fillDeadlineHours` before the start, or an
   * admin cancels the class and refunds everyone through the normal queue.
   */
  minSeatsToRun: 5,
  fillDeadlineHours: 24,
  /** A class must be published at least this far ahead, so it can fill. */
  minLeadHours: 48,
  /** And no further ahead than this. */
  maxLeadDays: 30,
  /** Allowed lengths, in minutes. */
  durations: [60, 90, 120, 150, 180] as const,
  /** Per-seat price range in taka. */
  minSeatPrice: 100,
  maxSeatPrice: 2000,
  commissionPercent: COHORT_COMMISSION_PERCENT,
} as const;

export const COHORT_TITLE_MAX = 80;
export const COHORT_DESCRIPTION_MAX = 1000;
