import { describe, expect, it } from "vitest";
import {
  canTransitionPayment,
  canTransitionPayout,
  canTransitionRefund,
  paymentStatusAfterRefund,
  PAYMENT_TRANSITIONS,
  PAYOUT_TRANSITIONS,
  REFUND_TRANSITIONS,
} from "@/lib/payment-transitions";
import {
  adminCancelBookingSchema,
  adminNoShowSchema,
  markPayoutPaidSchema,
  markRefundPaidSchema,
  rejectPaymentSchema,
  submitPaymentSchema,
} from "@/lib/validation/payment";

describe("payment, refund, and payout transitions", () => {
  it("allows the manual payment path", () => {
    expect(canTransitionPayment("PENDING", "SUBMITTED")).toBe(true);
    expect(canTransitionPayment("SUBMITTED", "HELD")).toBe(true);
    expect(canTransitionPayment("HELD", "RELEASED")).toBe(true);
    expect(canTransitionPayment("HELD", "REFUND_PENDING")).toBe(true);
    expect(canTransitionPayment("REFUND_PENDING", "PARTIALLY_REFUNDED")).toBe(
      true,
    );
    expect(canTransitionPayment("PARTIALLY_REFUNDED", "REFUNDED")).toBe(true);
    expect(canTransitionPayment("PENDING", "FAILED")).toBe(true);
    expect(canTransitionPayment("SUBMITTED", "FAILED")).toBe(true);
    expect(canTransitionPayment("SUBMITTED", "REFUND_PENDING")).toBe(true);
  });

  it("rejects duplicate and illegal payment transitions", () => {
    expect(canTransitionPayment("PENDING", "HELD")).toBe(false);
    expect(canTransitionPayment("HELD", "HELD")).toBe(false);
    expect(canTransitionPayment("FAILED", "SUBMITTED")).toBe(false);
    expect(canTransitionPayment("REFUNDED", "RELEASED")).toBe(false);
    expect(canTransitionPayment("RELEASED", "PARTIALLY_REFUNDED")).toBe(false);
  });

  it("keeps refunds to pending -> paid/failed only", () => {
    expect(canTransitionRefund("PENDING", "PAID")).toBe(true);
    expect(canTransitionRefund("PENDING", "FAILED")).toBe(true);
    expect(canTransitionRefund("PAID", "PAID")).toBe(false);
    expect(canTransitionRefund("PAID", "FAILED")).toBe(false);
  });

  it("keeps payouts to pending/on-hold -> paid/cancelled only", () => {
    expect(canTransitionPayout("PENDING", "PAID")).toBe(true);
    expect(canTransitionPayout("PENDING", "ON_HOLD")).toBe(true);
    expect(canTransitionPayout("PENDING", "CANCELLED")).toBe(true);
    expect(canTransitionPayout("ON_HOLD", "PAID")).toBe(true);
    expect(canTransitionPayout("PAID", "PENDING")).toBe(false);
    expect(canTransitionPayout("CANCELLED", "PAID")).toBe(false);
  });

  it("documents every status in each matrix", () => {
    expect(Object.keys(PAYMENT_TRANSITIONS)).toHaveLength(8);
    expect(Object.keys(REFUND_TRANSITIONS)).toHaveLength(3);
    expect(Object.keys(PAYOUT_TRANSITIONS)).toHaveLength(4);
  });

  it("marks a payment fully refunded only when the total covers amountDue", () => {
    expect(paymentStatusAfterRefund(198, 220)).toBe("PARTIALLY_REFUNDED");
    expect(paymentStatusAfterRefund(220, 220)).toBe("REFUNDED");
  });
});

describe("payment validation", () => {
  it("normalises a phone number and transaction ID", () => {
    const parsed = submitPaymentSchema.parse({
      senderPhone: "01712-345 678",
      trxId: " bkh8x2q9l1 ",
      claimedAmount: "220",
      studentNote: " sent from my father's phone ",
    });

    expect(parsed.senderPhone).toBe("01712345678");
    expect(parsed.trxId).toBe("BKH8X2Q9L1");
    expect(parsed.claimedAmount).toBe(220);
    expect(parsed.studentNote).toBe("sent from my father's phone");
  });

  it("accepts an omitted or blank student note as undefined", () => {
    const withoutNote = submitPaymentSchema.parse({
      senderPhone: "01712345678",
      trxId: "BKH8X2Q9L1",
      claimedAmount: 220,
    });
    expect(withoutNote.studentNote).toBeUndefined();

    const blankNote = submitPaymentSchema.parse({
      senderPhone: "01712345678",
      trxId: "BKH8X2Q9L1",
      claimedAmount: 220,
      studentNote: "   ",
    });
    expect(blankNote.studentNote).toBeUndefined();
  });

  it("rejects bad phones, ids, float amounts, and long notes", () => {
    expect(
      submitPaymentSchema.safeParse({
        senderPhone: "0171234",
        trxId: "BKH8X2Q9L1",
        claimedAmount: 220,
      }).success,
    ).toBe(false);

    expect(
      submitPaymentSchema.safeParse({
        senderPhone: "01712345678",
        trxId: "bad id!",
        claimedAmount: 220,
      }).success,
    ).toBe(false);

    expect(
      submitPaymentSchema.safeParse({
        senderPhone: "01712345678",
        trxId: "BKH8X2Q9L1",
        claimedAmount: 220.5,
      }).success,
    ).toBe(false);

    expect(
      submitPaymentSchema.safeParse({
        senderPhone: "01712345678",
        trxId: "BKH8X2Q9L1",
        claimedAmount: 220,
        studentNote: "x".repeat(501),
      }).success,
    ).toBe(false);
  });

  it("requires a human rejection reason and a money-received decision", () => {
    expect(
      rejectPaymentSchema.safeParse({ reason: "nope", moneyReceived: true })
        .success,
    ).toBe(false);
    expect(
      rejectPaymentSchema.safeParse({
        reason: "The transaction ID isn't in our statement.",
        moneyReceived: true,
      }).success,
    ).toBe(true);
    expect(
      rejectPaymentSchema.safeParse({
        reason: "The transaction ID isn't in our statement.",
      }).success,
    ).toBe(false);
  });

  it("requires transaction IDs for manual refunds and payouts", () => {
    expect(markRefundPaidSchema.safeParse({ trxId: "" }).success).toBe(false);
    expect(
      markRefundPaidSchema.safeParse({ trxId: " bkh 123 " }).success,
    ).toBe(true);
    expect(markPayoutPaidSchema.safeParse({ trxId: "BKH123" }).success).toBe(
      true,
    );
  });

  it("limits admin cancellation and no-show choices", () => {
    expect(
      adminCancelBookingSchema.safeParse({ cancelledBy: "STUDENT" }).success,
    ).toBe(true);
    expect(
      adminCancelBookingSchema.safeParse({ cancelledBy: "SOMEONE" }).success,
    ).toBe(false);
    expect(
      adminNoShowSchema.safeParse({ party: "TUTOR" }).success,
    ).toBe(true);
    expect(
      adminNoShowSchema.safeParse({ party: "ADMIN" }).success,
    ).toBe(false);
  });
});
