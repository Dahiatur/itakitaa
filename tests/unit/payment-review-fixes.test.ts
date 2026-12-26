import { beforeEach, describe, expect, it, vi } from "vitest";
import { rejectPaymentSchema } from "@/lib/validation/payment";
import { paymentReviewExpiredAdminEmail } from "@/lib/email/templates";
import { openBookingDispute } from "@/server/services/completion-service";
import { expirePaymentReviews, rejectPayment } from "@/server/services/payment-service";

vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/email/payment-emails", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendPaymentRejectedEmail: vi.fn(),
  sendPaymentReviewExpiredAdminEmail: vi.fn(),
}));

const now = new Date("2026-11-02T06:00:00.000Z");
const reason = "The amount sent does not match the booking.";

function paymentClient() {
  const tx = {
    booking: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    payment: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    refund: { create: vi.fn().mockResolvedValue({ id: "r1" }) },
    auditLog: { create: vi.fn() },
  };
  const client = {
    user: { findUnique: vi.fn().mockResolvedValue({ id: "a1", role: "ADMIN" }) },
    payment: {
      findUnique: vi.fn().mockResolvedValue({
        id: "p1",
        status: "SUBMITTED",
        amount: 220,
        amountDue: 220,
        booking: { id: "b1", code: "ITK-1", student: {} },
      }),
    },
    booking: {
      findMany: vi.fn().mockResolvedValue([
        { id: "b1", code: "ITK-1", student: {}, tutor: { user: {} }, payment: { id: "p1", amountDue: 220 } },
      ]),
    },
    $transaction: (run: (t: typeof tx) => unknown) => run(tx),
  };
  return { tx, client: client as never };
}

describe("rejecting a payment with money received", () => {
  const reject = (client: never, receivedAmount?: number) =>
    rejectPayment("a1", "p1", { reason, moneyReceived: true, receivedAmount }, { now }, client);

  it("refunds only what arrived", async () => {
    const { tx, client } = paymentClient();
    expect((await reject(client, 150)).refundAmount).toBe(150);
    expect(tx.refund.create.mock.calls[0][0].data.amount).toBe(150);
  });

  it("defaults to the amount due", async () => {
    const { client } = paymentClient();
    expect((await reject(client)).refundAmount).toBe(220);
  });

  it("refuses more than the amount due", async () => {
    const { tx, client } = paymentClient();
    await expect(reject(client, 221)).rejects.toMatchObject({ code: "INVALID_RECEIVED_AMOUNT" });
    expect(tx.refund.create).not.toHaveBeenCalled();
  });

  it("accepts only whole positive amounts", () => {
    const parse = (receivedAmount: number) =>
      rejectPaymentSchema.safeParse({ reason, moneyReceived: true, receivedAmount }).success;
    expect([0, -1, 10.5].map(parse)).toEqual([false, false, false]);
    expect(parse(1)).toBe(true);
  });
});

describe("expired payment reviews", () => {
  it("queues a refund that says the payment was never verified", async () => {
    const { tx, client } = paymentClient();
    await expirePaymentReviews({ now }, client);
    const data = tx.refund.create.mock.calls[0][0].data;
    expect(data.amount).toBe(220);
    expect(data.reason).toMatch(/^Payment review expired.*never verified.*bKash statement/);
  });

  it("says so in the admin alert", () => {
    const email = paymentReviewExpiredAdminEmail({
      bookingCode: "ITK-1",
      studentName: "Student",
      tutorName: "Tutor",
      amount: 220,
      url: "https://example.test",
    });
    for (const body of [email.html, email.text]) {
      expect(body).toContain("never verified");
      expect(body).toContain("bKash statement");
    }
  });
});

describe("raising a concern", () => {
  const updateMany = vi.fn();
  const clientFor = (startAt: Date) => {
    const tx = {
      booking: { updateMany },
      dispute: { create: vi.fn().mockResolvedValue({ id: "d1" }) },
      auditLog: { create: vi.fn() },
    };
    return {
      booking: {
        findFirst: vi.fn().mockResolvedValue({
          id: "b1",
          code: "ITK-1",
          status: "CONFIRMED",
          studentId: "s1",
          startAt,
          dispute: null,
        }),
      },
      $transaction: (run: (t: typeof tx) => unknown) => run(tx),
    } as never;
  };
  const open = (startAt: Date) =>
    openBookingDispute("s1", "b1", { reason: "TUTOR_NO_SHOW", details: "Nobody joined the call." }, { now }, clientFor(startAt));

  beforeEach(() => updateMany.mockReset().mockResolvedValue({ count: 1 }));

  it("is refused before the class starts", async () => {
    await expect(open(new Date(now.getTime() + 60_000))).rejects.toMatchObject({ code: "CLASS_NOT_STARTED" });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("is allowed from the start time, guarded in the update", async () => {
    await expect(open(now)).resolves.toMatchObject({ status: "DISPUTED" });
    expect(updateMany.mock.calls[0][0].where.startAt).toEqual({ lte: now });
  });
});
