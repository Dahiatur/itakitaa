import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  PrismaClient,
  type BookingStatus,
  type PaymentStatus,
} from "@prisma/client";
import {
  autoCompleteDueBookings,
  confirmBookingCompletion,
  markCompletionPending,
  openBookingDispute,
} from "@/server/services/completion-service";
import { sendDueReminders } from "@/server/services/reminder-service";
import { retryFailedEmails } from "@/server/services/email-retry-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

type SeededUser = { id: string; email: string };

describeWithDatabase("completion, reminders, disputes, and email retry", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });

  const userIds: string[] = [];
  const profileIds: string[] = [];
  const bookingIds: string[] = [];
  const emailKeys: string[] = [];

  let student: SeededUser;
  let tutor: SeededUser;
  let otherStudent: SeededUser;
  let tutorProfileId = "";
  let bookingSequence = 0;

  const baseNow = new Date("2026-11-02T06:00:00.000Z");

  process.env.ADMIN_EMAIL =
    process.env.ADMIN_EMAIL || "m7-admin-alerts@example.test";

  async function seedUser(options: {
    key: string;
    role: "STUDENT" | "TUTOR";
  }): Promise<SeededUser> {
    const email = `m7-${options.key}-${suffix}@example.test`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "not-used-in-this-test",
        name: `M7 ${options.key} ${suffix}`,
        role: options.role,
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return { id: user.id, email };
  }

  async function seedBooking(options: {
    status: BookingStatus;
    startAt: Date;
    endAt: Date;
    paymentStatus?: PaymentStatus;
    amount?: number;
    studentConfirmedAt?: Date | null;
    tutorConfirmedAt?: Date | null;
  }) {
    bookingSequence += 1;
    const amount = options.amount ?? 220;
    const tutorPayout = amount - Math.floor((amount * 15) / 100);

    const booking = await prisma.booking.create({
      data: {
        code: `ITK-M7-${bookingSequence}-${suffix.slice(0, 4).toUpperCase()}`,
        studentId: student.id,
        tutorId: tutorProfileId,
        courseName: `M7 Course ${bookingSequence}`,
        startAt: options.startAt,
        endAt: options.endAt,
        durationMinutes: 60,
        hourlyRate: amount,
        sessionFee: amount,
        status: options.status,
        meetLink: `https://meet.google.com/m7-${suffix}`,
        studentConfirmedAt: options.studentConfirmedAt ?? null,
        tutorConfirmedAt: options.tutorConfirmedAt ?? null,
        payment: {
          create: {
            provider: "MANUAL",
            status: options.paymentStatus ?? "HELD",
            amount,
            amountDue: amount,
            commission: amount - tutorPayout,
            tutorPayout,
          },
        },
      },
      include: { payment: true },
    });

    bookingIds.push(booking.id);
    return booking;
  }

  beforeAll(async () => {
    student = await seedUser({ key: "student", role: "STUDENT" });
    otherStudent = await seedUser({ key: "other", role: "STUDENT" });
    tutor = await seedUser({ key: "tutor", role: "TUTOR" });

    const profile = await prisma.tutorProfile.create({
      data: {
        userId: tutor.id,
        slug: `m7-tutor-${suffix}`,
        bio: "A calm tutor for M7 completion tests, with enough detail to look like a real profile.",
        hourlyRate: 220,
        meetLink: `https://meet.google.com/m7-${suffix}`,
        status: "APPROVED",
        approvedAt: new Date(),
      },
    });
    tutorProfileId = profile.id;
    profileIds.push(profile.id);
  }, 120_000);

  afterAll(async () => {
    if (bookingIds.length > 0) {
      await prisma.emailLog.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.dispute.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.payout.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.payment.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }

    if (emailKeys.length > 0) {
      await prisma.emailLog.deleteMany({
        where: { dedupeKey: { in: emailKeys } },
      });
    }

    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: { in: userIds } },
          { entityId: { in: bookingIds } },
        ],
      },
    });

    if (profileIds.length > 0) {
      await prisma.tutorProfile.deleteMany({
        where: { id: { in: profileIds } },
      });
    }

    if (userIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }

    await prisma.$disconnect();
  });

  it("completes with both confirmations and creates exactly one payout", async () => {
    const booking = await seedBooking({
      status: "CONFIRMED",
      startAt: new Date(baseNow.getTime() - 2 * 3_600_000),
      endAt: new Date(baseNow.getTime() - 3_600_000),
    });

    const studentResult = await confirmBookingCompletion(
      student.id,
      booking.id,
      { now: baseNow },
    );
    expect(studentResult.status).toBe("COMPLETION_PENDING");
    expect(studentResult.completed).toBe(false);

    const tutorResult = await confirmBookingCompletion(tutor.id, booking.id, {
      now: new Date(baseNow.getTime() + 60_000),
    });
    expect(tutorResult.status).toBe("COMPLETED");
    expect(tutorResult.completed).toBe(true);
    expect(tutorResult.payoutId).toBeTruthy();

    const repeat = await confirmBookingCompletion(student.id, booking.id, {
      now: new Date(baseNow.getTime() + 120_000),
    });
    expect(repeat.completed).toBe(true);
    expect(repeat.payoutId).toBe(tutorResult.payoutId);

    const row = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
      include: { payment: true, payout: true },
    });
    expect(row.status).toBe("COMPLETED");
    expect(row.studentConfirmedAt).not.toBeNull();
    expect(row.tutorConfirmedAt).not.toBeNull();
    expect(row.payment?.status).toBe("HELD");
    expect(row.payout?.amount).toBe(187);
    expect(
      await prisma.payout.count({ where: { bookingId: booking.id } }),
    ).toBe(1);
  });

  it("auto-completes after 12 hours and is idempotent", async () => {
    const booking = await seedBooking({
      status: "COMPLETION_PENDING",
      startAt: new Date(baseNow.getTime() - 14 * 3_600_000),
      endAt: new Date(baseNow.getTime() - 13 * 3_600_000),
      studentConfirmedAt: new Date(baseNow.getTime() - 13 * 3_600_000),
    });

    const first = await autoCompleteDueBookings({ now: baseNow });
    expect(first.payoutIds).toContain(
      (
        await prisma.payout.findUniqueOrThrow({
          where: { bookingId: booking.id },
        })
      ).id,
    );

    const row = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(row.status).toBe("COMPLETED");
    expect(
      await prisma.payout.count({ where: { bookingId: booking.id } }),
    ).toBe(1);

    const second = await autoCompleteDueBookings({ now: baseNow });
    expect(second.payoutIds).not.toContain(
      (
        await prisma.payout.findUniqueOrThrow({
          where: { bookingId: booking.id },
        })
      ).id,
    );
    expect(
      await prisma.payout.count({ where: { bookingId: booking.id } }),
    ).toBe(1);
  });

  it("keeps a dispute open and blocks auto-release and payouts", async () => {
    const booking = await seedBooking({
      status: "COMPLETION_PENDING",
      startAt: new Date(baseNow.getTime() - 14 * 3_600_000),
      endAt: new Date(baseNow.getTime() - 13 * 3_600_000),
    });

    const dispute = await openBookingDispute(
      student.id,
      booking.id,
      {
        reason: "TUTOR_NO_SHOW",
        details: "The tutor never joined the Meet call and sent no message.",
      },
      { now: baseNow },
    );
    expect(dispute.status).toBe("DISPUTED");

    const row = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
      include: { dispute: true, payout: true },
    });
    expect(row.status).toBe("DISPUTED");
    expect(row.dispute?.status).toBe("OPEN");
    expect(row.payout).toBeNull();

    await autoCompleteDueBookings({ now: baseNow });
    const afterCron = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(afterCron.status).toBe("DISPUTED");
    expect(
      await prisma.payout.count({ where: { bookingId: booking.id } }),
    ).toBe(0);

    await expect(
      confirmBookingCompletion(tutor.id, booking.id, { now: baseNow }),
    ).rejects.toMatchObject({ code: "BOOKING_DISPUTED" });
  });

  it("sends each reminder once and does not duplicate on a second run", async () => {
    const tomorrow = await seedBooking({
      status: "CONFIRMED",
      startAt: new Date(baseNow.getTime() + 20 * 3_600_000),
      endAt: new Date(baseNow.getTime() + 21 * 3_600_000),
    });
    const soon = await seedBooking({
      status: "CONFIRMED",
      startAt: new Date(baseNow.getTime() + 3_600_000),
      endAt: new Date(baseNow.getTime() + 2 * 3_600_000),
    });

    const first = await sendDueReminders({ now: baseNow });
    expect(first.reminders).toBeGreaterThanOrEqual(2);

    const initial24h = await prisma.emailLog.count({
      where: {
        bookingId: { in: [tomorrow.id, soon.id] },
        type: "REMINDER_24H",
      },
    });
    const initial2h = await prisma.emailLog.count({
      where: {
        bookingId: { in: [tomorrow.id, soon.id] },
        type: "REMINDER_2H",
      },
    });
    expect(initial24h).toBe(2);
    expect(initial2h).toBe(2);

    await sendDueReminders({ now: baseNow });
    const secondReminderRun = await sendDueReminders({ now: baseNow });
    expect(secondReminderRun.reminders).toBe(0);

    expect(
      await prisma.emailLog.count({
        where: {
          bookingId: { in: [tomorrow.id, soon.id] },
          type: "REMINDER_24H",
        },
      }),
    ).toBe(initial24h);
    expect(
      await prisma.emailLog.count({
        where: {
          bookingId: { in: [tomorrow.id, soon.id] },
          type: "REMINDER_2H",
        },
      }),
    ).toBe(initial2h);
  });

  it("sends completion prompts once and moves the booking to pending", async () => {
    const booking = await seedBooking({
      status: "CONFIRMED",
      startAt: new Date(baseNow.getTime() - 2 * 3_600_000),
      endAt: new Date(baseNow.getTime() - 3_600_000),
    });

    const first = await markCompletionPending({ now: baseNow });
    expect(first.moved).toBeGreaterThanOrEqual(1);

    const row = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(row.status).toBe("COMPLETION_PENDING");
    expect(
      await prisma.emailLog.count({
        where: { bookingId: booking.id, type: "COMPLETION_PROMPT" },
      }),
    ).toBe(2);

    const secondPromptRun = await markCompletionPending({ now: baseNow });
    expect(secondPromptRun.moved).toBe(0);
    expect(secondPromptRun.prompted).toBe(0);
    expect(
      await prisma.emailLog.count({
        where: { bookingId: booking.id, type: "COMPLETION_PROMPT" },
      }),
    ).toBe(2);
  });

  it("retries a failed email once and records the attempt", async () => {
    const dedupeKey = `m7-retry-${suffix}`;
    emailKeys.push(dedupeKey);

    await prisma.emailLog.create({
      data: {
        dedupeKey,
        type: "REMINDER_24H",
        status: "FAILED",
        to: `m7-retry-${suffix}@example.test`,
        subject: "Retry this message",
        html: "<p>Retry this message</p>",
        text: "Retry this message",
        attempts: 1,
        lastError: "forced failure",
      },
    });

    const first = await retryFailedEmails({ now: baseNow });
    expect(first.sent).toBeGreaterThanOrEqual(1);

    const sent = await prisma.emailLog.findUniqueOrThrow({
      where: { dedupeKey },
    });
    expect(sent.status).toBe("SENT");
    expect(sent.attempts).toBe(2);

    await retryFailedEmails({ now: baseNow });
    const unchanged = await prisma.emailLog.findUniqueOrThrow({
      where: { dedupeKey },
    });
    expect(unchanged.status).toBe("SENT");
    expect(unchanged.attempts).toBe(2);
  });

  it("hides a booking from a third user", async () => {
    const booking = await seedBooking({
      status: "CONFIRMED",
      startAt: new Date(baseNow.getTime() - 26 * 3_600_000),
      endAt: new Date(baseNow.getTime() - 25 * 3_600_000),
    });

    await expect(
      confirmBookingCompletion(otherStudent.id, booking.id, { now: baseNow }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
