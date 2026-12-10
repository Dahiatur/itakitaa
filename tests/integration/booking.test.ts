import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import type { BookingSlot } from "@/lib/slots";
import {
  cancelUnpaidBooking,
  createBooking,
  expireHolds,
  getBookingForParticipant,
  getTutorSlots,
} from "@/server/services/booking-service";
import {
  createAvailabilityWindow,
  deleteAvailabilityWindow,
  updateAvailabilityWindow,
} from "@/server/services/availability-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

type SeededUser = { id: string; email: string };

describeWithDatabase("availability, booking, and hold expiry", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });

  const now = new Date();
  const userIds: string[] = [];
  const profileIds: string[] = [];

  let tutor: SeededUser;
  let tutorProfileId = "";
  let tutorSlug = "";
  let tutorCourseId = "";
  let studentA: SeededUser;
  let studentB: SeededUser;
  let unverified: SeededUser;
  let banned: SeededUser;
  let suspended: SeededUser;
  let draftTutor: SeededUser;
  let draftTutorSlug = "";
  let draftTutorCourseId = "";
  let otherWindowId = "";

  let slots: BookingSlot[] = [];

  async function seedUser(options: {
    key: string;
    role: "STUDENT" | "TUTOR";
    verified?: boolean;
    isBanned?: boolean;
    suspendedUntil?: Date | null;
  }): Promise<SeededUser> {
    const email = `m4-${options.key}-${suffix}@example.test`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "not-used-in-this-test",
        name: `M4 ${options.key} ${suffix}`,
        role: options.role,
        avatarKey:
          options.role === "TUTOR"
            ? "tutor-media/m4-fixture/photo/me.png"
            : null,
        emailVerifiedAt: options.verified === false ? null : new Date(),
        isBanned: options.isBanned ?? false,
        suspendedUntil: options.suspendedUntil ?? null,
      },
    });
    userIds.push(user.id);
    return { id: user.id, email };
  }

  async function seedTutorProfile(
    user: SeededUser,
    options: {
      slug: string;
      status: "DRAFT" | "APPROVED";
      courseName: string;
      window?: { dayOfWeek: number; startMinute: number; endMinute: number };
    },
  ) {
    const profile = await prisma.tutorProfile.create({
      data: {
        userId: user.id,
        slug: options.slug,
        bio: "A calm tutor who breaks hard chapters into small steps and practises exam-style questions with students.",
        hourlyRate: 200,
        demoVideoKey: `tutor-media/${user.id}/video/demo.mp4`,
        meetLink: `https://meet.google.com/m4-${suffix}`,
        status: options.status,
        approvedAt: options.status === "APPROVED" ? new Date() : null,
        courses: {
          create: [{ courseName: options.courseName, universityCode: "M4 101" }],
        },
      },
      include: { courses: true },
    });

    profileIds.push(profile.id);

    if (options.window) {
      const window = await prisma.availabilityWindow.create({
        data: { tutorId: profile.id, ...options.window },
      });
      return { profile, windowId: window.id };
    }

    return { profile, windowId: null };
  }

  beforeAll(async () => {
    tutor = await seedUser({ key: "tutor", role: "TUTOR" });
    const seededTutor = await seedTutorProfile(tutor, {
      slug: `m4-tutor-${suffix}`,
      status: "APPROVED",
      courseName: `M4 Circuits ${suffix}`,
      window: { dayOfWeek: 1, startMinute: 9 * 60, endMinute: 17 * 60 },
    });
    tutorProfileId = seededTutor.profile.id;
    tutorSlug = seededTutor.profile.slug;
    tutorCourseId = seededTutor.profile.courses[0].id;

    // Publish every day 09:00–17:00 Dhaka so slot generation is predictable.
    for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek += 1) {
      if (dayOfWeek === 1) continue;
      await prisma.availabilityWindow.create({
        data: {
          tutorId: tutorProfileId,
          dayOfWeek,
          startMinute: 9 * 60,
          endMinute: 17 * 60,
        },
      });
    }

    studentA = await seedUser({ key: "student-a", role: "STUDENT" });
    studentB = await seedUser({ key: "student-b", role: "STUDENT" });
    unverified = await seedUser({
      key: "unverified",
      role: "STUDENT",
      verified: false,
    });
    banned = await seedUser({
      key: "banned",
      role: "STUDENT",
      isBanned: true,
    });
    suspended = await seedUser({
      key: "suspended",
      role: "STUDENT",
      suspendedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    draftTutor = await seedUser({ key: "draft-tutor", role: "TUTOR" });
    const draft = await seedTutorProfile(draftTutor, {
      slug: `m4-draft-${suffix}`,
      status: "DRAFT",
      courseName: `M4 Draft Course ${suffix}`,
      window: { dayOfWeek: 1, startMinute: 9 * 60, endMinute: 17 * 60 },
    });
    draftTutorSlug = draft.profile.slug;
    draftTutorCourseId = draft.profile.courses[0].id;

    const otherTutor = await seedUser({ key: "other-tutor", role: "TUTOR" });
    const other = await seedTutorProfile(otherTutor, {
      slug: `m4-other-${suffix}`,
      status: "APPROVED",
      courseName: `M4 Other Course ${suffix}`,
      window: { dayOfWeek: 2, startMinute: 10 * 60, endMinute: 12 * 60 },
    });
    otherWindowId = other.windowId ?? "";

    slots = await getTutorSlots(tutorProfileId, now, prisma);
    expect(slots.length).toBeGreaterThan(6);
  }, 120_000);

  afterAll(async () => {
    const bookings = await prisma.booking.findMany({
      where: {
        OR: [
          { studentId: { in: userIds } },
          { tutorId: { in: profileIds } },
        ],
      },
      select: { id: true },
    });
    const bookingIds = bookings.map((booking) => booking.id);

    if (bookingIds.length > 0) {
      await prisma.payment.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }

    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  }, 120_000);

  function bookingInput(slot: BookingSlot, courseId = tutorCourseId) {
    return {
      tutorSlug,
      courseId,
      startAt: slot.startAt.toISOString(),
    };
  }

  it(
    "creates a booking and payment with a 15-minute hold and a price snapshot",
    async () => {
      const created = await createBooking(
        studentA.id,
        bookingInput(slots[0]),
        { now },
        prisma,
      );

      expect(created.status).toBe("PENDING_PAYMENT");
      expect(created.sessionFee).toBe(200);
      expect(created.holdExpiresAt?.toISOString()).toBe(
        new Date(now.getTime() + 15 * 60_000).toISOString(),
      );

      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: created.id },
        include: { payment: true },
      });

      expect(row.durationMinutes).toBe(60);
      expect(row.hourlyRate).toBe(200);
      expect(row.sessionFee).toBe(200);
      expect(row.courseName).toContain("Circuits");
      expect(row.code).toMatch(/^ITK-/);
      expect(row.payment).not.toBeNull();
      expect(row.payment?.status).toBe("PENDING");
      expect(row.payment?.amount).toBe(200);
      expect(row.payment?.amountDue).toBe(200);
      expect(row.payment?.tutorPayout).toBe(200);
    },
    90_000,
  );

  it(
    "rejects a slot that was never offered, a wrong course, and a late-notice request",
    async () => {
      await expect(
        createBooking(
          studentA.id,
          {
            ...bookingInput(slots[1]),
            startAt: new Date(slots[1].startAt.getTime() + 60_000).toISOString(),
          },
          { now },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE" });

      await expect(
        createBooking(
          studentA.id,
          bookingInput(slots[1], draftTutorCourseId),
          { now },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "COURSE_NOT_OFFERED" });

      // Asking 90 minutes before the slot breaks the 2-hour lead time.
      await expect(
        createBooking(
          studentA.id,
          bookingInput(slots[1]),
          { now: new Date(slots[1].startAt.getTime() - 90 * 60_000) },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE" });

      await expect(
        createBooking(
          studentA.id,
          {
            tutorSlug: draftTutorSlug,
            courseId: draftTutorCourseId,
            startAt: slots[1].startAt.toISOString(),
          },
          { now },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "TUTOR_UNAVAILABLE" });
    },
    90_000,
  );

  it(
    "rejects unverified, banned, suspended, and tutor accounts",
    async () => {
      await expect(
        createBooking(unverified.id, bookingInput(slots[1]), { now }, prisma),
      ).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });

      await expect(
        createBooking(banned.id, bookingInput(slots[1]), { now }, prisma),
      ).rejects.toMatchObject({ code: "ACCOUNT_RESTRICTED" });

      await expect(
        createBooking(suspended.id, bookingInput(slots[1]), { now }, prisma),
      ).rejects.toMatchObject({ code: "ACCOUNT_RESTRICTED" });

      await expect(
        createBooking(tutor.id, bookingInput(slots[1]), { now }, prisma),
      ).rejects.toMatchObject({ code: "STUDENT_ONLY" });

      process.env.PHONE_VERIFICATION = "before_booking";
      try {
        await expect(
          createBooking(studentB.id, bookingInput(slots[1]), { now }, prisma),
        ).rejects.toMatchObject({ code: "PHONE_NOT_VERIFIED" });
      } finally {
        delete process.env.PHONE_VERIFICATION;
      }
    },
    90_000,
  );

  it(
    "lets exactly one of two simultaneous bookings win the slot",
    async () => {
      const results = await Promise.allSettled([
        createBooking(studentA.id, bookingInput(slots[2]), { now }, prisma),
        createBooking(studentB.id, bookingInput(slots[2]), { now }, prisma),
      ]);

      const fulfilled = results.filter(
        (result) => result.status === "fulfilled",
      );
      const rejected = results.filter(
        (result) => result.status === "rejected",
      );

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      const reason = (rejected[0] as PromiseRejectedResult).reason as {
        code?: string;
      };
      expect(["SLOT_TAKEN", "SLOT_UNAVAILABLE"]).toContain(reason.code);
    },
    90_000,
  );

  it(
    "expires a lapsed hold idempotently and frees the slot",
    async () => {
      const held = await createBooking(
        studentA.id,
        bookingInput(slots[3]),
        { now },
        prisma,
      );

      await prisma.booking.update({
        where: { id: held.id },
        data: { holdExpiresAt: new Date(now.getTime() - 60_000) },
      });

      const first = await expireHolds({ now }, prisma);
      expect(first.expired).toBe(1);

      const second = await expireHolds({ now }, prisma);
      expect(second.expired).toBe(0);

      const expired = await prisma.booking.findUniqueOrThrow({
        where: { id: held.id },
        include: { payment: true },
      });
      expect(expired.status).toBe("EXPIRED");
      expect(expired.cancellationReason).toBe("HOLD_EXPIRED");
      expect(expired.payment?.status).toBe("FAILED");

      const rebooked = await createBooking(
        studentB.id,
        bookingInput(slots[3]),
        { now },
        prisma,
      );
      expect(rebooked.status).toBe("PENDING_PAYMENT");
    },
    90_000,
  );

  it(
    "frees the slot when a student cancels an unpaid booking",
    async () => {
      const held = await createBooking(
        studentA.id,
        bookingInput(slots[4]),
        { now },
        prisma,
      );

      // A stranger cannot see or cancel the booking.
      await expect(
        getBookingForParticipant(held.id, studentB.id, prisma),
      ).resolves.toBeNull();
      await expect(
        cancelUnpaidBooking(held.id, studentB.id, { now }, prisma),
      ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });

      const cancelled = await cancelUnpaidBooking(
        held.id,
        studentA.id,
        { now },
        prisma,
      );
      expect(cancelled.status).toBe("CANCELLED");

      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: held.id },
        include: { payment: true },
      });
      expect(row.status).toBe("CANCELLED");
      expect(row.cancelledAt).toBeInstanceOf(Date);
      expect(row.payment?.status).toBe("FAILED");

      await expect(
        cancelUnpaidBooking(held.id, studentA.id, { now }, prisma),
      ).rejects.toMatchObject({ code: "CANNOT_CANCEL" });

      const rebooked = await createBooking(
        studentB.id,
        bookingInput(slots[4]),
        { now },
        prisma,
      );
      expect(rebooked.status).toBe("PENDING_PAYMENT");
    },
    90_000,
  );

  it(
    "refuses to cancel a hold that already lapsed",
    async () => {
      const held = await createBooking(
        studentA.id,
        bookingInput(slots[5]),
        { now },
        prisma,
      );

      await prisma.booking.update({
        where: { id: held.id },
        data: { holdExpiresAt: new Date(now.getTime() - 60_000) },
      });

      await expect(
        cancelUnpaidBooking(held.id, studentA.id, { now }, prisma),
      ).rejects.toMatchObject({ code: "HOLD_EXPIRED" });
    },
    90_000,
  );

  it(
    "guards availability by role, approval, ownership, and overlap",
    async () => {
      await expect(
        createAvailabilityWindow(
          studentA.id,
          { dayOfWeek: 3, startMinute: 600, endMinute: 720 },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      await expect(
        createAvailabilityWindow(
          draftTutor.id,
          { dayOfWeek: 3, startMinute: 600, endMinute: 720 },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "AVAILABILITY_LOCKED" });

      await expect(
        createAvailabilityWindow(
          tutor.id,
          { dayOfWeek: 1, startMinute: 600, endMinute: 720 },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "WINDOW_OVERLAP" });

      // Another tutor's window is invisible to this owner.
      await expect(
        updateAvailabilityWindow(
          tutor.id,
          otherWindowId,
          { dayOfWeek: 2, startMinute: 600, endMinute: 720 },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "WINDOW_NOT_FOUND" });

      await expect(
        deleteAvailabilityWindow(tutor.id, otherWindowId, prisma),
      ).rejects.toMatchObject({ code: "WINDOW_NOT_FOUND" });

      const evening = await createAvailabilityWindow(
        tutor.id,
        { dayOfWeek: 1, startMinute: 18 * 60, endMinute: 20 * 60 },
        prisma,
      );
      expect(evening.endMinute).toBe(1200);

      await expect(
        updateAvailabilityWindow(
          tutor.id,
          evening.id,
          { dayOfWeek: 1, startMinute: 9 * 60, endMinute: 11 * 60 },
          prisma,
        ),
      ).rejects.toMatchObject({ code: "WINDOW_OVERLAP" });

      await expect(
        deleteAvailabilityWindow(tutor.id, evening.id, prisma),
      ).resolves.toEqual({ id: evening.id });
    },
    90_000,
  );
});
