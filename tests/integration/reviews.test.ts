import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, type BookingStatus } from "@prisma/client";
import { REVIEW_HELD_PHONE_REASON } from "@/config/reviews";
import { createBooking } from "@/server/services/booking-service";
import { sendChatMessage } from "@/server/services/chat-service";
import {
  issueStrike,
  restrictUser,
  sendTutorWarning,
} from "@/server/services/moderation-service";
import {
  createReview,
  hideReview,
  sendDueReviewRequests,
  unhideReview,
} from "@/server/services/review-service";
import { getPublicTutorBySlug } from "@/server/services/search-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

type SeededUser = { id: string; email: string; name: string };

describeWithDatabase("reviews, rating moderation, strikes, and account blocks", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });

  const userIds: string[] = [];
  const profileIds: string[] = [];
  const bookingIds: string[] = [];
  const reviewIds: string[] = [];
  const strikeIds: string[] = [];
  let bookingSequence = 0;

  let admin: SeededUser;
  let student: SeededUser;
  let otherStudent: SeededUser;
  let tutor: SeededUser;
  let bannedStudent: SeededUser;
  let tutorProfileId = "";

  async function seedUser(options: {
    key: string;
    role: "STUDENT" | "TUTOR" | "ADMIN";
    isBanned?: boolean;
  }): Promise<SeededUser> {
    const email = `m8-${options.key}-${suffix}@example.test`;
    const name = `M8 ${options.key} ${suffix}`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "not-used-in-this-test",
        name,
        role: options.role,
        emailVerifiedAt: new Date(),
        isBanned: options.isBanned ?? false,
        avatarKey: options.role === "TUTOR" ? "m8-avatar.jpg" : null,
      },
    });
    userIds.push(user.id);
    return { id: user.id, email, name };
  }

  async function seedBooking(options: {
    status: BookingStatus;
    studentId?: string;
    startAt: Date;
    endAt: Date;
    completedAt?: Date | null;
  }) {
    bookingSequence += 1;
    const amount = 250;
    const tutorPayout = 213;

    const booking = await prisma.booking.create({
      data: {
        code: `ITK-M8-${bookingSequence}-${suffix}`,
        studentId: options.studentId ?? student.id,
        tutorId: tutorProfileId,
        courseName: "M8 Algebra",
        startAt: options.startAt,
        endAt: options.endAt,
        durationMinutes: 60,
        hourlyRate: amount,
        sessionFee: amount,
        status: options.status,
        completedAt: options.completedAt ?? null,
        meetLink: `https://meet.google.com/m8-${suffix}`,
        payment: {
          create: {
            provider: "MANUAL",
            status: "HELD",
            amount,
            amountDue: amount,
            commission: amount - tutorPayout,
            tutorPayout,
          },
        },
      },
    });

    bookingIds.push(booking.id);
    return booking;
  }

  beforeAll(async () => {
    admin = await seedUser({ key: "admin", role: "ADMIN" });
    student = await seedUser({ key: "student", role: "STUDENT" });
    otherStudent = await seedUser({ key: "other", role: "STUDENT" });
    tutor = await seedUser({ key: "tutor", role: "TUTOR" });
    bannedStudent = await seedUser({
      key: "banned",
      role: "STUDENT",
      isBanned: true,
    });

    const profile = await prisma.tutorProfile.create({
      data: {
        userId: tutor.id,
        slug: `m8-tutor-${suffix}`,
        bio: "A patient M8 tutor with a complete public profile for review tests.",
        hourlyRate: 250,
        demoVideoKey: "m8-demo.mp4",
        meetLink: `https://meet.google.com/m8-${suffix}`,
        status: "APPROVED",
        approvedAt: new Date(),
        courses: {
          create: {
            courseName: "M8 Algebra",
            universityCode: "M8 101",
          },
        },
      },
    });
    tutorProfileId = profile.id;
    profileIds.push(profile.id);
  }, 120_000);

  afterAll(async () => {
    if (bookingIds.length > 0) {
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
      await prisma.payment.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.review.deleteMany({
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
                in: [...bookingIds, ...reviewIds, ...strikeIds, ...userIds],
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

  it("creates one review, updates the tutor aggregate, and rejects a duplicate", async () => {
    const booking = await seedBooking({
      status: "COMPLETED",
      startAt: new Date("2026-10-20T05:00:00.000Z"),
      endAt: new Date("2026-10-20T06:00:00.000Z"),
      completedAt: new Date("2026-10-20T06:05:00.000Z"),
    });

    const result = await createReview(student.id, booking.id, {
      rating: 5,
      comment: "Clear explanations and a calm pace.",
    });
    reviewIds.push(result.reviewId);

    expect(result.ratingAvg).toBe(5);
    expect(result.ratingCount).toBe(1);

    const profile = await prisma.tutorProfile.findUniqueOrThrow({
      where: { id: tutorProfileId },
      select: { ratingAvg: true, ratingCount: true },
    });
    expect(profile.ratingAvg).toBe(5);
    expect(profile.ratingCount).toBe(1);

    await expect(
      createReview(student.id, booking.id, {
        rating: 4,
        comment: "Trying again should not overwrite the first review.",
      }),
    ).rejects.toMatchObject({ code: "REVIEW_ALREADY_SUBMITTED" });

    const count = await prisma.review.count({
      where: { bookingId: booking.id },
    });
    expect(count).toBe(1);
  });

  it("rejects a non-student, another student, and an incomplete booking", async () => {
    const booking = await seedBooking({
      status: "COMPLETED",
      startAt: new Date("2026-10-19T05:00:00.000Z"),
      endAt: new Date("2026-10-19T06:00:00.000Z"),
      completedAt: new Date("2026-10-19T06:05:00.000Z"),
    });

    await expect(
      createReview(tutor.id, booking.id, { rating: 5, comment: null }),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });

    await expect(
      createReview(otherStudent.id, booking.id, {
        rating: 5,
        comment: null,
      }),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });

    const incomplete = await seedBooking({
      status: "COMPLETION_PENDING",
      startAt: new Date("2026-10-19T07:00:00.000Z"),
      endAt: new Date("2026-10-19T08:00:00.000Z"),
    });

    await expect(
      createReview(student.id, incomplete.id, {
        rating: 4,
        comment: null,
      }),
    ).rejects.toMatchObject({ code: "REVIEW_NOT_OPEN" });
  });

  it("hides a review, recalculates the aggregate, and unhides it", async () => {
    const booking = await seedBooking({
      status: "COMPLETED",
      startAt: new Date("2026-10-18T05:00:00.000Z"),
      endAt: new Date("2026-10-18T06:00:00.000Z"),
      completedAt: new Date("2026-10-18T06:05:00.000Z"),
    });

    const created = await createReview(student.id, booking.id, {
      rating: 2,
      comment: "The session started late and felt rushed.",
    });
    reviewIds.push(created.reviewId);

    const hidden = await hideReview(
      admin.id,
      created.reviewId,
      "The note includes a third person's full phone number.",
    );
    expect(hidden.isHidden).toBe(true);
    expect(hidden.ratingCount).toBe(1);
    expect(hidden.ratingAvg).toBe(5);

    const hiddenProfile = await prisma.tutorProfile.findUniqueOrThrow({
      where: { id: tutorProfileId },
      select: { ratingAvg: true, ratingCount: true },
    });
    expect(hiddenProfile.ratingAvg).toBe(5);
    expect(hiddenProfile.ratingCount).toBe(1);

    const publicProfile = await getPublicTutorBySlug(`m8-tutor-${suffix}`);
    expect(publicProfile).not.toBeNull();
    expect(publicProfile?.ratingCount).toBe(1);
    expect(publicProfile?.reviews.map((review) => review.id)).not.toContain(
      created.reviewId,
    );

    const visibleAgain = await unhideReview(admin.id, created.reviewId);
    expect(visibleAgain.isHidden).toBe(false);
    expect(visibleAgain.ratingCount).toBe(2);
    expect(visibleAgain.ratingAvg).toBe(3.5);

    const visibleProfile = await getPublicTutorBySlug(`m8-tutor-${suffix}`);
    expect(visibleProfile?.reviews).toHaveLength(2);
    expect(visibleProfile?.reviews.map((review) => review.id)).toContain(
      created.reviewId,
    );
    expect(visibleProfile?.reviews[0].reviewerName).not.toContain("student");
  });

  it("holds a note with a phone number out of the profile and the rating (D097)", async () => {
    const booking = await seedBooking({
      studentId: otherStudent.id,
      status: "COMPLETED",
      startAt: new Date("2026-10-21T05:00:00.000Z"),
      endAt: new Date("2026-10-21T06:00:00.000Z"),
    });
    const before = await prisma.tutorProfile.findUniqueOrThrow({ where: { id: tutorProfileId } });

    const result = await createReview(
      otherStudent.id,
      booking.id,
      { rating: 1, comment: "Call 01712-345678 for private lessons" },
      {},
      prisma,
    );
    reviewIds.push(result.reviewId);

    expect(result.ratingCount).toBe(before.ratingCount);
    const saved = await prisma.review.findUniqueOrThrow({ where: { id: result.reviewId } });
    expect(saved).toMatchObject({ isHidden: true, hiddenReason: REVIEW_HELD_PHONE_REASON });
  });

  it("asks for a review once per completed booking", async () => {
    // A fixed, old window keeps this cron test from picking up unrelated
    // completed bookings in a shared development database.
    const completedAt = new Date("2020-01-01T06:05:00.000Z");
    const now = new Date("2020-01-02T06:00:00.000Z");
    const booking = await seedBooking({
      status: "COMPLETED",
      startAt: new Date("2020-01-01T05:00:00.000Z"),
      endAt: new Date("2020-01-01T06:00:00.000Z"),
      completedAt,
    });

    const first = await sendDueReviewRequests({ now });
    expect(first.scanned).toBeGreaterThanOrEqual(1);

    const second = await sendDueReviewRequests({ now });
    expect(second.sent).toBe(0);

    const messages = await prisma.emailLog.findMany({
      where: { dedupeKey: `booking:${booking.id}:review_request_student` },
    });
    expect(messages).toHaveLength(1);
    expect(messages[0].type).toBe("REVIEW_REQUEST");
    expect(messages[0].status).toBe("SENT");
  });

  it("records an admin warning and sends the tutor email once", async () => {
    const result = await sendTutorWarning(admin.id, tutor.id, {
      reason:
        "Please keep payment conversations on the platform and never ask a student to pay outside itakitaa.",
    });
    strikeIds.push(result.strikeId);
    expect(result.emailResult).toBe("sent");

    const warning = await prisma.strike.findUniqueOrThrow({
      where: { id: result.strikeId },
    });
    expect(warning.type).toBe("WARNING");
    expect(warning.isActive).toBe(true);

    const emails = await prisma.emailLog.findMany({
      where: { dedupeKey: `strike:${result.strikeId}:tutor_warning` },
    });
    expect(emails).toHaveLength(1);
    expect(emails[0].type).toBe("TUTOR_WARNING");
    expect(emails[0].status).toBe("SENT");

    const issued = await issueStrike(admin.id, tutor.id, {
      type: "HARASSMENT",
      reason: "Confirmed after reviewing the full booking transcript.",
    });
    strikeIds.push(issued.strikeId);
    expect(issued.type).toBe("HARASSMENT");
  });

  it("blocks a banned account from booking and chat", async () => {
    await expect(
      createBooking(
        bannedStudent.id,
        {
          tutorSlug: "anything",
          courseId: "anything",
          startAt: new Date().toISOString(),
        },
        { now: new Date() },
      ),
    ).rejects.toMatchObject({ code: "ACCOUNT_RESTRICTED" });

    const chatBooking = await seedBooking({
      status: "CONFIRMED",
      studentId: bannedStudent.id,
      startAt: new Date(Date.now() - 10 * 60_000),
      endAt: new Date(Date.now() + 50 * 60_000),
    });

    await expect(
      sendChatMessage({
        bookingId: chatBooking.id,
        senderId: bannedStudent.id,
        content: "Hello, I have a quick question.",
      }),
    ).rejects.toMatchObject({ code: "ACCOUNT_RESTRICTED" });
  });

  it("suspends, blocks, and restores an account with audit rows", async () => {
    const now = new Date("2026-10-21T06:00:00.000Z");

    const suspended = await restrictUser(
      admin.id,
      otherStudent.id,
      {
        action: "SUSPEND",
        reason: "Repeated harassment after a prior warning.",
        suspendDays: 7,
      },
      { now },
    );
    expect(suspended.isBanned).toBe(false);
    expect(suspended.suspendedUntil?.toISOString()).toBe(
      "2026-10-28T06:00:00.000Z",
    );

    await expect(
      createBooking(
        otherStudent.id,
        {
          tutorSlug: "anything",
          courseId: "anything",
          startAt: now.toISOString(),
        },
        { now },
      ),
    ).rejects.toMatchObject({ code: "ACCOUNT_RESTRICTED" });

    const restored = await restrictUser(
      admin.id,
      otherStudent.id,
      { action: "RESTORE" },
      { now: new Date(now.getTime() + 60_000) },
    );
    expect(restored.isBanned).toBe(false);
    expect(restored.suspendedUntil).toBeNull();

    const banned = await restrictUser(
      admin.id,
      otherStudent.id,
      {
        action: "BAN",
        reason: "A confirmed safety issue after reviewing the transcript.",
      },
      { now },
    );
    expect(banned.isBanned).toBe(true);

    const audits = await prisma.auditLog.findMany({
      where: {
        entityType: "User",
        entityId: otherStudent.id,
        action: { in: ["USER_SUSPENDED", "USER_RESTORED", "USER_BANNED"] },
      },
      select: { action: true },
      orderBy: { createdAt: "asc" },
    });
    expect(audits.map((row) => row.action)).toEqual([
      "USER_SUSPENDED",
      "USER_RESTORED",
      "USER_BANNED",
    ]);

    await restrictUser(
      admin.id,
      otherStudent.id,
      { action: "RESTORE" },
      { now: new Date(now.getTime() + 120_000) },
    );
  });
});
