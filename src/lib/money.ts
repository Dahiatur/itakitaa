import type { RefundKind, RefundStatus } from "@prisma/client";
import {
  COMMISSION_PERCENT,
  STUDENT_CANCELLATION_LADDER,
  type CancellationTerms,
  CANCELLATION_TERMS_LABEL,
} from "@/config/payments";

/**
 * Pure money helpers. All amounts are integer taka (D010): callers must never
 * pass a fraction, and every percentage is floored to a whole taka.
 */

export function isTaka(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function assertTaka(value: number, label: string): void {
  if (!isTaka(value)) {
    throw new Error(`${label} must be a non-negative integer number of taka.`);
  }
}

/** Floor a percentage of an integer amount. */
export function percentOfTaka(amount: number, percent: number): number {
  assertTaka(amount, "Amount");
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new Error("Percent must be a whole number between 0 and 100.");
  }
  return Math.floor((amount * percent) / 100);
}

/**
 * Commission on a gross amount. `percent` defaults to the 1-on-1 rate; pass
 * the booking's snapshotted `commissionPercent` for anything real (D049).
 */
export function commissionFor(
  amount: number,
  percent: number = COMMISSION_PERCENT,
): number {
  return percentOfTaka(amount, percent);
}

export function tutorPayoutFor(
  amount: number,
  percent: number = COMMISSION_PERCENT,
): number {
  assertTaka(amount, "Amount");
  return amount - commissionFor(amount, percent);
}

export type CompletionSplit = {
  amount: number;
  commission: number;
  tutorPayout: number;
};

export function completionSplit(
  amount: number,
  percent: number = COMMISSION_PERCENT,
): CompletionSplit {
  const commission = commissionFor(amount, percent);
  return {
    amount,
    commission,
    tutorPayout: amount - commission,
  };
}

/** Fractional hours from now until the session starts. Never clamped. */
export function hoursBeforeStart(startAt: Date, now: Date): number {
  return (startAt.getTime() - now.getTime()) / 3_600_000;
}

/**
 * Pick the student-cancellation row. Boundaries are inclusive: exactly 24h is
 * a full refund, exactly 4h is 90%, exactly 1h is 70%; anything later is 50%.
 */
export function studentCancellationTerms(
  startAt: Date,
  now: Date,
): CancellationTerms {
  const hours = hoursBeforeStart(startAt, now);

  for (const terms of STUDENT_CANCELLATION_LADDER) {
    if (
      terms.minHoursBeforeStart !== null &&
      hours >= terms.minHoursBeforeStart
    ) {
      return terms;
    }
  }

  return STUDENT_CANCELLATION_LADDER[STUDENT_CANCELLATION_LADDER.length - 1];
}

export type CancellationAmounts = {
  termsKey: CancellationTerms["key"];
  amountDue: number;
  sessionFee: number;
  refundPercent: number;
  tutorCompPercent: number;
  /** SESSION refund, a percentage of amountDue. */
  refundAmount: number;
  /** Platform-funded extra, excluded from amountDue accounting. */
  goodwill: number;
  /** Total cash owed back to the student, including goodwill. */
  studentTotalRefund: number;
  /** Tutor compensation, a percentage of sessionFee. */
  tutorCompensation: number;
  /** What the platform keeps from amountDue. */
  platformRetained: number;
};

/**
 * Apply a cancellation rule. Tutor compensation is capped at the money left
 * after the session refund so the invariant below always holds:
 *
 *   refundAmount + tutorCompensation + platformRetained = amountDue
 *
 * Goodwill is deliberately outside this sum. At launch amountDue equals
 * sessionFee, so the cap never changes a normal result.
 */
export function computeCancellationAmounts(input: {
  amountDue: number;
  sessionFee: number;
  terms: CancellationTerms;
}): CancellationAmounts {
  assertTaka(input.amountDue, "amountDue");
  assertTaka(input.sessionFee, "sessionFee");

  const refundAmount = percentOfTaka(
    input.amountDue,
    input.terms.refundPercent,
  );
  const requestedCompensation = percentOfTaka(
    input.sessionFee,
    input.terms.tutorCompPercent,
  );
  const tutorCompensation = Math.min(
    requestedCompensation,
    Math.max(0, input.amountDue - refundAmount),
  );
  const platformRetained =
    input.amountDue - refundAmount - tutorCompensation;

  if (platformRetained < 0) {
    throw new Error("Cancellation split cannot retain a negative amount.");
  }

  return {
    termsKey: input.terms.key,
    amountDue: input.amountDue,
    sessionFee: input.sessionFee,
    refundPercent: input.terms.refundPercent,
    tutorCompPercent: input.terms.tutorCompPercent,
    refundAmount,
    goodwill: input.terms.goodwill,
    studentTotalRefund: refundAmount + input.terms.goodwill,
    tutorCompensation,
    platformRetained,
  };
}

export function cancellationRuleLabel(terms: CancellationTerms): string {
  return CANCELLATION_TERMS_LABEL[terms.key];
}

export type RefundRow = {
  kind: RefundKind;
  amount: number;
  status: RefundStatus;
};

export type RefundTotals = {
  sessionPaid: number;
  sessionPending: number;
  goodwillPaid: number;
  goodwillPending: number;
  refundedAmount: number;
  totalPaid: number;
};

/**
 * Sum refunds by kind/status. `refundedAmount` on Payment counts only paid
 * SESSION refunds; goodwill never reduces the amount due.
 */
export function refundTotals(refunds: readonly RefundRow[]): RefundTotals {
  let sessionPaid = 0;
  let sessionPending = 0;
  let goodwillPaid = 0;
  let goodwillPending = 0;

  for (const refund of refunds) {
    if (refund.kind === "SESSION") {
      if (refund.status === "PAID") sessionPaid += refund.amount;
      if (refund.status === "PENDING") sessionPending += refund.amount;
    } else {
      if (refund.status === "PAID") goodwillPaid += refund.amount;
      if (refund.status === "PENDING") goodwillPending += refund.amount;
    }
  }

  return {
    sessionPaid,
    sessionPending,
    goodwillPaid,
    goodwillPending,
    refundedAmount: sessionPaid,
    totalPaid: sessionPaid + goodwillPaid,
  };
}

/**
 * A session-refund total may never exceed the cash the student sent.
 * Returns the new total, or throws when the refund would overshoot.
 */
export function addSessionRefund(
  paidSoFar: number,
  newRefund: number,
  amountDue: number,
): number {
  assertTaka(paidSoFar, "paidSoFar");
  assertTaka(newRefund, "newRefund");
  assertTaka(amountDue, "amountDue");

  const total = paidSoFar + newRefund;
  if (total > amountDue) {
    throw new Error("Session refunds cannot exceed the amount due.");
  }
  return total;
}
