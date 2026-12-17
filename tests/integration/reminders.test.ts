import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";
import { SETTING_SMS_REMINDERS } from "@/config/settings";

const smsSpy = vi.hoisted(() => ({ fail: false, sent: [] as string[] }));
vi.mock("@/lib/sms/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/sms/provider")>();
  return {
    ...actual,
    sendSms: async (message: { to: string; text: string }) => {
      if (smsSpy.fail) throw new Error("gateway down");
      smsSpy.sent.push(message.to);
    },
  };
});

import { sendDueReminders } from "@/server/services/reminder-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

describeWithDatabase("class reminders by email and SMS (D071)", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });

  // A quiet hour far from other suites' bookings, so the global scan only
  // finds this file's rows.
  const baseNow = new Date("2027-03-09T04:00:00.000Z");
  const hours = (n: number) => new Date(baseNow.getTime() + n * 3_600_000);

  const userIds: string[] = [];
  const bookingIds: string[] = [];
  let tutorUserId = "";
  let tutorProfileId = "";
  let cohortId = "";
  let sequence = 0;

  async function seedUser(key: string, role: "STUDENT" | "TUTOR", phone: string | null) {
    const user = await prisma.user.create({
      data: {
        email: `d066-${key}-${suffix}@example.test`,
        passwordHash: "not-used",
        name: `D071 ${key}`,
        role,
        phone,
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return user;
  }

  async function seedBooking(options: {
    studentId: string;
    startAt: Date;
    cohortId?: string;
  }) {
    sequence += 1;
    const booking = await prisma.booking.create({
      data: {
        code: `ITK-D071-${sequence}-${suffix.slice(0, 4).toUpperCase()}`,
        studentId: options.studentId,
        tutorId: tutorProfileId,
        cohortId: options.cohortId ?? null,
        courseName: "Physics 1",
        startAt: options.startAt,
        endAt: new Date(options.startAt.getTime() + 3_600_000),
        durationMinutes: 60,
        hourlyRate: 300,
        sessionFee: 300,
        status: "CONFIRMED",
        meetLink: "https://meet.google.com/d066-test",
      },
    });
    bookingIds.push(booking.id);
    return booking;
  }

  async function setSmsReminders(on: boolean) {
    await prisma.platformSetting.upsert({
      where: { key: SETTING_SMS_REMINDERS },
      create: { key: SETTING_SMS_REMINDERS, value: on },
      update: { value: on },
    });
  }

  const emailsTo = (userId: string, type: "REMINDER_24H" | "REMINDER_2H") =>
    prisma.emailLog.count({ where: { userId, type, bookingId: { in: bookingIds } } });

  beforeAll(async () => {
    const tutor = await seedUser("tutor", "TUTOR", "01711000001");
    tutorUserId = tutor.id;
    const profile = await prisma.tutorProfile.create({
      data: {
        userId: tutor.id,
        slug: `d066-tutor-${suffix}`,
        bio: "A tutor for reminder tests, with enough detail to look like a real profile.",
        hourlyRate: 300,
        status: "APPROVED",
        approvedAt: new Date(),
      },
    });
    tutorProfileId = profile.id;
    const cohort = await prisma.cohort.create({
      data: {
        code: `D071-${suffix}`,
        tutorId: profile.id,
        courseName: "Physics 1",
        title: "Physics 1 exam sprint",
        startAt: hours(1.5),
        endAt: hours(3),
        durationMinutes: 90,
        seatPrice: 300,
        capacity: 10,
        minSeats: 3,
        commissionPercent: 25,
      },
    });
    cohortId = cohort.id;
  }, 120_000);

  afterAll(async () => {
    await prisma.emailLog.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.smsLog.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.platformSetting.deleteMany({ where: { key: SETTING_SMS_REMINDERS } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await prisma.cohort.deleteMany({ where: { id: cohortId } });
    await prisma.tutorProfile.deleteMany({ where: { id: tutorProfileId } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("emails each group-class student, but the tutor only once per class", async () => {
    const students = await Promise.all([
      seedUser("seat-a", "STUDENT", "01811000002"),
      seedUser("seat-b", "STUDENT", null),
      seedUser("seat-c", "STUDENT", "not a number"),
    ]);
    for (const student of students) {
      await seedBooking({ studentId: student.id, startAt: hours(1.5), cohortId });
    }

    await setSmsReminders(false);
    const first = await sendDueReminders({ now: baseNow });
    expect(first.sent2h).toBe(4);
    expect(first.sms).toBe(0);
    for (const student of students) {
      expect(await emailsTo(student.id, "REMINDER_2H")).toBe(1);
    }
    expect(await emailsTo(tutorUserId, "REMINDER_2H")).toBe(1);

    const tutorEmail = await prisma.emailLog.findFirstOrThrow({
      where: { userId: tutorUserId, type: "REMINDER_2H", bookingId: { in: bookingIds } },
    });
    expect(tutorEmail.text).toContain("your group (3 students)");
    expect(tutorEmail.text).toContain("Physics 1 exam sprint");
    expect(await prisma.smsLog.count({ where: { bookingId: { in: bookingIds } } })).toBe(0);
  });

  it("texts at the 2-hour reminder only when the setting is on, once per person", async () => {
    await setSmsReminders(true);
    smsSpy.sent = [];

    const oneOnOne = await seedUser("solo", "STUDENT", "01911000003");
    await seedBooking({ studentId: oneOnOne.id, startAt: hours(20) });

    const run = await sendDueReminders({ now: baseNow });
    // Only the group class is inside two hours. Seat A and the tutor have
    // numbers; seat B has none and seat C's number is not a BD mobile.
    expect(run.sms).toBe(2);
    expect(smsSpy.sent.sort()).toEqual(["8801711000001", "8801811000002"]);
    // The 24-hour reminder for the 1-on-1 is email only.
    expect(await emailsTo(oneOnOne.id, "REMINDER_24H")).toBe(1);

    const again = await sendDueReminders({ now: baseNow });
    expect(again.sms).toBe(0);
    expect(again.reminders).toBe(0);
    expect(smsSpy.sent).toHaveLength(2);

    const sms = await prisma.smsLog.findMany({ where: { bookingId: { in: bookingIds } } });
    expect(sms.every((row) => row.status === "SENT")).toBe(true);
    expect(sms.map((row) => row.text).join("\n")).toContain("itakitaa: Physics 1 exam sprint");
  });

  it("retries a failed text on a later run, then gives up after three tries", async () => {
    const late = await seedUser("late", "STUDENT", "01611000004");
    await seedBooking({ studentId: late.id, startAt: hours(20.5) });
    const now = hours(19); // 1.5h before the new booking
    smsSpy.sent = [];
    smsSpy.fail = true;

    await sendDueReminders({ now });
    await sendDueReminders({ now });
    await sendDueReminders({ now });
    await sendDueReminders({ now });
    const failed = await prisma.smsLog.findFirstOrThrow({ where: { userId: late.id } });
    expect(failed.status).toBe("FAILED");
    expect(failed.attempts).toBe(3);

    smsSpy.fail = false;
    const after = await sendDueReminders({ now });
    expect(after.sms).toBe(0);
    expect(smsSpy.sent).not.toContain("8801611000004");
  });
});
