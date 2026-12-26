import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  buildPayoutBatch,
  markTransferFailed,
  markTransferSent,
} from "@/server/services/payout-batch-service";
import {
  confirmPayoutNumberChange,
  getPayoutAccount,
  requestPayoutNumberChange,
} from "@/server/services/payout-account-service";
import { listWaitingPayouts, getTutorPayoutSummary } from "@/server/services/payout-queries";
import { markPayoutPaid } from "@/server/services/payment-service";
import { getFinanceSnapshot } from "@/server/services/finance-service";
import { latestWeeklyCutoff } from "@/lib/payouts";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

describeWithDatabase("weekly payouts and payout numbers (D081)", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });

  const userIds: string[] = [];
  const tutorIds: string[] = [];
  const bookingIds: string[] = [];
  let studentId = "";
  let adminId = "";
  let seq = 0;

  // Thursday 24 Dec 2026, 15:00 Dhaka. The batch cut-off is Sunday 20 Dec.
  const midWeek = new Date("2026-12-24T09:00:00Z");
  const lastSunday = latestWeeklyCutoff(midWeek);
  const sundayMorning = new Date("2026-12-27T03:00:00Z"); // Sun 27 Dec 09:00 Dhaka
  const thisSunday = latestWeeklyCutoff(sundayMorning);

  async function seedUser(role: "STUDENT" | "TUTOR" | "ADMIN", key: string) {
    const user = await prisma.user.create({
      data: {
        email: `d081-${key}-${suffix}@example.test`,
        passwordHash: "unused",
        name: `D081 ${key}`,
        role,
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return user;
  }

  async function seedTutor(key: string, number?: string) {
    const user = await seedUser("TUTOR", key);
    const tutor = await prisma.tutorProfile.create({
      data: {
        userId: user.id,
        slug: `d081-${key}-${suffix}`,
        bio: "A tutor for payout tests.",
        status: "APPROVED",
        ...(number
          ? {
              payoutNumber: number,
              payoutAccountName: `D081 ${key}`,
              payoutConfirmedAt: new Date("2026-11-01T00:00:00Z"),
              payoutCheckedAt: new Date("2026-11-01T00:00:00Z"),
            }
          : {}),
      },
    });
    tutorIds.push(tutor.id);
    return { userId: user.id, email: user.email, tutorId: tutor.id };
  }

  /** A completed class with a waiting payout created at `createdAt`. */
  async function completedClass(tutorId: string, amount: number, createdAt: Date) {
    seq += 1;
    const startAt = new Date(createdAt.getTime() - 14 * 3_600_000);
    const booking = await prisma.booking.create({
      data: {
        code: `ITK-D081-${seq}-${suffix.slice(0, 4).toUpperCase()}`,
        studentId,
        tutorId,
        courseName: `D081 course ${seq}`,
        startAt,
        endAt: new Date(startAt.getTime() + 3_600_000),
        durationMinutes: 60,
        hourlyRate: amount,
        sessionFee: amount,
        status: "COMPLETED",
        completedAt: createdAt,
        payment: {
          create: {
            status: "HELD",
            amount,
            amountDue: amount,
            commission: Math.floor(amount * 0.15),
            tutorPayout: amount - Math.floor(amount * 0.15),
            confirmedAt: new Date(startAt.getTime() - 86_400_000),
            trxId: `PAYIN${seq}${suffix.slice(0, 4).toUpperCase()}`,
          },
        },
      },
      include: { payment: true },
    });
    bookingIds.push(booking.id);
    const payout = await prisma.payout.create({
      data: {
        bookingId: booking.id,
        tutorId,
        amount: booking.payment!.tutorPayout,
        createdAt,
      },
    });
    return { booking, payout };
  }

  beforeAll(async () => {
    studentId = (await seedUser("STUDENT", "student")).id;
    adminId = (await seedUser("ADMIN", "admin")).id;
  }, 120_000);

  afterAll(async () => {
    await prisma.payout.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.payoutTransfer.deleteMany({ where: { tutorId: { in: tutorIds } } });
    await prisma.payoutBatch.deleteMany({ where: { transfers: { none: {} } } });
    await prisma.payoutAccountChange.deleteMany({ where: { tutorId: { in: tutorIds } } });
    await prisma.refund.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await prisma.emailLog.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
    await prisma.tutorProfile.deleteMany({ where: { id: { in: tutorIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("confirms a payout number only from the emailed link, and holds 72h after a change", async () => {
    const tutor = await seedTutor("numbers");
    let token = "";
    const send = async (input: { token: string }) => {
      token = input.token;
      return "sent" as const;
    };

    await requestPayoutNumberChange(
      tutor.userId,
      { number: "01712345678", confirmNumber: "01712345678", accountName: "D081 numbers", personalAccount: true },
      { now: midWeek, send },
      prisma,
    );
    let account = await getPayoutAccount(tutor.tutorId, { now: midWeek }, prisma);
    expect(account.number).toBeNull();
    expect(account.pending?.maskedNumber).toBe("017•••••678");

    const first = await confirmPayoutNumberChange(token, { now: midWeek }, prisma);
    expect(first.holdEndsAt).toBeNull();
    account = await getPayoutAccount(tutor.tutorId, { now: midWeek }, prisma);
    expect(account.number).toBe("01712345678");
    expect(account.changedAt).toBeNull();

    // Clicking the same link again is harmless.
    expect((await confirmPayoutNumberChange(token, { now: midWeek }, prisma)).alreadyConfirmed).toBe(true);

    // A change: the old number stays until the new link is clicked.
    await requestPayoutNumberChange(
      tutor.userId,
      { number: "01812345678", confirmNumber: "01812345678", accountName: "D081 numbers", personalAccount: true },
      { now: midWeek, send },
      prisma,
    );
    expect((await getPayoutAccount(tutor.tutorId, { now: midWeek }, prisma)).number).toBe("01712345678");
    const changed = await confirmPayoutNumberChange(token, { now: midWeek }, prisma);
    expect(changed.holdEndsAt?.getTime()).toBe(midWeek.getTime() + 72 * 3_600_000);

    account = await getPayoutAccount(tutor.tutorId, { now: midWeek }, prisma);
    expect(account.number).toBe("01812345678");
    expect(account.checkedAt).toBeNull();
    expect(account.history.map((h) => h.newNumber)).toEqual(["01812345678", "01712345678"]);

    const { payout } = await completedClass(tutor.tutorId, 300, new Date(lastSunday.getTime() - 3_600_000));
    const waiting = await listWaitingPayouts({ now: midWeek }, prisma);
    expect(waiting.find((w) => w.id === payout.id)?.hold).toBe("NUMBER_CHANGED");
  });

  it("refuses an expired or replaced link", async () => {
    const tutor = await seedTutor("expired");
    const tokens: string[] = [];
    const send = async (input: { token: string }) => {
      tokens.push(input.token);
      return "sent" as const;
    };
    const input = { number: "01912345678", confirmNumber: "01912345678", accountName: "D081 x", personalAccount: true as const };
    await requestPayoutNumberChange(tutor.userId, input, { now: midWeek, send }, prisma);
    await requestPayoutNumberChange(tutor.userId, { ...input, accountName: "D081 y" }, { now: midWeek, send }, prisma);
    await expect(confirmPayoutNumberChange(tokens[0], { now: midWeek }, prisma)).rejects.toMatchObject({
      code: "PAYOUT_LINK_EXPIRED",
    });
    await expect(
      confirmPayoutNumberChange(tokens[1], { now: new Date(midWeek.getTime() + 25 * 3_600_000) }, prisma),
    ).rejects.toMatchObject({ code: "PAYOUT_LINK_EXPIRED" });
  });

  it("builds one send per tutor from payouts before the cut-off, leaving held ones out", async () => {
    const ready = await seedTutor("ready", "01611111111");
    const noNumber = await seedTutor("nonumber");
    const a = await completedClass(ready.tutorId, 200, new Date(thisSunday.getTime() - 2 * 86_400_000));
    const b = await completedClass(ready.tutorId, 400, new Date(thisSunday.getTime() - 86_400_000));
    const late = await completedClass(ready.tutorId, 100, new Date(thisSunday.getTime() + 60_000));
    const held = await completedClass(noNumber.tutorId, 300, new Date(thisSunday.getTime() - 86_400_000));

    // Mid-week, the scheduler doesn't build last Sunday's batch late.
    expect((await buildPayoutBatch({ now: new Date(lastSunday.getTime() + 2 * 86_400_000) }, prisma)).built).toBe(false);

    const result = await buildPayoutBatch({ now: sundayMorning }, prisma);
    expect(result.built).toBe(true);
    if (!result.built) return;

    const transfer = await prisma.payoutTransfer.findUniqueOrThrow({
      where: { batchId_tutorId: { batchId: result.batchId, tutorId: ready.tutorId } },
      include: { payouts: true },
    });
    expect(transfer.amount).toBe(a.payout.amount + b.payout.amount);
    expect(transfer.payouts.map((p) => p.id).sort()).toEqual([a.payout.id, b.payout.id].sort());
    expect(transfer.toNumber).toBe("01611111111");
    expect(transfer.needsNameCheck).toBe(false);

    // The late class and the tutor without a number wait.
    const waiting = await listWaitingPayouts({ now: sundayMorning }, prisma);
    expect(waiting.find((w) => w.id === late.payout.id)?.hold).toBeNull();
    expect(waiting.find((w) => w.id === held.payout.id)?.hold).toBe("NO_NUMBER");

    // Running the scheduler again the same Sunday builds nothing new.
    const again = await buildPayoutBatch({ now: new Date(sundayMorning.getTime() + 600_000) }, prisma);
    expect(again).toMatchObject({ built: false, reason: "ALREADY_BUILT" });

    // The tutor sees it on their card.
    const summary = await getTutorPayoutSummary(ready.tutorId, { now: sundayMorning }, prisma);
    expect(summary.inBatch).toEqual({ amount: transfer.amount, count: 2 });
    expect(summary.waiting).toEqual({ amount: late.payout.amount, count: 1 });

    // A single "pay now" can't take a payout out of the batch.
    await expect(
      markPayoutPaid(adminId, a.payout.id, { trxId: "SINGLE1", toNumber: "01611111111" }, { now: sundayMorning }, prisma),
    ).rejects.toMatchObject({ code: "PAYOUT_IN_BATCH" });

    // Sending: the total must be today's, then every payout is paid with one TrxID.
    await expect(
      markTransferSent(adminId, transfer.id, { trxId: "WEEK1AAA", amount: transfer.amount + 1 }, { now: sundayMorning }, prisma),
    ).rejects.toMatchObject({ code: "TRANSFER_AMOUNT_CHANGED" });
    // A TrxID used for a student's payment is refused.
    await expect(
      markTransferSent(adminId, transfer.id, { trxId: a.booking.payment!.trxId!, amount: transfer.amount }, { now: sundayMorning }, prisma),
    ).rejects.toMatchObject({ code: "TRX_ID_ALREADY_USED" });

    const sent = await markTransferSent(
      adminId,
      transfer.id,
      { trxId: `WEEK${suffix.slice(0, 4).toUpperCase()}`, amount: transfer.amount },
      { now: sundayMorning },
      prisma,
    );
    expect(sent).toMatchObject({ amount: transfer.amount, payouts: 2 });

    const paid = await prisma.payout.findMany({ where: { transferId: transfer.id } });
    expect(paid.every((p) => p.status === "PAID" && p.trxId === `WEEK${suffix.slice(0, 4).toUpperCase()}`)).toBe(true);
    const payments = await prisma.payment.findMany({ where: { bookingId: { in: [a.booking.id, b.booking.id] } } });
    expect(payments.every((p) => p.status === "RELEASED")).toBe(true);

    // Marking twice is refused; the batch is complete; one email went out.
    await expect(
      markTransferSent(adminId, transfer.id, { trxId: "WEEK2BBB", amount: transfer.amount }, { now: sundayMorning }, prisma),
    ).rejects.toMatchObject({ code: "TRANSFER_ALREADY_PROCESSED" });
    const batch = await prisma.payoutBatch.findUniqueOrThrow({ where: { id: result.batchId } });
    const otherPending = await prisma.payoutTransfer.count({ where: { batchId: batch.id, status: "PENDING" } });
    expect(batch.completedAt !== null).toBe(otherPending === 0);
    const emails = await prisma.emailLog.count({ where: { dedupeKey: `payout-transfer:${transfer.id}:sent` } });
    expect(emails).toBe(1);

    // Another tutor can't reuse that TrxID.
    const other = await seedTutor("other", "01622222222");
    const c = await completedClass(other.tutorId, 300, new Date(sundayMorning.getTime() + 3_600_000));
    await expect(
      markPayoutPaid(adminId, c.payout.id, { trxId: `WEEK${suffix.slice(0, 4).toUpperCase()}`, toNumber: "01622222222" }, { now: sundayMorning }, prisma),
    ).rejects.toMatchObject({ code: "TRX_ID_ALREADY_USED" });
  });

  it("asks for a name check on a new number, and a failed send returns payouts to waiting", async () => {
    const tutor = await seedTutor("failed", "01633333333");
    await prisma.tutorProfile.update({ where: { id: tutor.tutorId }, data: { payoutCheckedAt: null } });
    const one = await completedClass(tutor.tutorId, 500, new Date(sundayMorning.getTime() + 2 * 3_600_000));

    const now = new Date(sundayMorning.getTime() + 3 * 3_600_000);
    const result = await buildPayoutBatch({ now, cutoffAt: now, createdById: adminId }, prisma);
    expect(result.built).toBe(true);
    if (!result.built) return;
    const transfer = await prisma.payoutTransfer.findUniqueOrThrow({
      where: { batchId_tutorId: { batchId: result.batchId, tutorId: tutor.tutorId } },
    });
    expect(transfer.needsNameCheck).toBe(true);
    await expect(
      markTransferSent(adminId, transfer.id, { trxId: "NAMECHK1", amount: transfer.amount }, { now }, prisma),
    ).rejects.toMatchObject({ code: "NAME_CHECK_NEEDED" });

    await markTransferFailed(adminId, transfer.id, { reason: "Wallet limit reached" }, { now }, prisma);
    const payout = await prisma.payout.findUniqueOrThrow({ where: { id: one.payout.id } });
    expect(payout).toMatchObject({ status: "PENDING", transferId: null });
    const failed = await prisma.payoutTransfer.findUniqueOrThrow({ where: { id: transfer.id } });
    expect(failed).toMatchObject({ status: "FAILED", failureReason: "Wallet limit reached" });

    // A tutor who changes their number after the batch was built is caught.
    const later = new Date(now.getTime() + 60_000);
    const rebuilt = await buildPayoutBatch({ now: later, cutoffAt: later, createdById: adminId }, prisma);
    if (!rebuilt.built) throw new Error("expected a batch");
    const next = await prisma.payoutTransfer.findUniqueOrThrow({
      where: { batchId_tutorId: { batchId: rebuilt.batchId, tutorId: tutor.tutorId } },
    });
    await prisma.tutorProfile.update({ where: { id: tutor.tutorId }, data: { payoutNumber: "01699999999" } });
    await expect(
      markTransferSent(adminId, next.id, { trxId: "NEWNUM01", amount: next.amount, nameChecked: true }, { now: later }, prisma),
    ).rejects.toMatchObject({ code: "PAYOUT_NUMBER_CHANGED" });
    await prisma.tutorProfile.update({ where: { id: tutor.tutorId }, data: { payoutNumber: "01633333333" } });

    // With the name ticked it goes through and the number counts as checked.
    await markTransferSent(
      adminId,
      next.id,
      { trxId: `NAME${suffix.slice(0, 4).toUpperCase()}`, amount: next.amount, nameChecked: true },
      { now: later },
      prisma,
    );
    const profile = await prisma.tutorProfile.findUniqueOrThrow({ where: { id: tutor.tutorId } });
    expect(profile.payoutCheckedAt).not.toBeNull();
  });

  it("keeps the Finance check line balanced", async () => {
    const snapshot = await getFinanceSnapshot(prisma);
    expect(snapshot.shouldHold).toBe(
      snapshot.heldForUnfinished + snapshot.owedToTutors + snapshot.refundsToSend + snapshot.itakitaaShare,
    );
    expect(snapshot.balanced).toBe(true);
  });
});
