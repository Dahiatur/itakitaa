import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, type BookingStatus, type PaymentStatus } from "@prisma/client";
import { getBookingForParticipant } from "@/server/services/booking-service";
import {
  cancelConfirmedBooking,
  confirmPayment,
  expirePaymentReviews,
  markNoShow,
  markPayoutPaid,
  markRefundPaid,
  rejectPayment,
  submitPayment,
  markBookingRefundsPaid,
} from "@/server/services/payment-service";
import { addDisputeStatement } from "@/server/services/dispute-service";
import {
  confirmStatementMatches,
  matchStatementForAdmin,
} from "@/server/services/statement-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

type SeededUser = { id: string; email: string };

describeWithDatabase("manual payments, refunds, and payouts", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });

  const userIds: string[] = [];
  const profileIds: string[] = [];
  const bookingIds: string[] = [];

  let student: SeededUser;
  let otherStudent: SeededUser;
  let tutor: SeededUser;
  let admin: SeededUser;
  let tutorProfileId = "";
  let tutorMeetLink = "";
  let bookingSequence = 0;

  const baseNow = new Date("2026-11-02T06:00:00.000Z");

  process.env.ADMIN_EMAIL =
    process.env.ADMIN_EMAIL || "m5-admin-alerts@example.test";

  async function seedUser(options: {
    key: string;
    role: "STUDENT" | "TUTOR" | "ADMIN";
  }): Promise<SeededUser> {
    const email = `m5-${options.key}-${suffix}@example.test`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "not-used-in-this-test",
        name: `M5 ${options.key} ${suffix}`,
        role: options.role,
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return { id: user.id, email };
  }

  async function seedBooking(options: {
    status: BookingStatus;
    paymentStatus?: PaymentStatus;
    amount?: number;
    startAt?: Date;
    holdExpiresAt?: Date | null;
    reviewExpiresAt?: Date | null;
  }) {
    bookingSequence += 1;
    const amount = options.amount ?? 220;
    const startAt =
      options.startAt ??
      new Date(baseNow.getTime() + (48 + bookingSequence * 2) * 3_600_000);

    const booking = await prisma.booking.create({
      data: {
        code: `ITK-M5-${bookingSequence}-${suffix.slice(0, 4).toUpperCase()}`,
        studentId: student.id,
        tutorId: tutorProfileId,
        courseName: `M5 Course ${suffix}`,
        startAt,
        endAt: new Date(startAt.getTime() + 60 * 60_000),
        durationMinutes: 60,
        hourlyRate: amount,
        sessionFee: amount,
        status: options.status,
        holdExpiresAt:
          options.holdExpiresAt === undefined
            ? options.status === "PENDING_PAYMENT"
              ? new Date(baseNow.getTime() + 15 * 60_000)
              : null
            : options.holdExpiresAt,
        paymentReviewExpiresAt: options.reviewExpiresAt ?? null,
        payment: {
          create: {
            provider: "MANUAL",
            status: options.paymentStatus ?? "PENDING",
            amount,
            amountDue: amount,
            commission: 0,
            tutorPayout: amount,
          },
        },
      },
      include: { payment: true },
    });

    bookingIds.push(booking.id);
    return booking;
  }

  async function submittedBooking(amount = 220, startAt?: Date) {
    const booking = await seedBooking({
      status: "PAYMENT_SUBMITTED",
      paymentStatus: "SUBMITTED",
      amount,
      startAt,
      reviewExpiresAt: new Date(baseNow.getTime() + 12 * 3_600_000),
    });
    await prisma.payment.update({
      where: { bookingId: booking.id },
      data: {
        senderPhone: "01712345678",
        trxId: `BKH${bookingSequence}${suffix.slice(0, 4).toUpperCase()}`,
        claimedAmount: amount,
        submittedAt: baseNow,
      },
    });
    return booking;
  }

  async function confirmedBooking(amount = 220, startAt?: Date) {
    const booking = await seedBooking({
      status: "CONFIRMED",
      paymentStatus: "HELD",
      amount,
      startAt,
    });
    await prisma.payment.update({
      where: { bookingId: booking.id },
      data: {
        commission: Math.floor((amount * 15) / 100),
        tutorPayout: amount - Math.floor((amount * 15) / 100),
      },
    });
    return booking;
  }

  beforeAll(async () => {
    student = await seedUser({ key: "student", role: "STUDENT" });
    otherStudent = await seedUser({ key: "other", role: "STUDENT" });
    tutor = await seedUser({ key: "tutor", role: "TUTOR" });
    admin = await seedUser({ key: "admin", role: "ADMIN" });

    tutorMeetLink = `https://meet.google.com/m5-${suffix}`;
    const profile = await prisma.tutorProfile.create({
      data: {
        userId: tutor.id,
        slug: `m5-tutor-${suffix}`,
        bio: "A calm tutor for M5 payment tests, with enough detail to look like a real profile.",
        hourlyRate: 220,
        meetLink: tutorMeetLink,
        status: "APPROVED",
        approvedAt: new Date(),
      },
    });
    tutorProfileId = profile.id;
    profileIds.push(profile.id);
  }, 120_000);

  afterAll(async () => {
    if (bookingIds.length > 0) {
      await prisma.refund.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.payout.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.strike.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.emailLog.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.sessionJoinLog.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.disputeStatement.deleteMany({
        where: { dispute: { bookingId: { in: bookingIds } } },
      });
      await prisma.dispute.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.payment.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }

    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: { in: userIds } },
          { entityId: { in: bookingIds } },
          { entityType: "Booking", entityId: { in: bookingIds } },
        ],
      },
    });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  }, 120_000);

  it(
    "submits payment evidence once and refuses a duplicate or a lapsed hold",
    async () => {
      const booking = await seedBooking({
        status: "PENDING_PAYMENT",
        paymentStatus: "PENDING",
      });

      const result = await submitPayment(
        booking.id,
        student.id,
        {
          senderPhone: "01712345678",
          trxId: " bkh8x2q9l1 ",
          claimedAmount: 220,
          studentNote: "Sent from my father's phone.",
        },
        { now: baseNow },
        prisma,
      );

      expect(result.status).toBe("PAYMENT_SUBMITTED");
      expect(result.reviewExpiresAt.toISOString()).toBe(
        new Date(baseNow.getTime() + 12 * 3_600_000).toISOString(),
      );

      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: { payment: true },
      });
      expect(row.status).toBe("PAYMENT_SUBMITTED");
      expect(row.payment?.status).toBe("SUBMITTED");
      expect(row.payment?.senderPhone).toBe("01712345678");
      expect(row.payment?.trxId).toBe("BKH8X2Q9L1");
      expect(row.payment?.claimedAmount).toBe(220);
      expect(row.payment?.submittedAt?.toISOString()).toBe(
        baseNow.toISOString(),
      );

      await expect(
        submitPayment(
          booking.id,
          student.id,
          {
            senderPhone: "01712345678",
            trxId: "BKH8X2Q9L1",
            claimedAmount: 220,
          },
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "PAYMENT_ALREADY_SUBMITTED" });

      const lapsed = await seedBooking({
        status: "PENDING_PAYMENT",
        paymentStatus: "PENDING",
        holdExpiresAt: new Date(baseNow.getTime() - 60_000),
      });

      await expect(
        submitPayment(
          lapsed.id,
          student.id,
          {
            senderPhone: "01712345678",
            trxId: "BKHLAPSED1",
            claimedAmount: 220,
          },
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "HOLD_EXPIRED" });
    },
    90_000,
  );

  it(
    "confirms once, snapshots the Meet link, and stays idempotent on a second confirm",
    async () => {
      const booking = await submittedBooking(220);

      const before = await getBookingForParticipant(
        booking.id,
        student.id,
        prisma,
      );
      expect(before?.meetLink).toBeNull();

      const first = await confirmPayment(admin.id, booking.payment!.id, {
        now: baseNow,
      }, prisma);
      expect(first.alreadyConfirmed).toBe(false);
      expect(first.commission).toBe(33);
      expect(first.tutorPayout).toBe(187);
      expect(first.meetLink).toBe(tutorMeetLink);

      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: { payment: true, payout: true },
      });
      expect(row.status).toBe("CONFIRMED");
      expect(row.meetLink).toBe(tutorMeetLink);
      expect(row.holdExpiresAt).toBeNull();
      expect(row.paymentReviewExpiresAt).toBeNull();
      expect(row.payment?.status).toBe("HELD");
      expect(row.payment?.commission).toBe(33);
      expect(row.payment?.tutorPayout).toBe(187);
      expect(row.payment?.confirmedById).toBe(admin.id);
      expect(row.payout).toBeNull();

      const after = await getBookingForParticipant(
        booking.id,
        student.id,
        prisma,
      );
      expect(after?.meetLink).toBe(tutorMeetLink);

      const confirmedEmails = await prisma.emailLog.count({
        where: { bookingId: booking.id, type: "PAYMENT_CONFIRMED" },
      });
      expect(confirmedEmails).toBe(2);

      const second = await confirmPayment(admin.id, booking.payment!.id, {
        now: baseNow,
      }, prisma);
      expect(second.alreadyConfirmed).toBe(true);
      expect(
        await prisma.emailLog.count({
          where: { bookingId: booking.id, type: "PAYMENT_CONFIRMED" },
        }),
      ).toBe(2);
    },
    90_000,
  );

  it(
    "rejects a payment without money and refuses to reject it twice",
    async () => {
      const booking = await submittedBooking(220);

      const result = await rejectPayment(
        admin.id,
        booking.payment!.id,
        {
          reason: "The transaction ID doesn't appear in our bKash statement.",
          moneyReceived: false,
        },
        { now: baseNow },
        prisma,
      );

      expect(result.status).toBe("FAILED");
      expect(result.refundAmount).toBe(0);

      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: { payment: true, refunds: true },
      });
      expect(row.status).toBe("EXPIRED");
      expect(row.cancellationReason).toBe("PAYMENT_REJECTED");
      expect(row.payment?.status).toBe("FAILED");
      expect(row.refunds).toHaveLength(0);

      await expect(
        rejectPayment(
          admin.id,
          booking.payment!.id,
          {
            reason: "Trying to reject the same payment again.",
            moneyReceived: false,
          },
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "PAYMENT_NOT_SUBMITTED" });
    },
    90_000,
  );

  it(
    "rejects money received, creates one refund, and marks it fully refunded",
    async () => {
      const booking = await submittedBooking(220);

      const result = await rejectPayment(
        admin.id,
        booking.payment!.id,
        {
          reason: "The claimed amount was ৳200 but the booking is ৳220.",
          moneyReceived: true,
        },
        { now: baseNow },
        prisma,
      );
      expect(result.status).toBe("REFUND_PENDING");
      expect(result.refundAmount).toBe(220);

      const refunds = await prisma.refund.findMany({
        where: { bookingId: booking.id },
      });
      expect(refunds).toHaveLength(1);
      expect(refunds[0]).toMatchObject({
        kind: "SESSION",
        amount: 220,
        status: "PENDING",
      });

      const paid = await markRefundPaid(
        admin.id,
        refunds[0].id,
        { trxId: "BKHREFUND01" },
        { now: baseNow },
        prisma,
      );
      expect(paid.refundedAmount).toBe(220);
      expect(paid.paymentStatus).toBe("REFUNDED");

      await expect(
        markRefundPaid(
          admin.id,
          refunds[0].id,
          { trxId: "BKHREFUND01" },
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "REFUND_ALREADY_PROCESSED" });
    },
    90_000,
  );

  it(
    "expires a review once, creates exactly one refund, and frees the slot",
    async () => {
      const startAt = new Date(baseNow.getTime() + 30 * 3_600_000);
      const booking = await seedBooking({
        status: "PAYMENT_SUBMITTED",
        paymentStatus: "SUBMITTED",
        startAt,
        reviewExpiresAt: new Date(baseNow.getTime() - 60_000),
      });

      const first = await expirePaymentReviews({ now: baseNow }, prisma);
      expect(first.expired).toBe(1);

      const second = await expirePaymentReviews({ now: baseNow }, prisma);
      expect(second.expired).toBe(0);

      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: { payment: true, refunds: true },
      });
      expect(row.status).toBe("EXPIRED");
      expect(row.cancellationReason).toBe("PAYMENT_REVIEW_EXPIRED");
      expect(row.payment?.status).toBe("REFUND_PENDING");
      expect(row.refunds).toHaveLength(1);
      expect(row.refunds[0]).toMatchObject({ kind: "SESSION", amount: 220 });

      expect(
        await prisma.emailLog.count({
          where: {
            bookingId: booking.id,
            dedupeKey: `booking:${booking.id}:payment_review_expired_admin`,
          },
        }),
      ).toBe(1);

      // The partial unique index no longer blocks this tutor/time.
      const rebook = await prisma.booking.create({
        data: {
          code: `ITK-M5-RE-${suffix.slice(0, 4).toUpperCase()}`,
          studentId: otherStudent.id,
          tutorId: tutorProfileId,
          courseName: "Rebooked after expiry",
          startAt,
          endAt: new Date(startAt.getTime() + 3_600_000),
          hourlyRate: 220,
          sessionFee: 220,
          status: "PENDING_PAYMENT",
          holdExpiresAt: new Date(baseNow.getTime() + 15 * 60_000),
        },
      });
      bookingIds.push(rebook.id);
      expect(rebook.id).toBeTruthy();
    },
    90_000,
  );

  it(
    "cancels a confirmed booking, refunds 70%, and pays 10% tutor compensation",
    async () => {
      const startAt = new Date(baseNow.getTime() + 2 * 3_600_000);
      const booking = await confirmedBooking(220, startAt);

      const result = await cancelConfirmedBooking(
        student.id,
        booking.id,
        "STUDENT",
        { now: baseNow },
        prisma,
      );

      expect(result.amounts).toMatchObject({
        refundAmount: 154,
        tutorCompensation: 22,
        platformRetained: 44,
        refundPercent: 70,
        tutorCompPercent: 10,
      });

      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: { payment: true, refunds: true, payout: true },
      });
      expect(row.status).toBe("CANCELLED");
      expect(row.cancellationReason).toBe("STUDENT_1_4H");
      expect(row.payment?.status).toBe("REFUND_PENDING");
      expect(row.refunds).toHaveLength(1);
      expect(row.refunds[0]).toMatchObject({
        kind: "SESSION",
        amount: 154,
        status: "PENDING",
      });
      expect(row.payout).toMatchObject({ amount: 22, status: "PENDING" });

      await expect(
        cancelConfirmedBooking(
          student.id,
          booking.id,
          "STUDENT",
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "CANNOT_CANCEL_CONFIRMED" });

      const refundPaid = await markRefundPaid(
        admin.id,
        row.refunds[0].id,
        { trxId: "BKHREFUND02" },
        { now: baseNow },
        prisma,
      );
      expect(refundPaid.refundedAmount).toBe(154);
      expect(refundPaid.paymentStatus).toBe("PARTIALLY_REFUNDED");

      const payoutPaid = await markPayoutPaid(
        admin.id,
        row.payout!.id,
        { trxId: "BKHPAYOUT01", toNumber: null, overrideHold: true },
        { now: baseNow },
        prisma,
      );
      expect(payoutPaid.paymentStatus).toBe("PARTIALLY_REFUNDED");

      const payment = await prisma.payment.findUniqueOrThrow({
        where: { bookingId: booking.id },
      });
      expect(payment.refundedAmount).toBe(154);
      expect(payment.status).toBe("PARTIALLY_REFUNDED");
    },
    90_000,
  );

  it(
    "lets the team cancel for the student or the tutor, under that side's rule",
    async () => {
      const forStudent = await confirmedBooking(220, new Date(baseNow.getTime() + 2 * 3_600_000));
      const studentResult = await cancelConfirmedBooking(
        admin.id,
        forStudent.id,
        "STUDENT",
        { now: baseNow, byAdmin: true },
        prisma,
      );
      expect(studentResult.amounts).toMatchObject({ refundAmount: 154, tutorCompensation: 22 });

      const before = await prisma.tutorProfile.findUniqueOrThrow({ where: { id: tutorProfileId } });
      const forTutor = await confirmedBooking(220);
      const tutorResult = await cancelConfirmedBooking(
        admin.id,
        forTutor.id,
        "TUTOR",
        { now: baseNow, byAdmin: true },
        prisma,
      );
      expect(tutorResult.amounts).toMatchObject({ refundAmount: 220, tutorCompensation: 0 });
      const after = await prisma.tutorProfile.findUniqueOrThrow({ where: { id: tutorProfileId } });
      expect(after.sessionsCancelled).toBe(before.sessionsCancelled + 1);

      const notTeam = await confirmedBooking(220);
      await expect(
        cancelConfirmedBooking(
          otherStudent.id,
          notTeam.id,
          "STUDENT",
          { now: baseNow, byAdmin: true },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    },
    90_000,
  );

  it(
    "applies a student no-show (0% refund, normal tutor payout) and releases the payment",
    async () => {
      const booking = await confirmedBooking(220);

      const result = await markNoShow(
        admin.id,
        booking.id,
        { party: "STUDENT", note: "Student never joined the Meet." },
        { now: booking.startAt },
        prisma,
      );

      expect(result.amounts).toMatchObject({
        refundAmount: 0,
        tutorCompensation: 187,
        platformRetained: 33,
      });

      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: { payment: true, refunds: true, payout: true },
      });
      expect(row.status).toBe("CANCELLED");
      expect(row.cancellationReason).toBe("STUDENT_NO_SHOW");
      expect(row.refunds).toHaveLength(0);
      expect(row.payout).toMatchObject({ amount: 187, status: "PENDING" });
      expect(row.payment?.status).toBe("HELD");

      await markPayoutPaid(
        admin.id,
        row.payout!.id,
        { trxId: "BKHPAYOUT02", toNumber: null, overrideHold: true },
        { now: baseNow },
        prisma,
      );

      const payment = await prisma.payment.findUniqueOrThrow({
        where: { bookingId: booking.id },
      });
      expect(payment.status).toBe("RELEASED");

      await expect(
        markNoShow(
          admin.id,
          booking.id,
          { party: "STUDENT" },
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "CANNOT_DECLARE_NO_SHOW" });
    },
    90_000,
  );

  it(
    "applies a tutor no-show with 100% + goodwill, no payout, and a NO_SHOW strike",
    async () => {
      const booking = await confirmedBooking(220);

      const result = await markNoShow(
        admin.id,
        booking.id,
        { party: "TUTOR", note: "Tutor confirmed they could not join." },
        { now: booking.startAt },
        prisma,
      );

      expect(result.amounts).toMatchObject({
        refundAmount: 220,
        goodwill: 20,
        studentTotalRefund: 240,
        tutorCompensation: 0,
        platformRetained: 0,
      });
      expect(result.strikeId).not.toBeNull();

      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: { payment: true, refunds: true, payout: true, strikes: true },
      });
      expect(row.status).toBe("CANCELLED");
      expect(row.cancellationReason).toBe("TUTOR_NO_SHOW");
      expect(row.payout).toBeNull();
      expect(row.payment?.status).toBe("REFUND_PENDING");
      expect(row.refunds).toHaveLength(2);
      expect(row.refunds.map((refund) => refund.kind).sort()).toEqual([
        "GOODWILL",
        "SESSION",
      ]);
      expect(row.strikes).toHaveLength(1);
      expect(row.strikes[0]).toMatchObject({ type: "NO_SHOW" });

      const profile = await prisma.tutorProfile.findUniqueOrThrow({
        where: { id: tutorProfileId },
      });
      expect(profile.noShowCount).toBe(1);
    },
    90_000,
  );

  it(
    "guards admin money actions and participant ownership",
    async () => {
      const submitted = await submittedBooking(220);
      const confirmed = await confirmedBooking(220);

      await expect(
        confirmPayment(student.id, submitted.payment!.id, { now: baseNow }, prisma),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      await expect(
        markNoShow(
          student.id,
          confirmed.id,
          { party: "TUTOR" },
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      await expect(
        cancelConfirmedBooking(
          student.id,
          confirmed.id,
          "ADMIN",
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      await expect(
        cancelConfirmedBooking(
          otherStudent.id,
          confirmed.id,
          "STUDENT",
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });

      await expect(
        confirmPayment(admin.id, submitted.payment!.id, { now: baseNow }, prisma),
      ).resolves.toMatchObject({ alreadyConfirmed: false });
    },
    90_000,
  );

  it(
    "rejects confirming or rejecting a payment that is still pending",
    async () => {
      const pending = await seedBooking({
        status: "PENDING_PAYMENT",
        paymentStatus: "PENDING",
      });

      await expect(
        confirmPayment(admin.id, pending.payment!.id, { now: baseNow }, prisma),
      ).rejects.toMatchObject({ code: "PAYMENT_NOT_SUBMITTED" });

      await expect(
        rejectPayment(
          admin.id,
          pending.payment!.id,
          { reason: "This payment was never submitted.", moneyReceived: false },
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "PAYMENT_NOT_SUBMITTED" });
    },
    90_000,
  );

  it(
    "rejects a duplicate payout paid transition",
    async () => {
      const booking = await confirmedBooking(220);
      const result = await markNoShow(
        admin.id,
        booking.id,
        { party: "STUDENT", note: "Tutor waited 30 minutes; student never came." },
        { now: booking.startAt },
        prisma,
      );

      await markPayoutPaid(
        admin.id,
        result.payoutId!,
        { trxId: "BKHPAYOUT03", toNumber: null, overrideHold: true },
        { now: baseNow },
        prisma,
      );

      await expect(
        markPayoutPaid(
          admin.id,
          result.payoutId!,
          { trxId: "BKHPAYOUT03", toNumber: null, overrideHold: true },
          { now: baseNow },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "PAYOUT_ALREADY_PROCESSED" });
    },
    90_000,
  );

  it(
    "lets one transfer pay several payouts to the same tutor, but nothing else (D079)",
    async () => {
      const trx = `BKHBATCH${suffix.slice(0, 4).toUpperCase()}`;
      const payoutFor = async () => {
        const booking = await confirmedBooking(220);
        const result = await markNoShow(
          admin.id,
          booking.id,
          { party: "STUDENT", note: "Tutor waited 30 minutes; student never came." },
          { now: booking.startAt },
          prisma,
        );
        return result.payoutId!;
      };

      const first = await payoutFor();
      const second = await payoutFor();
      await markPayoutPaid(admin.id, first, { trxId: trx, toNumber: null, overrideHold: true }, { now: baseNow }, prisma);
      await expect(
        markPayoutPaid(admin.id, second, { trxId: ` ${trx.toLowerCase()} `, toNumber: null, overrideHold: true }, { now: baseNow }, prisma),
      ).resolves.toMatchObject({ payoutId: second });

      // Another tutor's payout can't reuse it.
      const otherTutor = await seedUser({ key: "payout-other-tutor", role: "TUTOR" });
      const otherProfile = await prisma.tutorProfile.create({
        data: {
          userId: otherTutor.id,
          slug: `m5-other-tutor-${suffix}`,
          bio: "A second tutor so payouts to two different people can be compared.",
          hourlyRate: 220,
          meetLink: tutorMeetLink,
          status: "APPROVED",
          approvedAt: new Date(),
        },
      });
      profileIds.push(otherProfile.id);
      const third = await payoutFor();
      await prisma.payout.update({ where: { id: third }, data: { tutorId: otherProfile.id } });
      await expect(
        markPayoutPaid(admin.id, third, { trxId: trx, toNumber: null, overrideHold: true }, { now: baseNow }, prisma),
      ).rejects.toMatchObject({ code: "TRX_ID_ALREADY_USED", status: 409 });

      // Nor can any payout reuse a student's payment TrxID.
      const paid = await submittedBooking(220);
      const { trxId: studentTrx } = await prisma.payment.findUniqueOrThrow({
        where: { id: paid.payment!.id },
      });
      const fourth = await payoutFor();
      await expect(
        markPayoutPaid(admin.id, fourth, { trxId: studentTrx!, toNumber: null, overrideHold: true }, { now: baseNow }, prisma),
      ).rejects.toMatchObject({ code: "TRX_ID_ALREADY_USED" });
      expect(
        await prisma.payout.findUniqueOrThrow({ where: { id: fourth } }),
      ).toMatchObject({ status: "PENDING", trxId: null });
    },
    90_000,
  );

  it(
    "blocks a confirm when the TrxID is already on another payment, unless the admin acknowledges it (D061)",
    async () => {
      const first = await submittedBooking(220);
      const second = await submittedBooking(220);
      const { trxId: sharedTrx } = await prisma.payment.findUniqueOrThrow({
        where: { id: first.payment!.id },
      });
      await confirmPayment(admin.id, first.payment!.id, { now: baseNow }, prisma);
      await prisma.payment.update({ where: { id: second.payment!.id }, data: { trxId: sharedTrx } });

      await expect(
        confirmPayment(admin.id, second.payment!.id, { now: baseNow }, prisma),
      ).rejects.toMatchObject({ code: "TRX_ID_USED_ELSEWHERE" });
      expect(
        (await prisma.payment.findUniqueOrThrow({ where: { id: second.payment!.id } })).status,
      ).toBe("SUBMITTED");

      const forced = await confirmPayment(
        admin.id,
        second.payment!.id,
        { now: baseNow, allowDuplicateTrxId: true },
        prisma,
      );
      expect(forced.alreadyConfirmed).toBe(false);
      const audit = await prisma.auditLog.findFirstOrThrow({
        where: { action: "PAYMENT_CONFIRMED", entityId: second.payment!.id },
      });
      expect(JSON.stringify(audit.metadata)).toContain(first.code);
    },
    90_000,
  );

  it(
    "matches a bKash statement and confirms only the payments it fully backs (D061)",
    async () => {
      // The statement confirm uses the real clock, so these sessions are ahead of it.
      const exact = await submittedBooking(300, new Date(Date.now() + 48 * 3_600_000));
      const short = await submittedBooking(300, new Date(Date.now() + 50 * 3_600_000));
      const [exactPay, shortPay] = await Promise.all([
        prisma.payment.findUniqueOrThrow({ where: { id: exact.payment!.id } }),
        prisma.payment.findUniqueOrThrow({ where: { id: short.payment!.id } }),
      ]);
      const unclaimedTrx = `ZZ${suffix.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase()}`;
      const csv = [
        "bKash statement,,,",
        "Transaction ID,Date,From,Amount",
        `${exactPay.trxId!.toLowerCase()},2026-11-02 12:01,8801712345678,"300.00"`,
        `${shortPay.trxId},2026-11-02 12:05,01712345678,250`,
        `${unclaimedTrx},2026-11-02 12:09,01999999999,500`,
        "Total,,,1050",
      ].join("\n");

      const view = await matchStatementForAdmin(csv, undefined, prisma);
      expect(view.ok).toBe(true);
      if (!view.ok) return;
      const byId = new Map(view.payments.map((p) => [p.paymentId, p]));
      expect(byId.get(exactPay.id)?.outcome).toBe("ready");
      expect(byId.get(shortPay.id)?.outcome).toBe("check");
      expect(byId.get(shortPay.id)?.problems).toContain("AMOUNT_DIFFERS");
      expect(view.unclaimed.map((r) => r.trxId)).toContain(unclaimedTrx);
      expect(view.unclaimed.map((r) => r.trxId)).not.toContain(exactPay.trxId);

      const result = await confirmStatementMatches(
        admin.id,
        { text: csv, paymentIds: [exactPay.id, shortPay.id] },
        prisma,
      );
      expect(result.confirmed.map((c) => c.paymentId)).toEqual([exactPay.id]);
      expect(result.skipped.map((s) => s.paymentId)).toEqual([shortPay.id]);

      const [exactAfter, shortAfter] = await Promise.all([
        prisma.payment.findUniqueOrThrow({ where: { id: exactPay.id } }),
        prisma.payment.findUniqueOrThrow({ where: { id: shortPay.id } }),
      ]);
      expect(exactAfter.status).toBe("HELD");
      expect(shortAfter.status).toBe("SUBMITTED");
      const audit = await prisma.auditLog.findFirstOrThrow({
        where: { action: "PAYMENT_CONFIRMED", entityId: exactPay.id },
      });
      expect(JSON.stringify(audit.metadata)).toContain("bkash-statement");
    },
    90_000,
  );

  describe("admin panel step 3 (D062)", () => {
    async function pastBooking(amount = 300) {
      const startAt = new Date(baseNow.getTime() - 3 * 3_600_000);
      const booking = await confirmedBooking(amount, startAt);
      await prisma.booking.update({
        where: { id: booking.id },
        data: { status: "COMPLETION_PENDING", meetLink: tutorMeetLink },
      });
      return booking;
    }

    it(
      "records a no-show after the session ended and follows the join records without a note",
      async () => {
        const booking = await pastBooking(300);
        await prisma.sessionJoinLog.create({
          data: {
            bookingId: booking.id,
            userId: tutor.id,
            role: "TUTOR",
            clickedAt: new Date(booking.startAt.getTime() + 2 * 60_000),
          },
        });

        await expect(
          markNoShow(admin.id, booking.id, { party: "TUTOR" }, { now: baseNow }, prisma),
        ).rejects.toMatchObject({ code: "NO_SHOW_REASON_REQUIRED" });

        const result = await markNoShow(
          admin.id,
          booking.id,
          { party: "STUDENT" },
          { now: booking.startAt },
          prisma,
        );
        expect(result.amounts.refundAmount).toBe(0);
        expect(result.payoutId).not.toBeNull();

        const audit = await prisma.auditLog.findFirstOrThrow({
          where: { action: "STUDENT_NO_SHOW", entityId: booking.id },
        });
        expect(audit.metadata).toMatchObject({
          evidenceVerdict: "STUDENT_ABSENT",
          suggestedParty: "STUDENT",
          followedSuggestion: true,
        });
      },
      90_000,
    );

    it(
      "needs a reason when there are no join records at all",
      async () => {
        const booking = await pastBooking(300);
        await expect(
          markNoShow(admin.id, booking.id, { party: "TUTOR", note: "short" }, { now: baseNow }, prisma),
        ).rejects.toMatchObject({ code: "NO_SHOW_REASON_REQUIRED" });
        const result = await markNoShow(
          admin.id,
          booking.id,
          { party: "TUTOR", note: "Both confirmed by phone that the tutor never came." },
          { now: booking.startAt },
          prisma,
        );
        expect(result.amounts.studentTotalRefund).toBe(320);
      },
      90_000,
    );

    it(
      "records a session refund and goodwill as one transfer and blocks a TrxID used elsewhere",
      async () => {
        const first = await pastBooking(300);
        await markNoShow(
          admin.id,
          first.id,
          { party: "TUTOR", note: "Tutor told support they forgot the session." },
          { now: first.startAt },
          prisma,
        );
        const pending = await prisma.refund.findMany({
          where: { bookingId: first.id, status: "PENDING" },
        });
        expect(pending).toHaveLength(2);

        await expect(
          markBookingRefundsPaid(
            admin.id,
            first.id,
            { trxId: "BKHREFUND62", refundIds: [pending[0].id] },
            { now: baseNow },
            prisma,
          ),
        ).rejects.toMatchObject({ code: "REFUNDS_CHANGED" });

        const paid = await markBookingRefundsPaid(
          admin.id,
          first.id,
          { trxId: "BKHREFUND62", refundIds: pending.map((r) => r.id) },
          { now: baseNow },
          prisma,
        );
        expect(paid.total).toBe(320);
        const payment = await prisma.payment.findUniqueOrThrow({
          where: { bookingId: first.id },
        });
        expect(payment.status).toBe("REFUNDED");
        expect(payment.refundedAmount).toBe(300);

        const second = await pastBooking(200);
        await markNoShow(
          admin.id,
          second.id,
          { party: "TUTOR", note: "Tutor told support they forgot the session." },
          { now: second.startAt },
          prisma,
        );
        const secondRefund = await prisma.refund.findFirstOrThrow({
          where: { bookingId: second.id, kind: "SESSION" },
        });
        await expect(
          markRefundPaid(admin.id, secondRefund.id, { trxId: "bkhrefund62" }, { now: baseNow }, prisma),
        ).rejects.toMatchObject({ code: "TRX_ID_ALREADY_USED" });
      },
      90_000,
    );

    it(
      "lets the other side give their statement, up to the limit, on an open dispute only",
      async () => {
        const booking = await pastBooking(250);
        const dispute = await prisma.dispute.create({
          data: {
            bookingId: booking.id,
            openedById: student.id,
            reason: "TUTOR_NO_SHOW",
            details: "The tutor never joined the Meet.",
          },
        });
        await prisma.booking.update({
          where: { id: booking.id },
          data: { status: "DISPUTED", disputedAt: baseNow },
        });

        await expect(
          addDisputeStatement(otherStudent.id, booking.id, { body: "I was not there at all." }, { now: baseNow }, prisma),
        ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });

        for (let i = 0; i < 3; i += 1) {
          await addDisputeStatement(
            tutor.id,
            booking.id,
            { body: `I was in the room from 7:00, note ${i}.` },
            { now: baseNow },
            prisma,
          );
        }
        await expect(
          addDisputeStatement(tutor.id, booking.id, { body: "One more thing to add." }, { now: baseNow }, prisma),
        ).rejects.toMatchObject({ code: "DISPUTE_STATEMENT_LIMIT" });

        const statements = await prisma.disputeStatement.findMany({
          where: { disputeId: dispute.id },
        });
        expect(statements).toHaveLength(3);
        expect(statements.every((s) => s.role === "TUTOR")).toBe(true);

        await prisma.dispute.update({
          where: { id: dispute.id },
          data: { status: "RESOLVED" },
        });
        await expect(
          addDisputeStatement(student.id, booking.id, { body: "Adding after it closed." }, { now: baseNow }, prisma),
        ).rejects.toMatchObject({ code: "DISPUTE_NOT_OPEN" });
      },
      90_000,
    );
  });
});
