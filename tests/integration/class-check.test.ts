import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { SETTING_SMS_REMINDERS } from "@/config/settings";
import {
  autoCompleteDueBookings,
  confirmBookingCompletion,
  markCompletionPending,
  releaseHeldBooking,
} from "@/server/services/completion-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;
const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Manual class check (D074): silence means yes after 12 hours, unless the
 * tutor never clicked Join, in which case the payout waits for the team.
 */
describeWithDatabase("class check before payout", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  const userIds: string[] = [];
  const bookingIds: string[] = [];
  let studentId = "";
  let tutorUserId = "";
  let adminId = "";
  let tutorProfileId = "";
  let cohortId = "";
  let sequence = 0;

  const now = new Date("2026-11-20T06:00:00.000Z");
  const endAt = new Date(now.getTime() - 13 * 3_600_000);
  const startAt = new Date(endAt.getTime() - 3_600_000);

  async function seedUser(key: string, role: "STUDENT" | "TUTOR" | "ADMIN", phone: string | null = null) {
    const user = await prisma.user.create({
      data: {
        email: `d074-${key}-${suffix}@example.test`,
        passwordHash: "not-used-in-this-test",
        name: `D074 ${key}`,
        role,
        phone,
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return user;
  }

  async function seedBooking(options: {
    status?: "CONFIRMED" | "COMPLETION_PENDING";
    cohortId?: string | null;
    studentConfirmedAt?: Date | null;
    start?: Date;
    end?: Date;
    student?: string;
  } = {}) {
    sequence += 1;
    // 1-on-1 bookings can't share a tutor and start time, so each one is a
    // few minutes later than the last; every end stays past the 12 hours.
    const shift = sequence * 2 * 60_000;
    const booking = await prisma.booking.create({
      data: {
        code: `ITK-D074-${sequence}-${suffix.slice(0, 4).toUpperCase()}`,
        studentId: options.student ?? studentId,
        tutorId: tutorProfileId,
        cohortId: options.cohortId ?? null,
        courseName: "Circuits",
        startAt: options.start ?? new Date(startAt.getTime() + shift),
        endAt: options.end ?? new Date(endAt.getTime() + shift),
        durationMinutes: 60,
        hourlyRate: 200,
        sessionFee: 200,
        status: options.status ?? "COMPLETION_PENDING",
        meetLink: "https://meet.google.com/d074-test",
        studentConfirmedAt: options.studentConfirmedAt ?? null,
        payment: {
          create: {
            provider: "MANUAL",
            status: "HELD",
            amount: 200,
            amountDue: 200,
            commission: 30,
            tutorPayout: 170,
          },
        },
      },
    });
    bookingIds.push(booking.id);
    return booking;
  }

  const tutorClick = (bookingId: string, clickedAt: Date) =>
    prisma.sessionJoinLog.create({
      data: { bookingId, userId: tutorUserId, role: "TUTOR", clickedAt },
    });

  const statusOf = async (id: string) =>
    (await prisma.booking.findUniqueOrThrow({ where: { id }, select: { status: true } })).status;
  const payoutCount = (bookingId: string) => prisma.payout.count({ where: { bookingId } });

  beforeAll(async () => {
    studentId = (await seedUser("student", "STUDENT", "01711000074")).id;
    tutorUserId = (await seedUser("tutor", "TUTOR")).id;
    adminId = (await seedUser("admin", "ADMIN")).id;
    const profile = await prisma.tutorProfile.create({
      data: {
        userId: tutorUserId,
        slug: `d074-tutor-${suffix}`,
        bio: "A tutor for class check tests, with enough detail to look like a real profile.",
        hourlyRate: 200,
        status: "APPROVED",
        approvedAt: new Date(),
      },
    });
    tutorProfileId = profile.id;
    const cohort = await prisma.cohort.create({
      data: {
        code: `D074-${suffix}`,
        tutorId: profile.id,
        courseName: "Circuits",
        title: "Circuits group",
        startAt,
        endAt,
        durationMinutes: 60,
        seatPrice: 200,
        capacity: 10,
        minSeats: 3,
        commissionPercent: 25,
      },
    });
    cohortId = cohort.id;
  }, 120_000);

  afterAll(async () => {
    await prisma.smsLog.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.emailLog.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.sessionJoinLog.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.payout.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.auditLog.deleteMany({ where: { entityId: { in: bookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await prisma.cohort.deleteMany({ where: { id: cohortId } });
    await prisma.tutorProfile.deleteMany({ where: { id: tutorProfileId } });
    await prisma.platformSetting.deleteMany({ where: { key: SETTING_SMS_REMINDERS } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("releases on silence when the tutor clicked Join during the class", async () => {
    const booking = await seedBooking();
    await tutorClick(booking.id, new Date(booking.startAt.getTime() + 2 * 60_000));

    await autoCompleteDueBookings({ now }, prisma);

    expect(await statusOf(booking.id)).toBe("COMPLETED");
    expect(await payoutCount(booking.id)).toBe(1);
  });

  it("holds the payout when the student is silent and the tutor never clicked Join", async () => {
    const booking = await seedBooking();
    // A click from the day before doesn't count as joining the class.
    await tutorClick(booking.id, new Date(booking.startAt.getTime() - 24 * 3_600_000));

    const result = await autoCompleteDueBookings({ now }, prisma);

    expect(result.held).toBeGreaterThanOrEqual(1);
    expect(await statusOf(booking.id)).toBe("COMPLETION_PENDING");
    expect(await payoutCount(booking.id)).toBe(0);

    // Running again changes nothing.
    await autoCompleteDueBookings({ now }, prisma);
    expect(await payoutCount(booking.id)).toBe(0);
  });

  it("releases when the student said yes, even without a tutor click", async () => {
    const booking = await seedBooking({ studentConfirmedAt: new Date(endAt.getTime() + 30 * 60_000) });

    await autoCompleteDueBookings({ now }, prisma);

    expect(await statusOf(booking.id)).toBe("COMPLETED");
    expect(await payoutCount(booking.id)).toBe(1);
  });

  it("releases a held class once the student says yes", async () => {
    const booking = await seedBooking();
    await autoCompleteDueBookings({ now }, prisma);
    expect(await statusOf(booking.id)).toBe("COMPLETION_PENDING");

    await confirmBookingCompletion(studentId, booking.id, { now }, prisma);
    await autoCompleteDueBookings({ now }, prisma);

    expect(await statusOf(booking.id)).toBe("COMPLETED");
    expect(await payoutCount(booking.id)).toBe(1);
  });

  it("counts the tutor's click on any seat of a group class", async () => {
    const classmate = (await seedUser("classmate", "STUDENT")).id;
    const clicked = await seedBooking({ cohortId, start: startAt, end: endAt });
    const other = await seedBooking({ cohortId, start: startAt, end: endAt, student: classmate });
    await tutorClick(clicked.id, new Date(startAt.getTime() + 60_000));

    await autoCompleteDueBookings({ now }, prisma);

    expect(await statusOf(other.id)).toBe("COMPLETED");
    expect(await payoutCount(other.id)).toBe(1);
  });

  it("lets an admin release a held class with a reason and audit row", async () => {
    const booking = await seedBooking();
    await autoCompleteDueBookings({ now }, prisma);

    await expect(
      releaseHeldBooking(adminId, booking.id, { note: "short" }, { now }, prisma),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      releaseHeldBooking(studentId, booking.id, { note: "Student confirmed by phone." }, { now }, prisma),
    ).rejects.toMatchObject({ status: 403 });

    const result = await releaseHeldBooking(
      adminId,
      booking.id,
      { note: "Student confirmed by phone that the class happened." },
      { now },
      prisma,
    );
    expect(result.completed).toBe(true);
    expect(await statusOf(booking.id)).toBe("COMPLETED");
    expect(await payoutCount(booking.id)).toBe(1);
    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entityId: booking.id, action: "BOOKING_RELEASED_AFTER_CHECK" },
    });
    expect(audit.actorId).toBe(adminId);

    // A second release is a no-op, never a second payout.
    await releaseHeldBooking(adminId, booking.id, { note: "Student confirmed by phone again." }, { now }, prisma);
    expect(await payoutCount(booking.id)).toBe(1);
  });

  it("refuses to release a class that isn't waiting for a check", async () => {
    const future = await seedBooking({
      status: "CONFIRMED",
      start: new Date(now.getTime() + 3_600_000),
      end: new Date(now.getTime() + 2 * 3_600_000),
    });
    await expect(
      releaseHeldBooking(adminId, future.id, { note: "Trying to release early." }, { now }, prisma),
    ).rejects.toMatchObject({ code: "NOT_HELD" });
  });

  it("texts the student the class check only when SMS is switched on", async () => {
    const recentEnd = new Date(now.getTime() - 30 * 60_000);
    const off = await seedBooking({ status: "CONFIRMED", start: new Date(recentEnd.getTime() - 3_600_000), end: recentEnd });
    await prisma.platformSetting.upsert({
      where: { key: SETTING_SMS_REMINDERS },
      create: { key: SETTING_SMS_REMINDERS, value: false },
      update: { value: false },
    });
    await markCompletionPending({ now }, prisma);
    expect(await prisma.smsLog.count({ where: { bookingId: off.id } })).toBe(0);

    const on = await seedBooking({ status: "CONFIRMED", start: new Date(recentEnd.getTime() - 65 * 60_000), end: new Date(recentEnd.getTime() - 5 * 60_000) });
    await prisma.platformSetting.update({ where: { key: SETTING_SMS_REMINDERS }, data: { value: true } });
    await markCompletionPending({ now }, prisma);
    await markCompletionPending({ now }, prisma);

    const texts = await prisma.smsLog.findMany({ where: { bookingId: on.id } });
    expect(texts).toHaveLength(1);
    expect(texts[0].kind).toBe("CLASS_CHECK");
    expect(texts[0].text).toContain("Did your Circuits class");
  });
});
