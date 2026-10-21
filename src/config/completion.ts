/** Completion, reminder, and dispute rules from the M7 plan. */

/** A confirmed session auto-completes 12 hours after it ends (D011). */
export const AUTO_RELEASE_HOURS = 12;

/** Reminders go out inside these windows, once each. */
export const REMINDER_24H_HOURS = 24;
export const REMINDER_2H_HOURS = 2;

/** A dispute note is deliberately bounded for the admin queue. */
export const DISPUTE_DETAILS_MAX_LENGTH = 2000;

export const disputeReasons = [
  "TUTOR_NO_SHOW",
  "STUDENT_NO_SHOW",
  "SESSION_NOT_AS_DESCRIBED",
  "PAYMENT_OR_REFUND",
  "SAFETY_CONCERN",
  "OTHER",
] as const;

export type DisputeReason = (typeof disputeReasons)[number];

export const disputeReasonLabels: Record<DisputeReason, string> = {
  TUTOR_NO_SHOW: "The tutor didn't join",
  STUDENT_NO_SHOW: "The student didn't join",
  SESSION_NOT_AS_DESCRIBED: "The session wasn't as described",
  PAYMENT_OR_REFUND: "A payment or refund question",
  SAFETY_CONCERN: "A safety or behaviour concern",
  OTHER: "Something else",
};

export function disputeReasonLabel(reason: string): string {
  return disputeReasonLabels[reason as DisputeReason] ?? "A concern";
}
