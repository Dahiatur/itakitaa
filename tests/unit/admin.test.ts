import { describe, expect, it } from "vitest";
import {
  defaultDisputeAmounts,
  validateDisputeSplit,
} from "@/lib/disputes";
import {
  resolveDisputeSchema,
  resolveFlagSchema,
  resolveReportSchema,
} from "@/lib/validation/admin";

describe("dispute money helpers", () => {
  it("builds safe starting values for each outcome", () => {
    expect(defaultDisputeAmounts("RELEASE_FULL", 220, 187)).toEqual({
      refundAmount: 0,
      payoutAmount: 187,
    });
    expect(defaultDisputeAmounts("REFUND_FULL", 220, 187)).toEqual({
      refundAmount: 220,
      payoutAmount: 0,
    });
    expect(defaultDisputeAmounts("REFUND_PARTIAL", 220, 187)).toEqual({
      refundAmount: 110,
      payoutAmount: 0,
    });
    expect(defaultDisputeAmounts("RELEASE_PARTIAL", 220, 187)).toEqual({
      refundAmount: 110,
      payoutAmount: 110,
    });
  });

  it("accepts full release and full refund without overpaying", () => {
    expect(
      validateDisputeSplit({
        outcome: "RELEASE_FULL",
        refundAmount: 0,
        payoutAmount: 187,
        amountDue: 220,
        tutorPayout: 187,
      }),
    ).toMatchObject({
      ok: true,
      split: {
        refundAmount: 0,
        payoutAmount: 187,
        platformRetained: 33,
        bookingStatus: "COMPLETED",
      },
    });

    expect(
      validateDisputeSplit({
        outcome: "REFUND_FULL",
        refundAmount: 220,
        payoutAmount: 0,
        amountDue: 220,
        tutorPayout: 187,
      }),
    ).toMatchObject({
      ok: true,
      split: {
        refundAmount: 220,
        payoutAmount: 0,
        platformRetained: 0,
        bookingStatus: "CANCELLED",
      },
    });
  });

  it("rejects a split that pays out more than the student paid", () => {
    const result = validateDisputeSplit({
      outcome: "RELEASE_PARTIAL",
      refundAmount: 66,
      payoutAmount: 187,
      amountDue: 220,
      tutorPayout: 187,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toMatch(/together can't be more/i);
    }
  });

  it("requires both sides for a partial release and no payout for a partial refund", () => {
    expect(
      validateDisputeSplit({
        outcome: "RELEASE_PARTIAL",
        refundAmount: 66,
        payoutAmount: 0,
        amountDue: 220,
        tutorPayout: 187,
      }).ok,
    ).toBe(false);

    expect(
      validateDisputeSplit({
        outcome: "REFUND_PARTIAL",
        refundAmount: 110,
        payoutAmount: 1,
        amountDue: 220,
        tutorPayout: 187,
      }).ok,
    ).toBe(false);
  });
});

describe("admin moderation validation", () => {
  it("requires a readable note and a full refund shape", () => {
    expect(
      resolveDisputeSchema.safeParse({
        outcome: "REFUND_FULL",
        refundAmount: 220,
        payoutAmount: 0,
        resolutionNote: "Checked the chat and refunded the student.",
      }).success,
    ).toBe(true);

    expect(
      resolveDisputeSchema.safeParse({
        outcome: "REFUND_FULL",
        refundAmount: 220,
        payoutAmount: 0,
        resolutionNote: "short",
      }).success,
    ).toBe(false);
  });

  it("ties an optional strike to a factual reason", () => {
    expect(
      resolveFlagSchema.safeParse({
        status: "RESOLVED",
        resolutionNote: "Read the full chat and warned the sender.",
        strikeType: "WARNING",
      }).success,
    ).toBe(false);

    expect(
      resolveFlagSchema.safeParse({
        status: "RESOLVED",
        resolutionNote: "Read the full chat and warned the sender.",
        strikeType: "WARNING",
        strikeReason: "Repeated phone-number sharing after a warning.",
      }).success,
    ).toBe(true);
  });

  it("requires days and a reason for an inline suspension", () => {
    expect(
      resolveReportSchema.safeParse({
        status: "RESOLVED",
        resolutionNote: "Confirmed the harassment in the transcript.",
        accountAction: "SUSPEND",
        accountReason: "Harassment after an earlier warning.",
      }).success,
    ).toBe(false);

    expect(
      resolveReportSchema.safeParse({
        status: "RESOLVED",
        resolutionNote: "Confirmed the harassment in the transcript.",
        accountAction: "SUSPEND",
        suspendDays: 7,
        accountReason: "Harassment after an earlier warning.",
      }).success,
    ).toBe(true);
  });
});
