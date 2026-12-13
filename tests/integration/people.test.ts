import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/email/tutor-emails", () => ({
  sendTutorApprovedEmail: vi.fn().mockResolvedValue(undefined),
  sendTutorRejectedEmail: vi.fn().mockResolvedValue(undefined),
  sendTutorSuspendedEmail: vi.fn().mockResolvedValue(undefined),
  sendTutorReinstatedEmail: vi.fn().mockResolvedValue(undefined),
}));

import { PrismaClient } from "@prisma/client";
import { parseUserListFilters } from "@/lib/people";
import {
  getSafetyCase,
  getUserTimeline,
  listSafetyCases,
  listUsersForAdmin,
} from "@/server/services/people-queries";
import {
  addAdminNote,
  escalateRepeatFlagger,
  reinstateTutorProfile,
  resetPhoneVerification,
  setFraudWatch,
  suspendTutorProfile,
} from "@/server/services/people-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

describeWithDatabase("D065 people and safety", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  const userIds: string[] = [];
  let adminId = "";
  let studentId = "";
  let tutorUserId = "";
  let tutorId = "";
  let bookingId = "";

  async function seedUser(key: string, role: "STUDENT" | "TUTOR" | "ADMIN", extra: object = {}) {
    const user = await prisma.user.create({
      data: {
        email: `d063-${key}-${suffix}@example.test`,
        passwordHash: "unused",
        name: `D065 ${key} ${suffix}`,
        role,
        emailVerifiedAt: new Date(),
        ...extra,
      },
    });
    userIds.push(user.id);
    return user.id;
  }

  beforeAll(async () => {
    adminId = await seedUser("admin", "ADMIN");
    studentId = await seedUser("student", "STUDENT", { phone: "01711000000", phoneVerifiedAt: new Date() });
    tutorUserId = await seedUser("tutor", "TUTOR");
    const tutor = await prisma.tutorProfile.create({
      data: { userId: tutorUserId, slug: `d063-${suffix}`, bio: "Bio", status: "APPROVED", approvedAt: new Date() },
    });
    tutorId = tutor.id;
    const now = Date.now();
    const booking = await prisma.booking.create({
      data: {
        code: `ITK-D065-${suffix}`,
        studentId,
        tutorId,
        courseName: "D065 Physics",
        startAt: new Date(now + 48 * 3600_000),
        endAt: new Date(now + 49 * 3600_000),
        durationMinutes: 60,
        hourlyRate: 300,
        sessionFee: 300,
        status: "CONFIRMED",
      },
    });
    bookingId = booking.id;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({
      where: { OR: [{ actorId: { in: userIds } }, { entityId: { in: [...userIds, tutorId] } }] },
    });
    await prisma.adminNote.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.fraudFlag.deleteMany({ where: { senderId: { in: userIds } } });
    await prisma.chatReport.deleteMany({ where: { bookingId } });
    await prisma.message.deleteMany({ where: { bookingId } });
    await prisma.booking.deleteMany({ where: { id: bookingId } });
    await prisma.tutorProfile.deleteMany({ where: { id: tutorId } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("keeps private notes with an audit row and shows them on the timeline", async () => {
    await addAdminNote(adminId, studentId, "Called her, she will reschedule herself.", prisma);
    const timeline = await getUserTimeline(studentId, prisma);
    expect(timeline[0]).toMatchObject({ kind: "note", detail: "Called her, she will reschedule herself." });
    expect(timeline.some((e) => e.title === "Admin note added")).toBe(false);
    expect(await prisma.auditLog.count({ where: { action: "ADMIN_NOTE_ADDED", entityId: studentId } })).toBe(1);
  });

  it("resets a verified phone once", async () => {
    await resetPhoneVerification(adminId, studentId, "Changed SIM last week", prisma);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: studentId } });
    expect(user.phoneVerifiedAt).toBeNull();
    await expect(resetPhoneVerification(adminId, studentId, "Again for no reason", prisma)).rejects.toMatchObject({
      code: "PHONE_NOT_VERIFIED",
    });
  });

  it("raises and clears fraud watch, refusing a double raise", async () => {
    await setFraudWatch(adminId, studentId, { on: true, reason: "Asked to pay outside" }, {}, prisma);
    await expect(
      setFraudWatch(adminId, studentId, { on: true, reason: "Asked to pay outside" }, {}, prisma),
    ).rejects.toMatchObject({ code: "ALREADY_ON_WATCH" });

    const fraud = await listUsersForAdmin(parseUserListFilters({ status: "fraud", q: suffix }), {}, prisma);
    expect(fraud.rows.map((r) => r.id)).toEqual([studentId]);

    await setFraudWatch(adminId, studentId, { on: false, reason: "Checked, it was a misunderstanding" }, {}, prisma);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: studentId } });
    expect(user.fraudWatchAt).toBeNull();
  });

  it("refuses non-admin actors", async () => {
    await expect(addAdminNote(studentId, tutorUserId, "sneaky", prisma)).rejects.toMatchObject({ status: 403 });
  });

  it("escalates a third flagged message to fraud watch, once", async () => {
    for (let i = 0; i < 2; i += 1) {
      await prisma.message.create({
        data: {
          bookingId,
          senderId: tutorUserId,
          content: `call me 0171100000${i}`,
          flagged: true,
          flags: { create: { bookingId, senderId: tutorUserId, type: "PHONE_NUMBER" } },
        },
      });
    }
    expect(await escalateRepeatFlagger(tutorUserId, {}, prisma)).toBe(false);

    await prisma.message.create({
      data: {
        bookingId,
        senderId: tutorUserId,
        content: "bkash 01711000009",
        flagged: true,
        flags: { create: [{ bookingId, senderId: tutorUserId, type: "BKASH" }, { bookingId, senderId: tutorUserId, type: "PHONE_NUMBER" }] },
      },
    });
    expect(await escalateRepeatFlagger(tutorUserId, {}, prisma)).toBe(true);
    expect(await escalateRepeatFlagger(tutorUserId, {}, prisma)).toBe(false);

    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "FRAUD_WATCH_RAISED", entityId: tutorUserId } });
    expect(audit.actorId).toBeNull();
  });

  it("puts the repeat flagger at the top of the safety inbox with the chat to read", async () => {
    await prisma.chatReport.create({
      data: { bookingId, reporterId: tutorUserId, reportedUserId: studentId, category: "SPAM", details: "Spam links" },
    });
    const cases = await listSafetyCases({}, prisma);
    const mine = cases.filter((c) => [studentId, tutorUserId].includes(c.user.id));
    expect(mine.map((c) => c.user.id)).toEqual([tutorUserId, studentId]);
    expect(mine[0].counts).toMatchObject({ openFlags: 4, recentFlags: 3, fraudWatch: true });

    const detail = await getSafetyCase(tutorUserId, {}, prisma);
    expect(detail?.bookingIds).toEqual([bookingId]);
    expect(detail?.recentFlags).toBe(3);
  });

  it("pauses a live tutor, counts booked sessions, and reinstates", async () => {
    const paused = await suspendTutorProfile(adminId, tutorId, "Two reports under review", prisma);
    expect(paused.upcomingSessions).toBe(1);
    expect((await prisma.tutorProfile.findUniqueOrThrow({ where: { id: tutorId } })).status).toBe("SUSPENDED");
    await expect(suspendTutorProfile(adminId, tutorId, "Two reports under review", prisma)).rejects.toMatchObject({
      code: "STATUS_CHANGED",
    });

    await reinstateTutorProfile(adminId, tutorId, "Reports were unfounded", prisma);
    const tutor = await prisma.tutorProfile.findUniqueOrThrow({ where: { id: tutorId } });
    expect(tutor.status).toBe("APPROVED");
    expect(tutor.rejectionReason).toBeNull();

    const timeline = await getUserTimeline(tutorUserId, prisma);
    expect(timeline.map((e) => e.title)).toEqual(
      expect.arrayContaining(["Tutor suspended", "Tutor reinstated", "Booked by " + `D065 student ${suffix}`]),
    );
  });
});
