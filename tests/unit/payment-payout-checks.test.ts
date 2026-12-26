import { describe, expect, it, vi } from "vitest";
import { cancelConfirmedBooking, confirmPayment, markPayoutPaid } from "@/server/services/payment-service";
import { markTransferSent } from "@/server/services/payout-batch-service";

vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/email/payment-emails", () => ({
  sendBookingCancelledEmail: vi.fn().mockResolvedValue(undefined),
  sendPaymentConfirmedEmails: vi.fn().mockResolvedValue(undefined),
  sendPayoutSentEmail: vi.fn(),
}));
vi.mock("@/lib/email/payout-emails", () => ({ sendPayoutBatchSentEmail: vi.fn() }));

const now = new Date("2026-11-02T06:00:00.000Z");
const later = new Date("2026-11-09T06:00:00.000Z");
const admin = { findUnique: vi.fn().mockResolvedValue({ id: "a1", role: "ADMIN" }) };
const goodUser = { isBanned: false, suspendedUntil: null, fraudWatchAt: null };
const goodTutor = {
  status: "APPROVED",
  payoutNumber: "01611111111",
  payoutAccountName: "Rahim",
  payoutConfirmedAt: new Date("2026-10-01"),
  payoutChangedAt: null,
  payoutCheckedAt: new Date("2026-10-02"),
  user: goodUser,
};
const many = () => vi.fn().mockResolvedValue([]);
const one = () => vi.fn().mockResolvedValue(null);

describe("cancellation count", () => {
  async function cancel(by: "STUDENT" | "TUTOR" | "ADMIN") {
    const tx = {
      booking: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      tutorProfile: { update: vi.fn() },
      refund: { create: vi.fn().mockResolvedValue({ id: "r1" }) },
      payout: { create: vi.fn().mockResolvedValue({ id: "o1" }) },
      payment: { updateMany: vi.fn() },
      auditLog: { create: vi.fn() },
    };
    const client = {
      user: admin,
      booking: {
        findUnique: vi.fn().mockResolvedValue({
          id: "b1",
          code: "ITK-1",
          status: "CONFIRMED",
          startAt: later,
          sessionFee: 220,
          studentId: "s1",
          tutorId: "t1",
          student: {},
          tutor: { userId: "u1", user: {} },
          payment: { id: "p1", status: "HELD", amountDue: 220 },
        }),
      },
      $transaction: (run: (t: typeof tx) => unknown) => run(tx),
    };
    const actor = by === "STUDENT" ? "s1" : by === "TUTOR" ? "u1" : "a1";
    await cancelConfirmedBooking(actor, "b1", by, { now }, client as never);
    return tx.tutorProfile.update.mock.calls.length;
  }

  it("counts only the tutor's own cancellations", async () => {
    expect([await cancel("STUDENT"), await cancel("ADMIN"), await cancel("TUTOR")]).toEqual([0, 0, 1]);
  });
});

describe("team cancelling one group-class seat", () => {
  it("won't do it as the tutor, who misses the whole class", async () => {
    const client = {
      user: admin,
      booking: {
        findUnique: vi.fn().mockResolvedValue({ status: "CONFIRMED", startAt: later, cohortId: "c1" }),
      },
    };
    await expect(
      cancelConfirmedBooking("a1", "b1", "TUTOR", { now, byAdmin: true }, client as never),
    ).rejects.toMatchObject({ code: "CANCEL_WHOLE_CLASS" });
  });
});

describe("confirming a payment", () => {
  function setup({ status = "APPROVED", isBanned = false, raced = false } = {}) {
    const tx = {
      $executeRaw: vi.fn(),
      $queryRaw: vi.fn().mockResolvedValue([{ meetLink: "m" }]),
      payment: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findMany: vi
          .fn()
          .mockResolvedValue(
            raced ? [{ id: "p2", trxId: "ABC123", providerRef: null, status: "HELD", booking: { code: "ITK-2" } }] : [],
          ),
      },
      refund: { findMany: many() },
      payout: { findMany: many() },
      booking: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      auditLog: { create: vi.fn() },
    };
    const client = {
      user: admin,
      payment: {
        findUnique: vi.fn().mockResolvedValue({
          id: "p1",
          status: "SUBMITTED",
          trxId: "ABC123",
          amount: 220,
          amountDue: 220,
          booking: {
            id: "b1",
            code: "ITK-1",
            startAt: later,
            commissionPercent: 15,
            cohort: null,
            student: {},
            tutor: { id: "t1", status, meetLink: "m", user: { isBanned, suspendedUntil: null } },
          },
        }),
        findMany: many(),
      },
      refund: { findMany: many() },
      payout: { findMany: many() },
      $transaction: (run: (t: typeof tx) => unknown) => run(tx),
    };
    return { tx, client: client as never };
  }

  it("needs an explicit yes for a banned or paused tutor", async () => {
    for (const restriction of [{ isBanned: true }, { status: "SUSPENDED" }]) {
      const { tx, client } = setup(restriction);
      await expect(confirmPayment("a1", "p1", { now }, client)).rejects.toMatchObject({ code: "TUTOR_RESTRICTED" });
      expect(tx.payment.updateMany).not.toHaveBeenCalled();
      await confirmPayment("a1", "p1", { now, allowRestrictedTutor: true }, client);
      expect(tx.payment.updateMany).toHaveBeenCalled();
    }
  });

  it("rechecks the TrxID under the lock", async () => {
    const { tx, client } = setup({ raced: true });
    await expect(confirmPayment("a1", "p1", { now }, client)).rejects.toMatchObject({ code: "TRX_ID_USED_ELSEWHERE" });
    expect(tx.$executeRaw).toHaveBeenCalled();
    expect(tx.payment.updateMany).not.toHaveBeenCalled();
  });
});

describe("pay now", () => {
  function setup(tutor = goodTutor) {
    const tx = {
      $executeRaw: vi.fn(),
      payout: { findFirst: one(), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      refund: { findFirst: one(), count: vi.fn().mockResolvedValue(0) },
      payment: { findFirst: one(), update: vi.fn() },
      payoutTransfer: { findFirst: one() },
      tutorProfile: { findUniqueOrThrow: vi.fn().mockResolvedValue(tutor) },
      booking: { findUniqueOrThrow: vi.fn().mockResolvedValue({ dispute: null }) },
      auditLog: { create: vi.fn() },
    };
    const client = {
      user: admin,
      payout: {
        findUnique: vi.fn().mockResolvedValue({
          id: "o1",
          amount: 187,
          status: "PENDING",
          bookingId: "b1",
          tutorId: "t1",
          transfer: null,
          booking: { id: "b1", code: "ITK-1", payment: null },
          tutor: { user: {} },
        }),
      },
      $transaction: (run: (t: typeof tx) => unknown) => run(tx),
    };
    const pay = (extra: { toNumber?: string; overrideHold?: boolean } = {}) =>
      markPayoutPaid("a1", "o1", { trxId: "PAY12345", toNumber: "01611111111", ...extra }, { now }, client as never);
    return { tx, pay };
  }

  it("refuses a held payout unless overridden, and audits the override", async () => {
    const { tx, pay } = setup({ ...goodTutor, user: { ...goodUser, isBanned: true } });
    await expect(pay()).rejects.toMatchObject({ code: "PAYOUT_ON_HOLD" });
    expect(tx.payout.updateMany).not.toHaveBeenCalled();
    await pay({ overrideHold: true });
    expect(tx.auditLog.create.mock.calls[0][0].data.metadata.holdOverridden).toBe("ACCOUNT_RESTRICTED");
  });

  it("refuses a number that differs from the one on the page", async () => {
    const { tx, pay } = setup();
    await expect(pay({ toNumber: "01699999999", overrideHold: true })).rejects.toMatchObject({
      code: "PAYOUT_NUMBER_CHANGED",
    });
    expect(tx.payout.updateMany).not.toHaveBeenCalled();
  });
});

describe("sending a weekly transfer", () => {
  function setup(tutor: object = goodTutor, dispute: { status: string } | null = null) {
    const tx = {
      $executeRaw: vi.fn(),
      payout: {
        findFirst: one(),
        findMany: vi.fn().mockResolvedValue([
          { id: "o1", amount: 187, bookingId: "b1", booking: { code: "ITK-1", courseName: "c", cohort: null, dispute } },
        ]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      refund: { findFirst: one(), groupBy: many() },
      payment: { findFirst: one(), updateMany: vi.fn() },
      payoutTransfer: {
        findFirst: one(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        count: vi.fn().mockResolvedValue(1),
      },
      tutorProfile: { findUniqueOrThrow: vi.fn().mockResolvedValue(tutor), updateMany: vi.fn() },
      auditLog: { create: vi.fn() },
    };
    const client = {
      user: admin,
      payoutTransfer: {
        findUnique: vi.fn().mockResolvedValue({
          id: "x1",
          batchId: "w1",
          tutorId: "t1",
          status: "PENDING",
          toNumber: "01611111111",
          accountName: "Rahim",
          needsNameCheck: false,
          tutor: { user: {} },
        }),
      },
      $transaction: (run: (t: typeof tx) => unknown) => run(tx),
    };
    const send = (extra: { nameChecked?: boolean; accountName?: string; overrideHold?: boolean } = {}) =>
      markTransferSent("a1", "x1", { trxId: "WEEK1234", amount: 187, ...extra }, { now }, client as never);
    return { tx, send };
  }

  it("asks for a fresh name check when the account name changed", async () => {
    const { tx, send } = setup({ ...goodTutor, payoutAccountName: "Karim", payoutCheckedAt: null });
    await expect(send()).rejects.toMatchObject({ code: "NAME_CHECK_NEEDED" });
    // A tick against the old name doesn't count.
    await expect(send({ nameChecked: true, accountName: "Rahim" })).rejects.toMatchObject({
      code: "NAME_CHECK_NEEDED",
    });
    expect(tx.payoutTransfer.updateMany).not.toHaveBeenCalled();
    await expect(send({ nameChecked: true, accountName: "Karim" })).resolves.toMatchObject({ amount: 187 });
  });

  it.each([
    ["banned", { ...goodTutor, user: { ...goodUser, isBanned: true } }, null],
    ["fraud watch", { ...goodTutor, user: { ...goodUser, fraudWatchAt: now } }, null],
    ["disputed", goodTutor, { status: "OPEN" }],
  ])("refuses a %s hold unless overridden", async (_, tutor, dispute) => {
    const { tx, send } = setup(tutor, dispute);
    await expect(send()).rejects.toMatchObject({ code: "PAYOUT_ON_HOLD" });
    expect(tx.payoutTransfer.updateMany).not.toHaveBeenCalled();
    await send({ overrideHold: true });
    expect(tx.auditLog.create.mock.calls[0][0].data.metadata.holdOverridden).toBeTruthy();
  });
});
