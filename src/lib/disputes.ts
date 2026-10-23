import {
  isReleaseOutcome,
  type DisputeOutcomeValue,
} from "@/config/completion";
import { isTaka } from "@/lib/money";

export type DisputeBookingStatus = "COMPLETED" | "CANCELLED";

export type DisputeSplit = {
  refundAmount: number;
  payoutAmount: number;
  /** Money kept by itakitaa after the refund and payout. */
  platformRetained: number;
  bookingStatus: DisputeBookingStatus;
};

export type DisputeSplitInput = {
  outcome: DisputeOutcomeValue;
  refundAmount: number;
  payoutAmount: number;
  amountDue: number;
  tutorPayout: number;
};

/**
 * Starting values for the resolution form. Admins can edit both amounts before
 * submitting; the service validates the final split again.
 */
export function defaultDisputeAmounts(
  outcome: DisputeOutcomeValue,
  amountDue: number,
  tutorPayout: number,
): { refundAmount: number; payoutAmount: number } {
  if (!isTaka(amountDue) || !isTaka(tutorPayout)) {
    return { refundAmount: 0, payoutAmount: 0 };
  }

  if (outcome === "RELEASE_FULL") {
    return { refundAmount: 0, payoutAmount: tutorPayout };
  }

  if (outcome === "REFUND_FULL") {
    return { refundAmount: amountDue, payoutAmount: 0 };
  }

  if (outcome === "REFUND_PARTIAL") {
    return {
      refundAmount: Math.min(amountDue, Math.max(1, Math.floor(amountDue / 2))),
      payoutAmount: 0,
    };
  }

  const refundAmount = Math.min(
    amountDue,
    Math.max(1, Math.floor(amountDue / 2)),
  );

  return {
    refundAmount,
    payoutAmount: Math.min(tutorPayout, amountDue - refundAmount),
  };
}

/**
 * Validates the money split before a dispute is closed. The invariant is
 * simple: a refund plus a tutor payout can never exceed the money we hold.
 */
export function validateDisputeSplit(
  input: DisputeSplitInput,
): { ok: true; split: DisputeSplit } | { ok: false; message: string } {
  const { outcome, refundAmount, payoutAmount, amountDue, tutorPayout } = input;

  if (!isTaka(amountDue) || !isTaka(tutorPayout)) {
    return {
      ok: false,
      message: "The payment amounts on this booking don't look right. Please check them first.",
    };
  }

  if (!isTaka(refundAmount) || !isTaka(payoutAmount)) {
    return {
      ok: false,
      message: "Enter whole, non-negative taka amounts for the refund and payout.",
    };
  }

  if (refundAmount > amountDue) {
    return {
      ok: false,
      message: "The refund can't be more than the student paid.",
    };
  }

  if (payoutAmount > tutorPayout) {
    return {
      ok: false,
      message: "The payout can't be more than the tutor's normal payout.",
    };
  }

  if (refundAmount + payoutAmount > amountDue) {
    return {
      ok: false,
      message: "The refund and payout together can't be more than the student paid.",
    };
  }

  if (outcome === "RELEASE_FULL") {
    if (refundAmount !== 0 || payoutAmount !== tutorPayout) {
      return {
        ok: false,
        message:
          "A full release has no refund and pays the tutor their normal payout. Use a partial outcome to change the split.",
      };
    }
  }

  if (outcome === "REFUND_FULL") {
    if (refundAmount !== amountDue || payoutAmount !== 0) {
      return {
        ok: false,
        message:
          "A full refund returns everything the student paid and creates no tutor payout.",
      };
    }
  }

  if (outcome === "RELEASE_PARTIAL") {
    if (refundAmount < 1 || payoutAmount < 1) {
      return {
        ok: false,
        message:
          "A partial release needs both a refund and a tutor payout. Choose a full outcome for a one-sided result.",
      };
    }
  }

  if (outcome === "REFUND_PARTIAL") {
    if (refundAmount < 1 || refundAmount >= amountDue) {
      return {
        ok: false,
        message:
          "A partial refund needs to be more than ৳0 and less than the full amount. Use a full refund instead.",
      };
    }

    if (payoutAmount !== 0) {
      return {
        ok: false,
        message:
          "A partial refund creates no tutor payout. Use a partial release if the tutor should receive something.",
      };
    }
  }

  return {
    ok: true,
    split: {
      refundAmount,
      payoutAmount,
      platformRetained: amountDue - refundAmount - payoutAmount,
      bookingStatus: isReleaseOutcome(outcome) ? "COMPLETED" : "CANCELLED",
    },
  };
}
