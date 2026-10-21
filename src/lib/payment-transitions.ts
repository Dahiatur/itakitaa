import type {
  PaymentStatus,
  PayoutStatus,
  RefundStatus,
} from "@prisma/client";

/**
 * Explicit transition matrices. Services still guard writes with the current
 * status in `updateMany`, but these tables document what is legal and power
 * unit tests for duplicate/illegal transitions.
 */

export const PAYMENT_TRANSITIONS: Record<
  PaymentStatus,
  readonly PaymentStatus[]
> = {
  PENDING: ["SUBMITTED", "FAILED"],
  SUBMITTED: ["HELD", "FAILED", "REFUND_PENDING"],
  HELD: ["RELEASED", "REFUND_PENDING", "PARTIALLY_REFUNDED"],
  REFUND_PENDING: ["PARTIALLY_REFUNDED", "REFUNDED"],
  PARTIALLY_REFUNDED: ["REFUNDED"],
  RELEASED: [],
  REFUNDED: [],
  FAILED: [],
};

export const REFUND_TRANSITIONS: Record<
  RefundStatus,
  readonly RefundStatus[]
> = {
  PENDING: ["PAID", "FAILED"],
  PAID: [],
  FAILED: [],
};

export const PAYOUT_TRANSITIONS: Record<
  PayoutStatus,
  readonly PayoutStatus[]
> = {
  PENDING: ["PAID", "ON_HOLD", "CANCELLED"],
  ON_HOLD: ["PAID", "CANCELLED"],
  PAID: [],
  CANCELLED: [],
};

export function canTransitionPayment(
  from: PaymentStatus,
  to: PaymentStatus,
): boolean {
  return PAYMENT_TRANSITIONS[from].includes(to);
}

export function canTransitionRefund(
  from: RefundStatus,
  to: RefundStatus,
): boolean {
  return REFUND_TRANSITIONS[from].includes(to);
}

export function canTransitionPayout(
  from: PayoutStatus,
  to: PayoutStatus,
): boolean {
  return PAYOUT_TRANSITIONS[from].includes(to);
}

/** Payment status after a session refund is recorded and paid. */
export function paymentStatusAfterRefund(
  refundedAmount: number,
  amountDue: number,
): PaymentStatus {
  return refundedAmount >= amountDue ? "REFUNDED" : "PARTIALLY_REFUNDED";
}
