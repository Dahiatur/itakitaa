import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, type BookingStatus } from "@prisma/client";
import {
  createChatReport,
  getAdminChatData,
  getChatBookingForParticipant,
  listChatMessages,
  releaseHeldMessage,
  sendChatMessage,
} from "@/server/services/chat-service";
import { countRecentFlagsBySender } from "@/server/services/chat-queries";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

type SeededUser = { id: string; email: string };

describeWithDatabase("booking chat, flags, and safety reports", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });

  const userIds: string[] = [];
  const bookingIds: string[] = [];
  let student: SeededUser;
  let tutor: SeededUser;
  let otherStudent: SeededUser;
  let rateUser: SeededUser;
  let tutorProfileId = "";
  let bookingSequence = 0;

  process.env.ADMIN_EMAIL =
    process.env.ADMIN_EMAIL || "m6-admin-alerts@example.test";

  async function seedUser(options: {
    key: string;
    role: "STUDENT" | "TUTOR" | "ADMIN";
  }): Promise<SeededUser> {
    const email = `m6-${options.key}-${suffix}@example.test`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "not-used-in-this-test",
        name: `M6 ${options.key} ${suffix}`,
        role: options.role,
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return { id: user.id, email };
  }

  async function seedBooking(options: {
    status: BookingStatus;
    studentId?: string;
    completedAt?: Date | null;
    cancelledAt?: Date | null;
  }) {
    bookingSequence += 1;
    const startAt = new Date(
      Date.now() + (48 + bookingSequence * 3) * 3_600_000,
    );
    const booking = await prisma.booking.create({
      data: {
        code: `ITK-M6-${bookingSequence}-${suffix.slice(0, 4).toUpperCase()}`,
        studentId: options.studentId ?? student.id,
        tutorId: tutorProfileId,
        courseName: `M6 Course ${suffix}`,
        startAt,
        endAt: new Date(startAt.getTime() + 60 * 60_000),
        durationMinutes: 60,
        hourlyRate: 200,
        sessionFee: 200,
        status: options.status,
        completedAt: options.completedAt ?? null,
        cancelledAt: options.cancelledAt ?? null,
      },
    });

    bookingIds.push(booking.id);
    return booking;
  }

  beforeAll(async () => {
    student = await seedUser({ key: "student", role: "STUDENT" });
    otherStudent = await seedUser({ key: "other", role: "STUDENT" });
    rateUser = await seedUser({ key: "rate", role: "STUDENT" });
    tutor = await seedUser({ key: "tutor", role: "TUTOR" });

    const profile = await prisma.tutorProfile.create({
      data: {
        userId: tutor.id,
        slug: `m6-tutor-${suffix}`,
        bio: "A calm tutor for M6 chat tests, with enough detail to look like a real profile.",
        hourlyRate: 200,
        status: "APPROVED",
        approvedAt: new Date(),
      },
    });
    tutorProfileId = profile.id;
  }, 120_000);

  afterAll(async () => {
    if (bookingIds.length > 0) {
      await prisma.fraudFlag.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.chatReport.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.emailLog.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.message.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }

    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  }, 120_000);

  it("persists participant messages and denies a third user", async () => {
    const booking = await seedBooking({ status: "PENDING_PAYMENT" });

    const first = await sendChatMessage({
      bookingId: booking.id,
      senderId: student.id,
      content: "  Salam, can we cover chapter 4?  ",
      client: prisma,
    });
    const second = await sendChatMessage({
      bookingId: booking.id,
      senderId: tutor.id,
      content: "Walaikum salam. Yes, bring your notes.",
      client: prisma,
    });

    expect(first.message.content).toBe("Salam, can we cover chapter 4?");
    expect(first.flags).toBe(0);

    const messages = await listChatMessages(booking.id, tutor.id, prisma);
    expect(messages.map((message) => message.id)).toEqual([
      first.message.id,
      second.message.id,
    ]);
    expect(messages[1]?.sender.id).toBe(tutor.id);

    expect(
      await getChatBookingForParticipant(booking.id, otherStudent.id, prisma),
    ).toBeNull();

    await expect(
      sendChatMessage({
        bookingId: booking.id,
        senderId: otherStudent.id,
        content: "Let me in.",
        client: prisma,
      }),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });
  });

  it("flags phone, bKash, and WhatsApp with admin alert context", async () => {
    const booking = await seedBooking({ status: "CONFIRMED" });

    const result = await sendChatMessage({
      bookingId: booking.id,
      senderId: student.id,
      content: "bkash 01712-345678 or WhatsApp me",
      client: prisma,
    });

    expect(result.flags).toBe(3);
    // D068: the sender sees their message as sent, with no hint it is held.
    expect(result.message.content).toBe("bkash 01712-345678 or WhatsApp me");

    const message = await prisma.message.findUniqueOrThrow({
      where: { id: result.message.id },
      include: { flags: { orderBy: { type: "asc" } } },
    });
    expect(message.flagged).toBe(true);
    expect(message.flagReason).toBe("phone number, bKash or Nagad, WhatsApp");
    expect(message.flags.map((flag) => flag.type).sort()).toEqual([
      "BKASH",
      "PHONE_NUMBER",
      "WHATSAPP",
    ]);
    expect(message.flags.map((flag) => flag.matchedText)).toContain(
      "01712-345678",
    );

    const alert = await prisma.emailLog.findFirst({
      where: { bookingId: booking.id, type: "FLAG_ALERT" },
    });
    expect(alert?.dedupeKey).toBe(
      `booking:${booking.id}:sender:${student.id}:flag_alert:${message.createdAt.toISOString().slice(0, 13)}`,
    );

    const adminChat = await getAdminChatData(booking.id, prisma);
    expect(adminChat.messages).toHaveLength(1);
    expect(adminChat.messages[0]?.content).toBe(
      "bkash 01712-345678 or WhatsApp me",
    );

    expect(adminChat.messages[0]?.flags).toHaveLength(3);
    expect(message.heldAt).not.toBeNull();

    // Held: the sender sees it, the tutor does not, until an admin releases it.
    expect(
      (await listChatMessages(booking.id, student.id, prisma)).map((m) => m.id),
    ).toEqual([message.id]);
    expect(await listChatMessages(booking.id, tutor.id, prisma)).toEqual([]);

    expect(await releaseHeldMessage(message.id, new Date(), prisma)).toBe(true);
    expect(await releaseHeldMessage(message.id, new Date(), prisma)).toBe(false);
    expect(
      (await listChatMessages(booking.id, tutor.id, prisma))[0]?.content,
    ).toBe("bkash 01712-345678 or WhatsApp me");
  });

  it("delivers keyword-only flags and alerts admins quietly", async () => {
    const booking = await seedBooking({ status: "CONFIRMED" });
    const result = await sendChatMessage({
      bookingId: booking.id,
      senderId: student.id,
      content: "can we talk on telegram instead?",
      client: prisma,
    });
    expect(result.flags).toBe(1);
    const visible = await listChatMessages(booking.id, tutor.id, prisma);
    expect(visible.map((m) => m.id)).toEqual([result.message.id]);
  });

  it("counts flagged messages per sender, not keywords", async () => {
    const booking = await seedBooking({
      status: "CONFIRMED",
      studentId: otherStudent.id,
    });

    await sendChatMessage({
      bookingId: booking.id,
      senderId: otherStudent.id,
      content: "bkash 01712-345678 or WhatsApp me",
      client: prisma,
    });
    let counts = await countRecentFlagsBySender([otherStudent.id], prisma);
    expect(counts.get(otherStudent.id)).toBe(1);

    for (const content of ["send by bkash", "my whatsapp is open"]) {
      await sendChatMessage({
        bookingId: booking.id,
        senderId: otherStudent.id,
        content,
        client: prisma,
      });
    }
    counts = await countRecentFlagsBySender([otherStudent.id], prisma);
    expect(counts.get(otherStudent.id)).toBe(3);

    const future = new Date(Date.now() + 31 * 24 * 3_600_000);
    counts = await countRecentFlagsBySender([otherStudent.id], prisma, future);
    expect(counts.get(otherStudent.id)).toBeUndefined();
  });

  it("rejects the 21st message inside one minute", async () => {
    const booking = await seedBooking({
      status: "CONFIRMED",
      studentId: rateUser.id,
    });
    const now = new Date();

    await prisma.message.createMany({
      data: Array.from({ length: 20 }, (_, index) => ({
        bookingId: booking.id,
        senderId: rateUser.id,
        content: `Existing message ${index + 1}`,
        createdAt: now,
      })),
    });

    await expect(
      sendChatMessage({
        bookingId: booking.id,
        senderId: rateUser.id,
        content: "One more.",
        client: prisma,
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("makes terminal chats read-only and closes them after seven days", async () => {
    const completed = await seedBooking({
      status: "COMPLETED",
      completedAt: new Date(Date.now() - 60 * 60_000),
    });

    await expect(
      sendChatMessage({
        bookingId: completed.id,
        senderId: student.id,
        content: "One last question.",
        client: prisma,
      }),
    ).rejects.toMatchObject({ code: "CHAT_READ_ONLY" });

    expect(await listChatMessages(completed.id, student.id, prisma)).toEqual([]);

    const old = await seedBooking({
      status: "CANCELLED",
      cancelledAt: new Date(Date.now() - 8 * 24 * 60 * 60_000),
    });

    await expect(
      sendChatMessage({
        bookingId: old.id,
        senderId: student.id,
        content: "Are you there?",
        client: prisma,
      }),
    ).rejects.toMatchObject({ code: "CHAT_CLOSED" });
  });

  it("records a report with booking context and blocks duplicates", async () => {
    const booking = await seedBooking({ status: "CONFIRMED" });

    const report = await createChatReport({
      bookingId: booking.id,
      reporterId: student.id,
      category: "HARASSMENT",
      details: "They kept asking for my phone number.",
      client: prisma,
    });

    expect(report.category).toBe("HARASSMENT");

    const stored = await prisma.chatReport.findUniqueOrThrow({
      where: { id: report.id },
    });
    expect(stored.reporterId).toBe(student.id);
    expect(stored.reportedUserId).toBe(tutor.id);
    expect(stored.bookingId).toBe(booking.id);
    expect(stored.status).toBe("OPEN");

    await expect(
      createChatReport({
        bookingId: booking.id,
        reporterId: student.id,
        category: "SPAM",
        details: "",
        client: prisma,
      }),
    ).rejects.toMatchObject({ code: "REPORT_EXISTS" });

    const alert = await prisma.emailLog.findFirst({
      where: { bookingId: booking.id, type: "REPORT_ALERT" },
    });
    expect(alert?.dedupeKey).toBe(`report:${report.id}:admin_alert`);

    const adminChat = await getAdminChatData(booking.id, prisma);
    expect(adminChat.reports).toHaveLength(1);
    expect(adminChat.reports[0]?.reporter.id).toBe(student.id);
    expect(adminChat.reports[0]?.reportedUser.id).toBe(tutor.id);
  });
});
