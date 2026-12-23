import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, type BookingStatus, type PaymentStatus } from "@prisma/client";
import {
  cancelConfirmedBooking,
  confirmPayment,
  markNoShow,
  markRefundPaid,
} from "@/server/services/payment-service";
import { createBooking } from "@/server/services/booking-service";
import { createCohort, joinCohort } from "@/server/services/cohort-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const HOUR = 3_600_000;
const suffix = Date.now().toString(36).toUpperCase();
const lower = suffix.toLowerCase();

describeWithDatabase("launch hardening: time, money and races", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  const now = new Date();
  let sequence = 0;
  let adminId = "";
  let studentId = "";

  async function seedUser(role: "STUDENT" | "TUTOR" | "ADMIN") {
    sequence += 1;
    return prisma.user.create({
      data: {
        email: `lh-${sequence}-${lower}@example.test`,
        passwordHash: "not-used",
        name: `LH ${sequence}`,
        role,
        emailVerifiedAt: new Date(),
        avatarKey: role === "TUTOR" ? "tutor-media/a.jpg" : null,
      },
    });
  }

  async function seedTutor() {
    const user = await seedUser("TUTOR");
    const profile = await prisma.tutorProfile.create({
      data: {
        userId: user.id,
        slug: `lh-${sequence}-${lower}`,
        status: "APPROVED",
        bio: "b".repeat(120),
        hourlyRate: 220,
        meetLink: "https://meet.google.com/abc-defg-hij",
        demoVideoKey: "tutor-media/v.mp4",
        courses: { create: { courseName: "Calculus" } },
        availability: {
          create: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            dayOfWeek,
            startMinute: 0,
            endMinute: 1380,
          })),
        },
      },
      include: { courses: true },
    });
    return { user, profile };
  }

  async function seedBooking(options: {
    startAt: Date;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    discount?: number;
    tutorId?: string;
  }) {
    sequence += 1;
    const tutorId = options.tutorId ?? (await seedTutor()).profile.id;
    return prisma.booking.create({
      data: {
        code: `LH-${suffix}-${sequence}`,
        studentId,
        tutorId,
        courseName: "Calculus",
        startAt: options.startAt,
        endAt: new Date(options.startAt.getTime() + HOUR),
        durationMinutes: 60,
        hourlyRate: 220,
        sessionFee: 220,
        discountAmount: options.discount ?? 0,
        status: options.status,
        payment: {
          create: {
            provider: "MANUAL",
            status: options.paymentStatus,
            confirmedAt: options.paymentStatus === "SUBMITTED" ? null : now,
            amount: 220,
            amountDue: 220 - (options.discount ?? 0),
            commission: 0,
            tutorPayout: 187,
            trxId: `LHPAY${suffix}${sequence}`,
          },
        },
      },
      include: { payment: true, tutor: true },
    });
  }

  beforeAll(async () => {
    adminId = (await seedUser("ADMIN")).id;
    studentId = (await seedUser("STUDENT")).id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("pays the tutor the full-fee share when a discounted student doesn't show (D070)", async () => {
    const booking = await seedBooking({
      startAt: new Date(now.getTime() - 2 * HOUR),
      status: "CONFIRMED",
      paymentStatus: "HELD",
      discount: 50,
    });
    await markNoShow(adminId, booking.id, { party: "STUDENT", note: "The student never joined." });
    const payout = await prisma.payout.findUniqueOrThrow({ where: { bookingId: booking.id } });
    expect(payout.amount).toBe(187);
  });

  it("refuses a no-show before the session starts", async () => {
    const booking = await seedBooking({
      startAt: new Date(now.getTime() + 72 * HOUR),
      status: "CONFIRMED",
      paymentStatus: "HELD",
    });
    await expect(
      markNoShow(adminId, booking.id, { party: "STUDENT", note: "The student never joined." }),
    ).rejects.toMatchObject({ code: "SESSION_NOT_STARTED" });
  });

  it.each(["STUDENT", "TUTOR"] as const)(
    "refuses a %s cancellation once the session has started",
    async (who) => {
      const booking = await seedBooking({
        startAt: new Date(now.getTime() - HOUR - 60_000),
        status: "CONFIRMED",
        paymentStatus: "HELD",
      });
      const actor = who === "STUDENT" ? studentId : booking.tutor.userId;
      await expect(cancelConfirmedBooking(actor, booking.id, who)).rejects.toMatchObject({
        code: "SESSION_STARTED",
      });
      expect(await prisma.refund.count({ where: { bookingId: booking.id } })).toBe(0);
    },
  );

  it("refuses to confirm a payment once the session has started", async () => {
    const booking = await seedBooking({
      startAt: new Date(now.getTime() - 5 * 60_000),
      status: "PAYMENT_SUBMITTED",
      paymentStatus: "SUBMITTED",
    });
    await expect(confirmPayment(adminId, booking.payment!.id)).rejects.toMatchObject({
      code: "SESSION_ALREADY_STARTED",
    });
  });

  it("lets only one of two simultaneous refunds use the same TrxID", async () => {
    for (let round = 0; round < 5; round += 1) {
      const refunds = [];
      for (let i = 0; i < 2; i += 1) {
        const booking = await seedBooking({
          startAt: new Date(now.getTime() + (50 + i) * HOUR),
          status: "CANCELLED",
          paymentStatus: "REFUND_PENDING",
        });
        refunds.push(
          await prisma.refund.create({
            data: {
              bookingId: booking.id,
              paymentId: booking.payment!.id,
              kind: "SESSION",
              amount: 220,
              status: "PENDING",
              reason: "test",
            },
          }),
        );
      }
      const results = await Promise.allSettled(
        refunds.map((r) => markRefundPaid(adminId, r.id, { trxId: `LHOUT${suffix}${round}` })),
      );
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    }
  });

  it("never gives one tutor two overlapping sessions when requests race", async () => {
    for (let round = 0; round < 4; round += 1) {
      const tutor = await seedTutor();
      const start = new Date(now.getTime() + 72 * HOUR);
      start.setUTCHours(6, 0, 0, 0); // 12:00 in Dhaka
      const date = start.toISOString().slice(0, 10);
      const group = (title: string, startTime: string) =>
        createCohort(tutor.user.id, {
          courseId: tutor.profile.courses[0].id,
          title,
          date,
          startTime,
          durationMinutes: 60,
          seatPrice: 100,
          capacity: 5,
        } as never);
      const results = await Promise.allSettled([
        group("Group A", "12:00"),
        createBooking(studentId, {
          tutorSlug: tutor.profile.slug,
          courseId: tutor.profile.courses[0].id,
          startAt: start.toISOString(),
        }),
        group("Group B", "12:30"),
      ]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    }
  });

  it("closes the payment of a lapsed seat hold when the student joins again", async () => {
    const tutor = await seedTutor();
    const startAt = new Date(now.getTime() + 100 * HOUR);
    const cohort = await prisma.cohort.create({
      data: {
        code: `LHG-${suffix}`,
        tutorId: tutor.profile.id,
        courseName: "Calculus",
        title: "Group",
        startAt,
        endAt: new Date(startAt.getTime() + HOUR),
        durationMinutes: 60,
        seatPrice: 100,
        seatPriceStep: 5,
        capacity: 5,
        minSeats: 3,
        commissionPercent: 25,
      },
    });
    const first = await joinCohort(studentId, cohort.id);
    await joinCohort(studentId, cohort.id, { now: new Date(now.getTime() + HOUR) });
    const payment = await prisma.payment.findUniqueOrThrow({ where: { bookingId: first.id } });
    expect(payment.status).toBe("FAILED");
  });
});
