import { describe, expect, it } from "vitest";
import {
  TUTOR_NO_SHOW_GOODWILL_BDT,
  PAYMENT_REJECTED_TERMS,
  STUDENT_CANCELLATION_LADDER,
  STUDENT_NO_SHOW_TERMS,
  TUTOR_CANCELLED_TERMS,
  TUTOR_NO_SHOW_TERMS,
  type CancellationTerms,
} from "@/config/payments";
import {
  addSessionRefund,
  commissionFor,
  completionSplit,
  computeCancellationAmounts,
  hoursBeforeStart,
  isTaka,
  percentOfTaka,
  refundTotals,
  studentCancellationTerms,
  tutorPayoutFor,
} from "@/lib/money";

const startAt = new Date("2026-11-01T10:00:00.000Z");

function nowBefore(hours: number): Date {
  return new Date(startAt.getTime() - hours * 3_600_000);
}

describe("commission and tutor payout", () => {
  it("floors 15% for round and odd session fees", () => {
    expect(commissionFor(150)).toBe(22);
    expect(tutorPayoutFor(150)).toBe(128);

    expect(commissionFor(220)).toBe(33);
    expect(tutorPayoutFor(220)).toBe(187);

    expect(commissionFor(350)).toBe(52);
    expect(tutorPayoutFor(350)).toBe(298);

    expect(commissionFor(151)).toBe(22);
    expect(tutorPayoutFor(151)).toBe(129);

    expect(commissionFor(199)).toBe(29);
    expect(tutorPayoutFor(199)).toBe(170);

    expect(commissionFor(349)).toBe(52);
    expect(tutorPayoutFor(349)).toBe(297);
  });

  it("never splits a taka into paisa", () => {
    for (const amount of [150, 151, 199, 220, 349]) {
      const split = completionSplit(amount);
      expect(Number.isInteger(split.commission)).toBe(true);
      expect(Number.isInteger(split.tutorPayout)).toBe(true);
      expect(split.commission + split.tutorPayout).toBe(amount);
    }
  });

  it("rejects non-integer and negative money", () => {
    expect(isTaka(220)).toBe(true);
    expect(isTaka(220.5)).toBe(false);
    expect(isTaka(-1)).toBe(false);
    expect(() => commissionFor(220.5)).toThrow();
    expect(() => percentOfTaka(220, 70.5)).toThrow();
  });
});

describe("student cancellation boundaries", () => {
  it("returns 100% at exactly 24 hours", () => {
    const terms = studentCancellationTerms(startAt, nowBefore(24));
    expect(terms.key).toBe("STUDENT_EARLY");
    expect(
      computeCancellationAmounts({
        amountDue: 220,
        sessionFee: 220,
        terms,
      }),
    ).toMatchObject({ refundAmount: 220, tutorCompensation: 0, platformRetained: 0 });
  });

  it("drops to 90% one second inside 24 hours", () => {
    const terms = studentCancellationTerms(
      startAt,
      nowBefore(24 - 1 / 3600),
    );
    expect(terms.key).toBe("STUDENT_4_24H");
    expect(
      computeCancellationAmounts({
        amountDue: 220,
        sessionFee: 220,
        terms,
      }),
    ).toMatchObject({ refundAmount: 198, tutorCompensation: 0, platformRetained: 22 });
  });

  it("returns 90% at exactly 4 hours", () => {
    const terms = studentCancellationTerms(startAt, nowBefore(4));
    expect(terms.key).toBe("STUDENT_4_24H");
  });

  it("drops to 70% + 10% tutor comp one second inside 4 hours", () => {
    const terms = studentCancellationTerms(startAt, nowBefore(4 - 1 / 3600));
    expect(terms.key).toBe("STUDENT_1_4H");
    expect(
      computeCancellationAmounts({
        amountDue: 220,
        sessionFee: 220,
        terms,
      }),
    ).toMatchObject({ refundAmount: 154, tutorCompensation: 22, platformRetained: 44 });
  });

  it("returns 70% at exactly 1 hour", () => {
    const terms = studentCancellationTerms(startAt, nowBefore(1));
    expect(terms.key).toBe("STUDENT_1_4H");
  });

  it("drops to 50% + 30% tutor comp one second inside 1 hour", () => {
    const terms = studentCancellationTerms(startAt, nowBefore(1 - 1 / 3600));
    expect(terms.key).toBe("STUDENT_LATE");
    expect(
      computeCancellationAmounts({
        amountDue: 220,
        sessionFee: 220,
        terms,
      }),
    ).toMatchObject({ refundAmount: 110, tutorCompensation: 66, platformRetained: 44 });
  });

  it("keeps the late rule once the session has started", () => {
    const terms = studentCancellationTerms(startAt, nowBefore(-2));
    expect(terms.key).toBe("STUDENT_LATE");
  });

  it("computes fractional hours without rounding to a boundary", () => {
    expect(hoursBeforeStart(startAt, nowBefore(23.5))).toBeCloseTo(23.5, 5);
  });
});

describe("no-show and declared cancellation rules", () => {
  it("pays the tutor the normal 1-on-1 share and refunds nothing on a student no-show", () => {
    const amounts = computeCancellationAmounts({
      amountDue: 220,
      sessionFee: 220,
      terms: STUDENT_NO_SHOW_TERMS,
    });

    expect(amounts).toMatchObject({
      refundAmount: 0,
      tutorCompensation: 187,
      platformRetained: 33,
      goodwill: 0,
      studentTotalRefund: 0,
    });
  });

  it("refunds 100% plus goodwill and no tutor money on a tutor no-show", () => {
    const amounts = computeCancellationAmounts({
      amountDue: 220,
      sessionFee: 220,
      terms: TUTOR_NO_SHOW_TERMS,
    });

    expect(amounts).toMatchObject({
      refundAmount: 220,
      tutorCompensation: 0,
      platformRetained: 0,
      goodwill: TUTOR_NO_SHOW_GOODWILL_BDT,
      studentTotalRefund: 240,
    });
    expect(amounts.refundAmount + amounts.tutorCompensation).toBe(
      amounts.amountDue,
    );
  });

  it("gives a full refund and no payout on a tutor cancellation or rejected payment", () => {
    for (const terms of [TUTOR_CANCELLED_TERMS, PAYMENT_REJECTED_TERMS]) {
      const amounts = computeCancellationAmounts({
        amountDue: 220,
        sessionFee: 220,
        terms,
      });
      expect(amounts.refundAmount).toBe(220);
      expect(amounts.tutorCompensation).toBe(0);
      expect(amounts.platformRetained).toBe(0);
    }
  });
});

describe("refund split invariant and odd fees", () => {
  const allTerms: CancellationTerms[] = [
    ...STUDENT_CANCELLATION_LADDER,
    STUDENT_NO_SHOW_TERMS,
    TUTOR_NO_SHOW_TERMS,
    TUTOR_CANCELLED_TERMS,
    PAYMENT_REJECTED_TERMS,
  ];

  it("keeps refund + tutor comp + platform retained equal to amountDue", () => {
    for (const fee of [150, 151, 199, 220, 349]) {
      for (const terms of allTerms) {
        const amounts = computeCancellationAmounts({
          amountDue: fee,
          sessionFee: fee,
          terms,
        });

        expect(
          amounts.refundAmount +
            amounts.tutorCompensation +
            amounts.platformRetained,
        ).toBe(fee);
        expect(amounts.studentTotalRefund).toBe(
          amounts.refundAmount + amounts.goodwill,
        );
      }
    }
  });

  it("floors odd-fee percentages instead of over-refunding", () => {
    const at24 = computeCancellationAmounts({
      amountDue: 151,
      sessionFee: 151,
      terms: STUDENT_CANCELLATION_LADDER[0],
    });
    expect(at24.refundAmount).toBe(151);

    const at4 = computeCancellationAmounts({
      amountDue: 151,
      sessionFee: 151,
      terms: STUDENT_CANCELLATION_LADDER[1],
    });
    expect(at4.refundAmount).toBe(135);
    expect(at4.platformRetained).toBe(16);

    const at1 = computeCancellationAmounts({
      amountDue: 151,
      sessionFee: 151,
      terms: STUDENT_CANCELLATION_LADDER[2],
    });
    expect(at1.refundAmount).toBe(105);
    expect(at1.tutorCompensation).toBe(15);
    expect(at1.platformRetained).toBe(31);

    const late = computeCancellationAmounts({
      amountDue: 151,
      sessionFee: 151,
      terms: STUDENT_CANCELLATION_LADDER[3],
    });
    expect(late.refundAmount).toBe(75);
    expect(late.tutorCompensation).toBe(45);
    expect(late.platformRetained).toBe(31);
  });

  it("caps tutor compensation when amountDue is below sessionFee", () => {
    const amounts = computeCancellationAmounts({
      amountDue: 100,
      sessionFee: 220,
      terms: STUDENT_CANCELLATION_LADDER[3],
    });

    expect(amounts.refundAmount).toBe(50);
    expect(amounts.tutorCompensation).toBe(50);
    expect(amounts.platformRetained).toBe(0);
    expect(
      amounts.refundAmount + amounts.tutorCompensation + amounts.platformRetained,
    ).toBe(100);
  });
});

describe("refund totals", () => {
  it("counts only paid session refunds towards refundedAmount", () => {
    const totals = refundTotals([
      { kind: "SESSION", amount: 100, status: "PAID" },
      { kind: "SESSION", amount: 50, status: "PENDING" },
      { kind: "GOODWILL", amount: 20, status: "PAID" },
      { kind: "GOODWILL", amount: 20, status: "PENDING" },
    ]);

    expect(totals).toEqual({
      sessionPaid: 100,
      sessionPending: 50,
      goodwillPaid: 20,
      goodwillPending: 20,
      refundedAmount: 100,
      totalPaid: 120,
    });
  });

  it("refuses to refund more than the student paid", () => {
    expect(addSessionRefund(100, 50, 200)).toBe(150);
    expect(() => addSessionRefund(100, 150, 200)).toThrow(
      /cannot exceed/i,
    );
  });
});
