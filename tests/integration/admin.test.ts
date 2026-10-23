import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, type BookingStatus } from "@prisma/client";
import { resolveDispute } from "@/server/services/dispute-service";
import {
  resolveFlag,
  resolveReport,
} from "@/server/services/moderation-service";
import {
  listAuditForUser,
  listAuditLogs,
} from "@/server/services/audit-queries";
import { listPaymentsForReview } from "@/server/services/payment-queries";
import { recordJoinClick } from "@/server/services/join-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

type SeededUser = { id: string; email: string; name: string };

describeWithDatabase("M9 admin resolution, audit, and queue search", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });

  const userIds: string[] = [];
  const profileIds: string[] = [];
  const bookingIds: string[] = [];
  const disputeIds: string[] = [];
  const refundIds: string[] = [];
  const payoutIds: string[] = [];
  const messageIds: string[] = [];
  const flagIds: string[] = [];
  const reportIds: string[] = [];
  const strikeIds: string[] = [];

  let bookingSequence = 0;
  let admin: SeededUser;
  let student: SeededUser;
  let tutor: SeededUser;
  let tutorProfileId = "";

  async function seedUser(
    key: string,
    role: "STUDENT" | "TUTOR" | "ADMIN",
  ): Promise<SeededUser> {
    const email = `m9-${key}-${suffix}@example.test`;
    const name = `M9 ${key} ${suffix}`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "not-used-in-this-test",
        name,
        role,
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return { id: user.id, email, name };
  }

  async function seedBooking(options: {
    status: BookingStatus;
    disputed?: boolean;
    paymentStatus?: "HELD" | "SUBMITTED";
  }) {
    bookingSequence += 1;
    const amount = 250;
    const tutorPayout = 213;
    const now = new Date();
    const booking = await prisma.booking.create({
      data: {
        code: `ITK-M9-${bookingSequence}-${suffix}`,
        studentId: student.id,
        tutorId: tutorProfileId,
        courseName: "M9 Algebra",
        startAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
        endAt: new Date(now.getTime() - 60 * 60 * 1000),
        durationMinutes: 60,
        hourlyRate: amount,
        sessionFee: amount,
        status: options.status,
        disputedAt: options.disputed ? now : null,
        meetLink: `https://meet.google.com/m9-${suffix}`,
        payment: {
          create: {
            provider: "MANUAL",
            status: options.paymentStatus ?? "HELD",
            amount,
            amountDue: amount,
            commission: amount - tutorPayout,
            tutorPayout,
            submittedAt:
              options.paymentStatus === "SUBMITTED" ? now : null,
            trxId: `M9TRX${bookingSequence}${suffix}`,
          },
        },
      },
    });
    bookingIds.push(booking.id);
    return booking;
  }

  async function seedDispute(bookingId: string) {
    const dispute = await prisma.dispute.create({
      data: {
        bookingId,
        openedById: student.id,
        reason: "SESSION_NOT_AS_DESCRIBED",
        details: "The session ended early and part of the topic was missed.",
      },
    });
    disputeIds.push(dispute.id);
    return dispute;
  }

  beforeAll(async () => {
    admin = await seedUser("admin", "ADMIN");
    student = await seedUser("student", "STUDENT");
    tutor = await seedUser("tutor", "TUTOR");

    const profile = await prisma.tutorProfile.create({
      data: {
        userId: tutor.id,
        slug: `m9-tutor-${suffix}`,
        bio: "A patient M9 tutor with a complete profile for admin tests.",
        hourlyRate: 250,
        demoVideoKey: "m9-demo.mp4",
        meetLink: `https://meet.google.com/m9-${suffix}`,
        status: "APPROVED",
        approvedAt: new Date(),
      },
    });
    tutorProfileId = profile.id;
    profileIds.push(profile.id);
  }, 120_000);

  afterAll(async () => {
    if (bookingIds.length > 0) {
      await prisma.sessionJoinLog.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.fraudFlag.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.message.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.chatReport.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.dispute.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.payout.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.refund.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.payment.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
    }

    if (userIds.length > 0) {
      await prisma.emailLog.deleteMany({
        where: { userId: { in: userIds } },
      });
      await prisma.strike.deleteMany({
        where: { userId: { in: userIds } },
      });
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { actorId: { in: userIds } },
            {
              entityId: {
                in: [
                  ...bookingIds,
                  ...disputeIds,
                  ...refundIds,
                  ...payoutIds,
                  ...messageIds,
                  ...flagIds,
                  ...reportIds,
                  ...strikeIds,
                  ...userIds,
                ],
              },
            },
          ],
        },
      });
    }

    if (bookingIds.length > 0) {
      await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }

    if (profileIds.length > 0) {
      await prisma.tutorProfile.deleteMany({
        where: { id: { in: profileIds } },
      });
    }

    if (userIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }

    await prisma.$disconnect();
  }, 120_000);

  it("closes a dispute with a full release exactly once and audits it", async () => {
    const booking = await seedBooking({ status: "DISPUTED", disputed: true });
    const dispute = await seedDispute(booking.id);

    await expect(
      resolveDispute(
        student.id,
        dispute.id,
        {
          outcome: "RELEASE_FULL",
          refundAmount: 0,
          payoutAmount: 213,
          resolutionNote: "Both sides confirmed the session happened.",
        },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const result = await resolveDispute(admin.id, dispute.id, {
      outcome: "RELEASE_FULL",
      refundAmount: 0,
      payoutAmount: 213,
      resolutionNote: "Both sides confirmed the session happened.",
    });

    expect(result.bookingStatus).toBe("COMPLETED");
    expect(result.refundAmount).toBe(0);
    expect(result.payoutAmount).toBe(213);
    if (result.payoutId) payoutIds.push(result.payoutId);

    const [updatedBooking, updatedDispute, payment, refunds, payout] =
      await Promise.all([
        prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
        prisma.dispute.findUniqueOrThrow({ where: { id: dispute.id } }),
        prisma.payment.findUniqueOrThrow({
          where: { bookingId: booking.id },
        }),
        prisma.refund.findMany({ where: { bookingId: booking.id } }),
        prisma.payout.findUniqueOrThrow({ where: { bookingId: booking.id } }),
      ]);

    expect(updatedBooking.status).toBe("COMPLETED");
    expect(updatedDispute.status).toBe("RESOLVED");
    expect(updatedDispute.outcome).toBe("RELEASE_FULL");
    expect(payment.status).toBe("HELD");
    expect(payment.tutorPayout).toBe(213);
    expect(refunds).toHaveLength(0);
    expect(payout.status).toBe("PENDING");
    expect(payout.amount).toBe(213);

    const audit = await listAuditLogs({
      entityType: "Dispute",
      entityId: dispute.id,
    });
    expect(audit.rows.some((row) => row.action === "DISPUTE_RESOLVED")).toBe(
      true,
    );

    await expect(
      resolveDispute(admin.id, dispute.id, {
        outcome: "RELEASE_FULL",
        refundAmount: 0,
        payoutAmount: 213,
        resolutionNote: "Trying again should not move money twice.",
      }),
    ).rejects.toMatchObject({ code: "DISPUTE_ALREADY_RESOLVED" });
  });

  it("closes a partial refund as a cancellation and queues the refund", async () => {
    const booking = await seedBooking({ status: "DISPUTED", disputed: true });
    const dispute = await seedDispute(booking.id);

    const result = await resolveDispute(admin.id, dispute.id, {
      outcome: "REFUND_PARTIAL",
      refundAmount: 110,
      payoutAmount: 0,
      resolutionNote: "Half the session was missed, so half is refunded.",
    });

    expect(result.bookingStatus).toBe("CANCELLED");
    expect(result.payoutAmount).toBe(0);
    if (result.refundId) refundIds.push(result.refundId);

    const [updatedBooking, updatedDispute, payment, refunds, payouts] =
      await Promise.all([
        prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
        prisma.dispute.findUniqueOrThrow({ where: { id: dispute.id } }),
        prisma.payment.findUniqueOrThrow({
          where: { bookingId: booking.id },
        }),
        prisma.refund.findMany({ where: { bookingId: booking.id } }),
        prisma.payout.findMany({ where: { bookingId: booking.id } }),
      ]);

    expect(updatedBooking.status).toBe("CANCELLED");
    expect(updatedBooking.cancellationReason).toBe("DISPUTE_REFUND");
    expect(updatedDispute.outcome).toBe("REFUND_PARTIAL");
    expect(payment.status).toBe("REFUND_PENDING");
    expect(payment.tutorPayout).toBe(0);
    expect(refunds).toHaveLength(1);
    expect(refunds[0].amount).toBe(110);
    expect(refunds[0].status).toBe("PENDING");
    expect(payouts).toHaveLength(0);
  });

  it("closes a full refund without creating a payout", async () => {
    const booking = await seedBooking({ status: "DISPUTED", disputed: true });
    const dispute = await seedDispute(booking.id);

    const result = await resolveDispute(admin.id, dispute.id, {
      outcome: "REFUND_FULL",
      refundAmount: 250,
      payoutAmount: 0,
      resolutionNote: "The tutor did not join, so the student is refunded.",
    });

    expect(result.bookingStatus).toBe("CANCELLED");
    if (result.refundId) refundIds.push(result.refundId);

    const payment = await prisma.payment.findUniqueOrThrow({
      where: { bookingId: booking.id },
    });
    const payout = await prisma.payout.findUnique({
      where: { bookingId: booking.id },
    });

    expect(payment.status).toBe("REFUND_PENDING");
    expect(payment.tutorPayout).toBe(0);
    expect(payout).toBeNull();
  });

  it("resolves a flag with an optional strike and writes both audits", async () => {
    const booking = await seedBooking({ status: "CONFIRMED" });
    const message = await prisma.message.create({
      data: {
        bookingId: booking.id,
        senderId: student.id,
        content: "Call me on 01712345678 instead.",
        flagged: true,
        flagReason: "PHONE_NUMBER",
      },
    });
    messageIds.push(message.id);

    const flag = await prisma.fraudFlag.create({
      data: {
        messageId: message.id,
        bookingId: booking.id,
        senderId: student.id,
        type: "PHONE_NUMBER",
        matchedText: "01712345678",
      },
    });
    flagIds.push(flag.id);

    await expect(
      resolveFlag(student.id, flag.id, {
        status: "RESOLVED",
        resolutionNote: "The sender shared a phone number in chat.",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const result = await resolveFlag(admin.id, flag.id, {
      status: "RESOLVED",
      resolutionNote: "The sender shared a phone number after a warning.",
      strikeType: "WARNING",
      strikeReason: "Shared a phone number after being asked not to.",
    });
    if (result.strikeId) strikeIds.push(result.strikeId);

    expect(result.status).toBe("RESOLVED");
    expect(result.strikeId).toBeTruthy();

    const [updatedFlag, strike, audits] = await Promise.all([
      prisma.fraudFlag.findUniqueOrThrow({ where: { id: flag.id } }),
      prisma.strike.findFirstOrThrow({ where: { userId: student.id } }),
      prisma.auditLog.findMany({
        where: {
          OR: [
            { entityType: "FraudFlag", entityId: flag.id },
            { entityType: "Strike", entityId: result.strikeId ?? "" },
          ],
        },
      }),
    ]);

    expect(updatedFlag.status).toBe("RESOLVED");
    expect(strike.type).toBe("WARNING");
    expect(audits.map((row) => row.action)).toEqual(
      expect.arrayContaining(["FLAG_RESOLVED", "STRIKE_ISSUED"]),
    );
  });

  it("records Meet-link clicks only for participants and keeps the first join time", async () => {
    const booking = await seedBooking({ status: "CONFIRMED" });
    const firstClick = new Date("2026-10-21T04:00:00.000Z");
    const secondClick = new Date("2026-10-21T04:01:00.000Z");

    const outsider = await recordJoinClick({
      userId: admin.id,
      bookingId: booking.id,
      now: firstClick,
    });
    expect(outsider.recorded).toBe(false);

    const first = await recordJoinClick({
      userId: student.id,
      bookingId: booking.id,
      now: firstClick,
      ipHash: "test-ip-hash",
      userAgent: "M9 test browser",
    });
    expect(first).toMatchObject({
      recorded: true,
      role: "STUDENT",
      meetLink: `https://meet.google.com/m9-${suffix}`,
    });

    await recordJoinClick({
      userId: student.id,
      bookingId: booking.id,
      now: secondClick,
    });

    const [updated, logs] = await Promise.all([
      prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
      prisma.sessionJoinLog.findMany({
        where: { bookingId: booking.id },
        orderBy: { clickedAt: "asc" },
      }),
    ]);

    expect(logs).toHaveLength(2);
    expect(updated.studentJoinedAt?.toISOString()).toBe(
      firstClick.toISOString(),
    );
    expect(logs[0].ipHash).toBe("test-ip-hash");
    expect(logs[1].userAgent).toBeNull();
  });

  it("resolves a report with a strike and suspension, then exposes it in the user audit", async () => {
    const booking = await seedBooking({ status: "CONFIRMED" });
    const report = await prisma.chatReport.create({
      data: {
        bookingId: booking.id,
        reporterId: student.id,
        reportedUserId: tutor.id,
        category: "HARASSMENT",
        details: "The tutor kept messaging after being asked to stop.",
      },
    });
    reportIds.push(report.id);

    const result = await resolveReport(admin.id, report.id, {
      status: "RESOLVED",
      resolutionNote: "Read the transcript and found repeated unwanted messages.",
      strikeType: "HARASSMENT",
      strikeReason: "Repeated unwanted messages after a clear request to stop.",
      accountAction: "SUSPEND",
      suspendDays: 7,
      accountReason: "Harassment after a clear request to stop.",
    });
    if (result.strikeId) strikeIds.push(result.strikeId);

    expect(result.status).toBe("RESOLVED");
    expect(result.accountAction).toBe("SUSPEND");

    const [updatedReport, suspendedTutor, strikes, audits] = await Promise.all([
      prisma.chatReport.findUniqueOrThrow({ where: { id: report.id } }),
      prisma.user.findUniqueOrThrow({ where: { id: tutor.id } }),
      prisma.strike.findMany({ where: { userId: tutor.id } }),
      prisma.auditLog.findMany({
        where: {
          OR: [
            { entityType: "ChatReport", entityId: report.id },
            { entityType: "User", entityId: tutor.id },
            { entityType: "Strike", entityId: result.strikeId ?? "" },
          ],
        },
      }),
    ]);

    expect(updatedReport.status).toBe("RESOLVED");
    expect(suspendedTutor.suspendedUntil).toBeTruthy();
    expect(strikes.some((strike) => strike.type === "HARASSMENT")).toBe(true);
    expect(audits.map((row) => row.action)).toEqual(
      expect.arrayContaining(["REPORT_RESOLVED", "USER_SUSPENDED", "STRIKE_ISSUED"]),
    );

    const userAudit = await listAuditForUser(tutor.id);
    expect(userAudit.some((row) => row.action === "USER_SUSPENDED")).toBe(true);
  });

  it("searches the submitted-payment queue by booking code and trx ID", async () => {
    const booking = await seedBooking({
      status: "PAYMENT_SUBMITTED",
      paymentStatus: "SUBMITTED",
    });

    const byCode = await listPaymentsForReview({ q: booking.code });
    expect(byCode.some((row) => row.booking.id === booking.id)).toBe(true);

    const byTrx = await listPaymentsForReview({
      q: `M9TRX${bookingSequence}${suffix}`,
    });
    expect(byTrx.some((row) => row.booking.id === booking.id)).toBe(true);

    const noMatch = await listPaymentsForReview({ q: "nothing-matches-this" });
    expect(noMatch.some((row) => row.booking.id === booking.id)).toBe(false);
  });
});
