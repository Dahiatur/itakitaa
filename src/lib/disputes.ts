import {
  DISPUTE_DECISION_HOURS,
  DISPUTE_REPLY_HOURS,
  isReleaseOutcome,
  type DisputeOutcomeValue,
} from "@/config/completion";
import {
  DISPUTE_TEMPLATES_BY_KEY,
  type DisputeTemplate,
  type DisputeTemplateKey,
} from "@/config/dispute-templates";
import { isTaka, percentOfTaka } from "@/lib/money";
import type { NoShowVerdict } from "@/lib/no-show";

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

  // A full release on a discounted booking pays the normal payout even when
  // that is more than the student sent: itakitaa funds the discount (D070).
  if (outcome !== "RELEASE_FULL" && refundAmount + payoutAmount > amountDue) {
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

/**
 * Amounts a ready-made outcome starts with (D062). Percentages are floored,
 * and a partial outcome always keeps at least ৳1 on each side it touches so
 * `validateDisputeSplit` accepts it.
 */
export function templateAmounts(
  template: Pick<DisputeTemplate, "outcome" | "refundPercent" | "payoutPercent">,
  amountDue: number,
  tutorPayout: number,
): { refundAmount: number; payoutAmount: number } {
  if (template.outcome === "RELEASE_FULL" || template.outcome === "REFUND_FULL") {
    return defaultDisputeAmounts(template.outcome, amountDue, tutorPayout);
  }
  if (!isTaka(amountDue) || !isTaka(tutorPayout)) {
    return { refundAmount: 0, payoutAmount: 0 };
  }

  const refundAmount = Math.min(
    Math.max(amountDue - 1, 1),
    Math.max(1, percentOfTaka(amountDue, template.refundPercent)),
  );
  if (template.outcome === "REFUND_PARTIAL") {
    return { refundAmount, payoutAmount: 0 };
  }
  const payoutAmount = Math.min(
    tutorPayout,
    amountDue - refundAmount,
    Math.max(1, percentOfTaka(tutorPayout, template.payoutPercent)),
  );
  return { refundAmount, payoutAmount };
}

/**
 * The template the evidence points to, or null when the admin has to choose.
 * Join records win over the reason the opener picked, because the reason is a
 * claim and the records are what happened.
 */
export function suggestDisputeTemplate(
  reason: string,
  verdict: NoShowVerdict,
): DisputeTemplateKey | null {
  if (verdict === "TUTOR_ABSENT") return "TUTOR_ABSENT";
  if (verdict === "STUDENT_ABSENT") return "STUDENT_ABSENT";
  if (
    verdict === "BOTH_JOINED" &&
    (reason === "TUTOR_NO_SHOW" || reason === "STUDENT_NO_SHOW")
  ) {
    return "SESSION_HAPPENED";
  }
  if (reason === "SESSION_NOT_AS_DESCRIBED") return "POOR_SESSION";
  return null;
}

export function getDisputeTemplate(key: DisputeTemplateKey): DisputeTemplate {
  return DISPUTE_TEMPLATES_BY_KEY[key];
}

export type DisputeStage =
  /** The other person still has time to give their side. */
  | "AWAITING_REPLY"
  /** Both sides are in, or the reply window passed: decide now. */
  | "READY"
  /** Past the team's decision deadline. */
  | "OVERDUE"
  | "CLOSED";

export type DisputeClock = {
  stage: DisputeStage;
  replyDueAt: Date;
  decideBy: Date;
  otherSideReplied: boolean;
};

export function disputeClock(input: {
  createdAt: Date;
  open: boolean;
  openedById: string;
  statementAuthorIds: readonly string[];
  now: Date;
}): DisputeClock {
  const replyDueAt = new Date(
    input.createdAt.getTime() + DISPUTE_REPLY_HOURS * 3_600_000,
  );
  const decideBy = new Date(
    input.createdAt.getTime() + DISPUTE_DECISION_HOURS * 3_600_000,
  );
  const otherSideReplied = input.statementAuthorIds.some(
    (id) => id !== input.openedById,
  );

  let stage: DisputeStage;
  if (!input.open) stage = "CLOSED";
  else if (input.now > decideBy) stage = "OVERDUE";
  else if (otherSideReplied || input.now > replyDueAt) stage = "READY";
  else stage = "AWAITING_REPLY";

  return { stage, replyDueAt, decideBy, otherSideReplied };
}

const STAGE_ORDER: Record<DisputeStage, number> = {
  OVERDUE: 0,
  READY: 1,
  AWAITING_REPLY: 2,
  CLOSED: 3,
};

/** Inbox order: overdue first, then ready to decide, then waiting; oldest first within each. */
export function compareDisputeClocks(
  a: { clock: DisputeClock },
  b: { clock: DisputeClock },
): number {
  const byStage = STAGE_ORDER[a.clock.stage] - STAGE_ORDER[b.clock.stage];
  if (byStage !== 0) return byStage;
  return a.clock.decideBy.getTime() - b.clock.decideBy.getTime();
}
