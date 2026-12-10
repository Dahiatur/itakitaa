import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { DateTime } from "luxon";
import { createBooking, getTutorSlots } from "@/server/services/booking-service";
import {
  cancelCohort,
  createCohort,
  joinCohort,
  listOpenCohorts,
} from "@/server/services/cohort-service";
import {
  confirmPayment,
  submitPayment,
} from "@/server/services/payment-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

type SeededUser = { id: string; email: string };

describeWithDatabase("group classes (cohorts)", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });

  process.env.ADMIN_EMAIL =
    process.env.ADMIN_EMAIL || "d049-admin-alerts@example.test";

  const now = new Date();
  const userIds: string[] = [];
  let tutorProfileId = "";
  let tutorSlug = "";
  let courseId = "";
  let tutor: SeededUser;
  let admin: SeededUser;
  const students: SeededUser[] = [];
  let trxCounter = 0;

  async function seedUser(key: string, role: "STUDENT" | "TUTOR" | "ADMIN") {
    const email = `d049-${key}-${suffix}@example.test`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: "not-used-in-this-test",
        name: `D049 ${key} ${suffix}`,
        role,
        emailVerifiedAt: new Date(),
        avatarKey: role === "TUTOR" ? "tutor-media/d049/photo/me.png" : null,
      },
    });
    userIds.push(user.id);
    return { id: user.id, email };
  }

  /** A Dhaka date/time `days` ahead, on the hour. */
  function dhakaAhead(days: number, hour: number) {
    const dt = DateTime.fromJSDate(now, { zone: "Asia/Dhaka" })
      .plus({ days })
      .set({ hour, minute: 0, second: 0, millisecond: 0 });
    return { date: dt.toISODate() ?? "", startTime: dt.toFormat("HH:mm"), at: dt.toJSDate() };
  }

  async function pay(bookingId: string, studentId: string, amount: number) {
    trxCounter += 1;
    await submitPayment(
      bookingId,
      studentId,
      {
        senderPhone: "01712345678",
        trxId: `D049${trxCounter}${suffix.slice(0, 4).toUpperCase()}`,
        claimedAmount: amount,
      },
      { now },
      prisma,
    );
    const payment = await prisma.payment.findUniqueOrThrow({
      where: { bookingId },
      select: { id: true },
    });
    return payment.id;
  }

  beforeAll(async () => {
    tutor = await seedUser("tutor", "TUTOR");
    admin = await seedUser("admin", "ADMIN");
    for (let i = 0; i < 7; i += 1) {
      students.push(await seedUser(`student-${i}`, "STUDENT"));
    }

    const profile = await prisma.tutorProfile.create({
      data: {
        userId: tutor.id,
        slug: `d049-tutor-${suffix}`,
        bio: "A tutor who runs small exam-rescue classes for group-class integration tests.",
        hourlyRate: 200,
        demoVideoKey: `tutor-media/${tutor.id}/video/demo.mp4`,
        meetLink: `https://meet.google.com/d049-${suffix}`,
        status: "APPROVED",
        approvedAt: new Date(),
        courses: { create: [{ courseName: `D049 Circuits ${suffix}` }] },
      },
      include: { courses: true },
    });
    tutorProfileId = profile.id;
    tutorSlug = profile.slug;
    courseId = profile.courses[0].id;

    // Open every day 08:00–22:00 Dhaka so 1-on-1 slots exist around classes.
    for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek += 1) {
      await prisma.availabilityWindow.create({
        data: { tutorId: profileId(), dayOfWeek, startMinute: 8 * 60, endMinute: 22 * 60 },
      });
    }
  }, 120_000);

  function profileId() {
    return tutorProfileId;
  }

  afterAll(async () => {
    const bookings = await prisma.booking.findMany({
      where: { tutorId: tutorProfileId },
      select: { id: true },
    });
    const ids = bookings.map((b) => b.id);
    if (ids.length > 0) {
      await prisma.refund.deleteMany({ where: { bookingId: { in: ids } } });
      await prisma.payout.deleteMany({ where: { bookingId: { in: ids } } });
      await prisma.emailLog.deleteMany({ where: { bookingId: { in: ids } } });
      await prisma.payment.deleteMany({ where: { bookingId: { in: ids } } });
      await prisma.booking.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.cohort.deleteMany({ where: { tutorId: tutorProfileId } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
    await prisma.emailLog.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.tutorProfile.deleteMany({ where: { id: tutorProfileId } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  }, 120_000);

  it("creates a class, blocks its time for 1-on-1, and refuses overlaps", async () => {
    const when = dhakaAhead(5, 18);
    const cohort = await createCohort(
      tutor.id,
      {
        courseId,
        title: "Circuits midterm rescue",
        date: when.date,
        startTime: when.startTime,
        durationMinutes: 120,
        seatPrice: 300,
        capacity: 5,
      },
      { now },
      prisma,
    );
    expect(cohort.code).toMatch(/^GRP-/);

    const stored = await prisma.cohort.findUniqueOrThrow({ where: { id: cohort.id } });
    expect(stored.commissionPercent).toBe(25);
    expect(stored.minSeats).toBe(5);

    const slots = await getTutorSlots(tutorProfileId, now, prisma);
    const blocked = slots.filter(
      (s) => s.startAt < cohort.endAt && s.endAt > cohort.startAt,
    );
    expect(blocked).toHaveLength(0);

    await expect(
      createCohort(
        tutor.id,
        {
          courseId,
          title: "Overlapping class",
          date: when.date,
          startTime: dhakaAhead(5, 19).startTime,
          durationMinutes: 60,
          seatPrice: 300,
          capacity: 5,
        },
        { now },
        prisma,
      ),
    ).rejects.toMatchObject({ code: "TIME_CONFLICT" });

    await expect(
      createCohort(
        tutor.id,
        {
          courseId,
          title: "Too soon to fill",
          date: dhakaAhead(1, 18).date,
          startTime: "18:00",
          durationMinutes: 60,
          seatPrice: 300,
          capacity: 5,
        },
        { now },
        prisma,
      ),
    ).rejects.toMatchObject({ code: "START_OUT_OF_RANGE" });

    await expect(
      createCohort(
        students[0].id,
        {
          courseId,
          title: "Student can't publish",
          date: dhakaAhead(6, 18).date,
          startTime: "18:00",
          durationMinutes: 60,
          seatPrice: 300,
          capacity: 5,
        },
        { now },
        prisma,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("never sells more seats than capacity, even under a race", async () => {
    const when = dhakaAhead(7, 18);
    const cohort = await createCohort(
      tutor.id,
      {
        courseId,
        title: "Race for the last seats",
        date: when.date,
        startTime: when.startTime,
        durationMinutes: 60,
        seatPrice: 250,
        capacity: 5,
      },
      { now },
      prisma,
    );

    // Seven students click at once for five seats.
    const results = await Promise.allSettled(
      students.map((s) => joinCohort(s.id, cohort.id, { now }, prisma)),
    );
    const ok = results.filter((r) => r.status === "fulfilled");
    const full = results.filter(
      (r) => r.status === "rejected" && (r.reason as { code?: string }).code === "COHORT_FULL",
    );
    expect(ok).toHaveLength(5);
    expect(full).toHaveLength(2);

    const seats = await prisma.booking.count({ where: { cohortId: cohort.id } });
    expect(seats).toBe(5);

    // Every seat shares the class time, price and the 25% snapshot.
    const rows = await prisma.booking.findMany({ where: { cohortId: cohort.id } });
    for (const row of rows) {
      expect(row.sessionFee).toBe(250);
      expect(row.commissionPercent).toBe(25);
      expect(row.startAt.getTime()).toBe(cohort.startAt.getTime());
    }
  });

  it("stops one student holding two seats and reopens a lapsed hold", async () => {
    const when = dhakaAhead(9, 18);
    const cohort = await createCohort(
      tutor.id,
      {
        courseId,
        title: "One seat each",
        date: when.date,
        startTime: when.startTime,
        durationMinutes: 60,
        seatPrice: 200,
        capacity: 5,
      },
      { now },
      prisma,
    );

    const first = await joinCohort(students[0].id, cohort.id, { now }, prisma);
    await expect(
      joinCohort(students[0].id, cohort.id, { now }, prisma),
    ).rejects.toMatchObject({ code: "ALREADY_JOINED" });

    // After the 15-minute hold lapses the same student can take a fresh seat.
    const afterHold = new Date(now.getTime() + 16 * 60_000);
    const second = await joinCohort(students[0].id, cohort.id, { now: afterHold }, prisma);
    expect(second.id).not.toBe(first.id);
    const lapsed = await prisma.booking.findUniqueOrThrow({ where: { id: first.id } });
    expect(lapsed.status).toBe("EXPIRED");

    await expect(
      joinCohort(tutor.id, cohort.id, { now }, prisma),
    ).rejects.toMatchObject({ code: "STUDENT_ONLY" });
  });

  it("confirms a seat at 25% and a 1-on-1 at 15%", async () => {
    const open = await listOpenCohorts({ now, tutorId: tutorProfileId }, prisma);
    const cohort = open.find((c) => c.title === "One seat each");
    expect(cohort).toBeDefined();

    const seat = await joinCohort(students[1].id, cohort!.id, { now }, prisma);
    const seatPaymentId = await pay(seat.id, students[1].id, 200);
    const seatResult = await confirmPayment(admin.id, seatPaymentId, { now }, prisma);
    expect(seatResult.commission).toBe(50);
    expect(seatResult.tutorPayout).toBe(150);

    const slots = await getTutorSlots(tutorProfileId, now, prisma);
    const oneOnOne = await createBooking(
      students[2].id,
      { tutorSlug, courseId, startAt: slots[0].startAt.toISOString() },
      { now },
      prisma,
    );
    const onePaymentId = await pay(oneOnOne.id, students[2].id, 200);
    const oneResult = await confirmPayment(admin.id, onePaymentId, { now }, prisma);
    expect(oneResult.commission).toBe(30);
    expect(oneResult.tutorPayout).toBe(170);
  });

  it("cancels an under-filled class and refunds every paid seat in full", async () => {
    const when = dhakaAhead(11, 18);
    const cohort = await createCohort(
      tutor.id,
      {
        courseId,
        title: "Will not fill",
        date: when.date,
        startTime: when.startTime,
        durationMinutes: 60,
        seatPrice: 300,
        capacity: 5,
      },
      { now },
      prisma,
    );

    const paid = await joinCohort(students[3].id, cohort.id, { now }, prisma);
    const paymentId = await pay(paid.id, students[3].id, 300);
    const submitted = await joinCohort(students[4].id, cohort.id, { now }, prisma);
    await pay(submitted.id, students[4].id, 300);
    const hold = await joinCohort(students[5].id, cohort.id, { now }, prisma);
    await confirmPayment(admin.id, paymentId, { now }, prisma);

    const before = await prisma.tutorProfile.findUniqueOrThrow({
      where: { id: tutorProfileId },
      select: { sessionsCancelled: true },
    });

    // A payment still waiting for review blocks the cancel.
    await expect(
      cancelCohort(admin.id, cohort.id, { note: "Not enough students joined." }, { now }, prisma),
    ).rejects.toMatchObject({ code: "PAYMENTS_AWAITING_REVIEW" });

    await expect(
      cancelCohort(students[0].id, cohort.id, { note: "Not enough students joined." }, { now }, prisma),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Admin confirms it, then cancels.
    const submittedPayment = await prisma.payment.findUniqueOrThrow({
      where: { bookingId: submitted.id },
    });
    await confirmPayment(admin.id, submittedPayment.id, { now }, prisma);

    const result = await cancelCohort(
      admin.id,
      cohort.id,
      { note: "Not enough students joined." },
      { now },
      prisma,
    );
    expect(result).toMatchObject({ holdsReleased: 1, bookingsCancelled: 2, failed: [] });

    const after = await prisma.cohort.findUniqueOrThrow({ where: { id: cohort.id } });
    expect(after.status).toBe("CANCELLED");

    const refunds = await prisma.refund.findMany({
      where: { bookingId: { in: [paid.id, submitted.id] } },
    });
    expect(refunds).toHaveLength(2);
    expect(refunds.every((r) => r.amount === 300 && r.status === "PENDING")).toBe(true);

    const holdRow = await prisma.booking.findUniqueOrThrow({ where: { id: hold.id } });
    expect(holdRow.status).toBe("CANCELLED");

    // An under-filled class is not the tutor's cancellation.
    const tutorAfter = await prisma.tutorProfile.findUniqueOrThrow({
      where: { id: tutorProfileId },
      select: { sessionsCancelled: true },
    });
    expect(tutorAfter.sessionsCancelled).toBe(before.sessionsCancelled);

    const audit = await prisma.auditLog.findFirst({
      where: { entityType: "Cohort", entityId: cohort.id, action: "COHORT_CANCELLED" },
    });
    expect(audit).not.toBeNull();

    // Closed for new seats, and a re-run is harmless.
    await expect(
      joinCohort(students[6].id, cohort.id, { now }, prisma),
    ).rejects.toMatchObject({ code: "COHORT_CLOSED" });
    const rerun = await cancelCohort(
      admin.id,
      cohort.id,
      { note: "Not enough students joined." },
      { now },
      prisma,
    );
    expect(rerun.bookingsCancelled).toBe(0);
  });
});
