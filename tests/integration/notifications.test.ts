import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { markNotificationsSeen, readNotifications } from "@/server/services/notification-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;
const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

describeWithDatabase("notification bell", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  const now = new Date();
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
  let studentId = "";
  let tutorUserId = "";
  let bookingId = "";

  const user = (key: string, role: "STUDENT" | "TUTOR") =>
    prisma.user.create({
      data: {
        email: `bell-${key}-${suffix}@example.test`,
        passwordHash: "x",
        name: `Bell ${key}`,
        role,
        notificationsSeenAt: ago(60),
      },
    });
  const read = (id: string, role: "STUDENT" | "TUTOR") =>
    readNotifications({ id, role, adminRole: null }, prisma, now);

  beforeAll(async () => {
    studentId = (await user("student", "STUDENT")).id;
    tutorUserId = (await user("tutor", "TUTOR")).id;
    const tutor = await prisma.tutorProfile.create({
      data: { userId: tutorUserId, slug: `bell-${suffix}`, bio: "bio", status: "APPROVED" },
    });
    bookingId = (
      await prisma.booking.create({
        data: {
          code: `BELL-${suffix}`,
          studentId,
          tutorId: tutor.id,
          courseName: "Physics",
          startAt: new Date(now.getTime() + 86_400_000),
          endAt: new Date(now.getTime() + 90_000_000),
          hourlyRate: 200,
          sessionFee: 200,
          status: "CONFIRMED",
        },
      })
    ).id;
    await prisma.emailLog.create({
      data: {
        dedupeKey: `bell-${suffix}`,
        type: "PAYMENT_CONFIRMED",
        to: "x@example.test",
        userId: studentId,
        bookingId,
        html: "secret link",
        createdAt: ago(10),
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("shows my own events only, and clears them once seen", async () => {
    const feed = await read(studentId, "STUDENT");
    expect(feed.items.map((i) => i.title)).toEqual(["Session confirmed"]);
    expect(feed.unread).toBe(1);
    expect(JSON.stringify(feed)).not.toContain("secret link");
    expect((await read(tutorUserId, "TUTOR")).items).toEqual([]);

    await markNotificationsSeen(studentId, now, prisma, now);
    expect((await read(studentId, "STUDENT")).unread).toBe(0);
    // An older timestamp never moves the marker back.
    await markNotificationsSeen(studentId, ago(120), prisma, now);
    expect((await read(studentId, "STUDENT")).unread).toBe(0);
  });

  it("shows an admin only the queues their role can act on", async () => {
    await prisma.payment.create({
      data: { bookingId, status: "SUBMITTED", amount: 200, amountDue: 200, commission: 30, tutorPayout: 170, submittedAt: ago(5) },
    });
    const todos = async (adminRole: "FINANCE" | "SUPPORT") =>
      (await readNotifications({ id: studentId, role: "ADMIN", adminRole }, prisma, now)).items
        .filter((item) => item.kind === "todo")
        .map((item) => item.href);
    expect(await todos("FINANCE")).toContain("/admin/payments");
    expect(await todos("SUPPORT")).not.toContain("/admin/payments");
  });

  it("keeps a held message invisible until it is released", async () => {
    await prisma.message.create({
      data: { bookingId, senderId: studentId, content: "my number", heldAt: ago(5), createdAt: ago(5) },
    });
    expect((await read(tutorUserId, "TUTOR")).items).toEqual([]);

    await prisma.message.updateMany({ where: { bookingId }, data: { releasedAt: ago(1) } });
    const feed = await read(tutorUserId, "TUTOR");
    expect(feed.items.map((i) => i.title)).toEqual(["New message from Bell student"]);
    expect(feed.unread).toBe(1);
  });

  it("drops a chat once I have replied", async () => {
    await prisma.message.create({ data: { bookingId, senderId: tutorUserId, content: "ok", createdAt: now } });
    expect((await read(tutorUserId, "TUTOR")).items).toEqual([]);
  });
});
