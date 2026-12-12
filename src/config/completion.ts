/** Completion, reminder, and dispute rules from the M7 plan. */

/** A confirmed session auto-completes 12 hours after it ends (D011). */
export const AUTO_RELEASE_HOURS = 12;

/** Reminders go out inside these windows, once each. */
export const REMINDER_24H_HOURS = 24;
export const REMINDER_2H_HOURS = 2;

/** A dispute note is deliberately bounded for the admin queue. */
export const DISPUTE_DETAILS_MAX_LENGTH = 2000;

/** Resolution notes are visible only to the admin team and audit trail. */
export const DISPUTE_RESOLUTION_NOTE_MIN_LENGTH = 10;
export const DISPUTE_RESOLUTION_NOTE_MAX_LENGTH = 2000;

export const disputeOutcomes = [
  "RELEASE_FULL",
  "RELEASE_PARTIAL",
  "REFUND_FULL",
  "REFUND_PARTIAL",
] as const;

export type DisputeOutcomeValue = (typeof disputeOutcomes)[number];

export const disputeOutcomeLabels: Record<DisputeOutcomeValue, string> = {
  RELEASE_FULL: "Release the full payout to the tutor",
  RELEASE_PARTIAL: "Release part and refund part",
  REFUND_FULL: "Refund the student in full",
  REFUND_PARTIAL: "Refund part of the session",
};

export const disputeOutcomeDescriptions: Record<
  DisputeOutcomeValue,
  string
> = {
  RELEASE_FULL:
    "The session stands. The tutor receives their normal payout and the student receives nothing back.",
  RELEASE_PARTIAL:
    "The session still counts as completed, but part of the student's money goes back and the tutor receives the rest.",
  REFUND_FULL:
    "The booking is cancelled with a dispute refund. The student gets all held money back and no tutor payout is created.",
  REFUND_PARTIAL:
    "The booking is cancelled with a dispute refund. The student gets part of the held money back and no tutor payout is created.",
};

export function isReleaseOutcome(outcome: DisputeOutcomeValue): boolean {
  return outcome === "RELEASE_FULL" || outcome === "RELEASE_PARTIAL";
}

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

/**
 * Dispute deadlines (D062). The other person has this long to give their side
 * after a dispute opens; the team aims to decide within the second window.
 */
export const DISPUTE_REPLY_HOURS = 24;
export const DISPUTE_DECISION_HOURS = 72;

/** Each person can add this many statements to one dispute. */
export const DISPUTE_STATEMENTS_PER_PERSON = 3;
