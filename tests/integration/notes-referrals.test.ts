import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient, type BookingStatus } from "@prisma/client";
import type { BookingSlot } from "@/lib/slots";
import { createParentLinkToken } from "@/lib/signed-link";
import { createBooking, getTutorSlots } from "@/server/services/booking-service";
import {
  attachReferral,
  ensureReferralCode,
  getReferralSummary,
  precheckSignupCode,
  qualifyReferrals,
  reviewReferral,
} from "@/server/services/referral-service";
import {
  applyParentLink,
  saveSessionNote,
  setParentContact,
} from "@/server/services/session-note-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

type SeededUser = { id: string; email: string; name: string };

describeWithDatabase("session notes (D069) and referral codes (D070)", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });

  const userIds: string[] = [];
  let tutor: SeededUser;
  let otherTutor: SeededUser;
  let admin: SeededUser;
  let inviter: SeededUser;
  let friend: SeededUser;
  let sneaky: SeededUser;
  let tutorProfileId = "";
  let otherTutorProfileId = "";
  let tutorSlug = "";
  let tutorCourseId = "";
  let slots: BookingSlot[] = [];
  let seq = 0;

  async function seedUser(key: string, role: "STUDENT" | "TUTOR" | "ADMIN", extra: { phone?: string; email?: string } = {}) {
    const email = extra.email ?? `d070-${key}-${suffix}@example.test`;
    const name = `${key[0].toUpperCase()}${key.slice(1)} Test${suffix.slice(0, 4)}`;
    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash: "not-used",
        role,
        phone: extra.phone ?? null,
        emailVerifiedAt: new Date(),
        avatarKey: role === "TUTOR" ? "tutor-media/d070/photo/me.png" : null,
      },
    });
    userIds.push(user.id);
    return { id: user.id, email, name };
  }

  async function seedTutor(user: SeededUser, slug: string) {
    const profile = await prisma.tutorProfile.create({
      data: {
        userId: user.id,
        slug,
        bio: "A calm tutor who breaks hard chapters into small steps and practises exam-style questions.",
        hourlyRate: 200,
        demoVideoKey: `tutor-media/${user.id}/video/demo.mp4`,
        meetLink: `https://meet.google.com/d070-${suffix}`,
        status: "APPROVED",
        approvedAt: new Date(),
        courses: { create: [{ courseName: `D070 Calculus ${suffix}`, universityCode: "MAT 101" }] },
      },
      include: { courses: true },
    });
    for (let day = 0; day <= 6; day += 1) {
      await prisma.availabilityWindow.create({
        data: { tutorId: profile.id, dayOfWeek: day, startMinute: 9 * 60, endMinute: 21 * 60 },
      });
    }
    return profile;
  }

  async function seedPastBooking(options: {
    studentId: string;
    status: BookingStatus;
    endedMinutesAgo: number;
    cohortId?: string;
    senderPhone?: string;
    tutorId?: string;
  }) {
    seq += 1;
    const endAt = new Date(Date.now() - options.endedMinutesAgo * 60_000);
    return prisma.booking.create({
      data: {
        code: `ITK-D070-${seq}-${suffix}`,
        studentId: options.studentId,
        tutorId: options.tutorId ?? tutorProfileId,
        courseName: "D070 Calculus",
        startAt: new Date(endAt.getTime() - 60 * 60_000),
        endAt,
        hourlyRate: 200,
        sessionFee: 200,
        status: options.status,
        cohortId: options.cohortId ?? null,
        completedAt: options.status === "COMPLETED" ? endAt : null,
        payment: {
          create: {
            status: options.status === "COMPLETED" ? "RELEASED" : "HELD",
            amount: 200,
            amountDue: 200,
            commission: 30,
            tutorPayout: 170,
            senderPhone: options.senderPhone ?? null,
          },
        },
      },
    });
  }

  beforeAll(async () => {
    tutor = await seedUser("tutor", "TUTOR");
    otherTutor = await seedUser("othertutor", "TUTOR");
    admin = await seedUser("admin", "ADMIN");
    inviter = await seedUser("rafiq", "STUDENT", { phone: "01711000001", email: `rafiq.d070+${suffix}@gmail.com` });
    friend = await seedUser("nadia", "STUDENT", { phone: "01711000002" });
    sneaky = await seedUser("sneaky", "STUDENT", { phone: "01711000003" });
    const profile = await seedTutor(tutor, `d070-tutor-${suffix}`);
    tutorProfileId = profile.id;
    tutorSlug = profile.slug;
    tutorCourseId = profile.courses[0].id;
    otherTutorProfileId = (await seedTutor(otherTutor, `d070-other-${suffix}`)).id;
    slots = await getTutorSlots(tutorProfileId, new Date(), prisma);
  });

  afterAll(async () => {
    const bookings = await prisma.booking.findMany({
      where: { studentId: { in: userIds } },
      select: { id: true },
    });
    const ids = bookings.map((b) => b.id);
    await prisma.sessionNote.deleteMany({ where: { bookingId: { in: ids } } });
    await prisma.emailLog.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.referral.deleteMany({ where: { refereeId: { in: userIds } } });
    await prisma.payment.deleteMany({ where: { bookingId: { in: ids } } });
    await prisma.booking.deleteMany({ where: { id: { in: ids } } });
    await prisma.cohort.deleteMany({ where: { tutorId: { in: [tutorProfileId, otherTutorProfileId] } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  describe("referrals", () => {
    let code = "";

    it("gives each student one stable code and refuses self-invites", async () => {
      code = await ensureReferralCode(inviter.id, prisma);
      expect(code).toMatch(/^RAFIQ-[A-Z0-9]{4}$/);
      expect(await ensureReferralCode(inviter.id, prisma)).toBe(code);

      // The same Gmail inbox with dots and a +tag is still the inviter.
      const sameInbox = inviter.email.replace("rafiq.d070", "r.a.f.i.q.d070").replace(/\+.*@/, "+again@");
      await expect(
        precheckSignupCode({ code: code.toLowerCase(), email: sameInbox, phone: null, role: "STUDENT" }, {}, prisma),
      ).rejects.toMatchObject({ code: "REFERRAL_SELF" });
      await expect(
        precheckSignupCode({ code: "NOBODY-ZZZZ", email: "x@example.test", phone: null, role: "STUDENT" }, {}, prisma),
      ).rejects.toMatchObject({ code: "REFERRAL_CODE_UNKNOWN" });
      await expect(
        precheckSignupCode({ code, email: "x@example.test", phone: "01711000001", role: "STUDENT" }, {}, prisma),
      ).rejects.toMatchObject({ code: "REFERRAL_SELF" });
    });

    it("links the friend once, with the amounts snapshotted", async () => {
      const result = await attachReferral(friend.id, code, {}, prisma);
      expect(result.friendDiscount).toBe(50);
      await expect(attachReferral(friend.id, code, {}, prisma)).rejects.toMatchObject({
        code: "REFERRAL_ALREADY_USED",
      });
    });

    it("takes the welcome discount off the first booking, once, and pays the tutor in full", async () => {
      const first = await createBooking(
        friend.id,
        { tutorSlug, courseId: tutorCourseId, startAt: slots[0].startAt.toISOString() },
        {},
        prisma,
      );
      const row = await prisma.booking.findUniqueOrThrow({
        where: { id: first.id },
        include: { payment: true },
      });
      expect(row.discountAmount).toBe(50);
      expect(row.discountSource).toBe("REFERRAL_WELCOME");
      expect(row.payment?.amount).toBe(200);
      expect(row.payment?.amountDue).toBe(150);
      expect(row.payment?.tutorPayout).toBe(200);

      // While the first booking is live, a second one pays full price.
      const second = await createBooking(
        friend.id,
        { tutorSlug, courseId: tutorCourseId, startAt: slots[1].startAt.toISOString() },
        {},
        prisma,
      );
      const secondRow = await prisma.booking.findUniqueOrThrow({ where: { id: second.id }, include: { payment: true } });
      expect(secondRow.discountAmount).toBe(0);
      expect(secondRow.payment?.amountDue).toBe(200);

      // The first hold lapses: the discount comes back for the next booking.
      await prisma.booking.update({
        where: { id: first.id },
        data: { status: "EXPIRED", cancellationReason: "HOLD_EXPIRED", cancelledAt: new Date() },
      });
      await prisma.booking.update({
        where: { id: second.id },
        data: { status: "EXPIRED", cancellationReason: "HOLD_EXPIRED", cancelledAt: new Date() },
      });
      const third = await createBooking(
        friend.id,
        { tutorSlug, courseId: tutorCourseId, startAt: slots[2].startAt.toISOString() },
        {},
        prisma,
      );
      const thirdRow = await prisma.booking.findUniqueOrThrow({ where: { id: third.id } });
      expect(thirdRow.discountAmount).toBe(50);
      await prisma.booking.update({
        where: { id: third.id },
        data: { status: "EXPIRED", cancellationReason: "HOLD_EXPIRED", cancelledAt: new Date() },
      });
    });

    it("rewards the inviter only after the friend finishes a paid session", async () => {
      expect((await qualifyReferrals({}, prisma)).qualified).toBe(0);

      await seedPastBooking({ studentId: friend.id, status: "COMPLETED", endedMinutesAgo: 120, senderPhone: "01711000002" });
      const result = await qualifyReferrals({}, prisma);
      expect(result.qualified).toBe(1);

      const referral = await prisma.referral.findUniqueOrThrow({ where: { refereeId: friend.id } });
      expect(referral.status).toBe("QUALIFIED");
      expect(referral.rewardExpiresAt).not.toBeNull();
      const email = await prisma.emailLog.findUnique({ where: { dedupeKey: `referral:${referral.id}:reward` } });
      expect(email?.type).toBe("REFERRAL_REWARD");

      const summary = await getReferralSummary(inviter.id, {}, prisma);
      expect(summary.rewardsReady).toBe(1);

      const booking = await createBooking(
        inviter.id,
        { tutorSlug, courseId: tutorCourseId, startAt: slots[3].startAt.toISOString() },
        {},
        prisma,
      );
      const row = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id }, include: { payment: true } });
      expect(row.discountSource).toBe("REFERRAL_REWARD");
      expect(row.payment?.amountDue).toBe(150);
    });

    it("holds a reward when the friend paid from the inviter's bKash number, until an admin releases it", async () => {
      await attachReferral(sneaky.id, code, {}, prisma);
      await seedPastBooking({ studentId: sneaky.id, status: "COMPLETED", endedMinutesAgo: 90, senderPhone: "01711000001" });
      const result = await qualifyReferrals({}, prisma);
      expect(result.held).toBe(1);

      const referral = await prisma.referral.findUniqueOrThrow({ where: { refereeId: sneaky.id } });
      expect(referral.status).toBe("ON_HOLD");
      expect(referral.holdReason).toMatch(/bKash number/);

      await reviewReferral(admin.id, referral.id, { action: "APPROVE", reason: "Siblings sharing one phone, checked." }, {}, prisma);
      const after = await prisma.referral.findUniqueOrThrow({ where: { id: referral.id } });
      expect(after.status).toBe("QUALIFIED");
      const audit = await prisma.auditLog.findFirst({ where: { entityId: referral.id, action: "REFERRAL_APPROVED" } });
      expect(audit?.actorId).toBe(admin.id);
    });
  });

  describe("session notes", () => {
    const note = {
      topics: "Integration by parts and six past-paper questions.",
      progress: "Setup is quick now; still mixing up signs.",
      homework: "Exercise 7.2, questions 4 to 10.",
      nextSteps: null,
      wholeClass: false,
    };

    it("waits until the session has ended and only lets the booking's tutor write", async () => {
      const upcoming = await seedPastBooking({ studentId: friend.id, status: "CONFIRMED", endedMinutesAgo: -120 });
      await expect(saveSessionNote(tutor.id, upcoming.id, note, {}, prisma)).rejects.toMatchObject({
        code: "NOTE_WINDOW",
      });
      const ended = await seedPastBooking({ studentId: friend.id, status: "COMPLETION_PENDING", endedMinutesAgo: 30 });
      await expect(saveSessionNote(otherTutor.id, ended.id, note, {}, prisma)).rejects.toMatchObject({
        code: "BOOKING_NOT_FOUND",
      });
      const old = await seedPastBooking({ studentId: friend.id, status: "COMPLETED", endedMinutesAgo: 8 * 24 * 60 });
      await expect(saveSessionNote(tutor.id, old.id, note, {}, prisma)).rejects.toMatchObject({ code: "NOTE_WINDOW" });
    });

    it("emails the student once, and a parent only after they confirm", async () => {
      const first = await seedPastBooking({ studentId: friend.id, status: "COMPLETION_PENDING", endedMinutesAgo: 20 });
      const saved = await saveSessionNote(tutor.id, first.id, note, {}, prisma);
      expect(saved.created).toBe(true);
      const studentEmail = await prisma.emailLog.findUnique({
        where: { dedupeKey: `booking:${first.id}:session_notes_student` },
      });
      expect(studentEmail?.to).toBe(friend.email);
      expect(studentEmail?.html).toContain("Integration by parts");
      expect(
        await prisma.emailLog.findUnique({ where: { dedupeKey: `booking:${first.id}:session_notes_parent` } }),
      ).toBeNull();

      // An edit updates the note but sends nothing new.
      const edited = await saveSessionNote(tutor.id, first.id, { ...note, homework: "Exercise 7.3." }, {}, prisma);
      expect(edited.created).toBe(false);
      expect(await prisma.emailLog.count({ where: { bookingId: first.id, type: "SESSION_NOTES" } })).toBe(1);

      // Parent: invited, not yet confirmed, then confirmed from their inbox.
      const parentEmail = `parent-${suffix}@example.test`;
      await setParentContact(friend.id, { name: "Nasrin Akter", email: parentEmail }, {}, prisma);
      const invite = await prisma.emailLog.findFirst({ where: { userId: friend.id, type: "PARENT_CONFIRM" } });
      expect(invite?.to).toBe(parentEmail);

      const wrong = createParentLinkToken({ action: "confirm", userId: friend.id, email: "someone@example.test", expiresAt: null });
      await expect(applyParentLink(wrong, {}, prisma)).rejects.toMatchObject({ code: "LINK_INVALID" });
      const token = createParentLinkToken({
        action: "confirm",
        userId: friend.id,
        email: parentEmail,
        expiresAt: new Date(Date.now() + 86_400_000),
      });
      expect(await applyParentLink(token, {}, prisma)).toBe("confirmed");

      const second = await seedPastBooking({ studentId: friend.id, status: "COMPLETED", endedMinutesAgo: 10 });
      await saveSessionNote(tutor.id, second.id, note, {}, prisma);
      const toParent = await prisma.emailLog.findUnique({
        where: { dedupeKey: `booking:${second.id}:session_notes_parent` },
      });
      expect(toParent?.to).toBe(parentEmail);
      expect(toParent?.html).toContain("Stop these emails");
    });

    it("copies a group class note to every paid seat", async () => {
      const startAt = new Date(Date.now() - 2 * 3_600_000);
      const cohort = await prisma.cohort.create({
        data: {
          code: `D070-C-${suffix}`,
          tutorId: tutorProfileId,
          courseName: "D070 Calculus",
          title: "Exam crunch",
          startAt,
          endAt: new Date(startAt.getTime() + 3_600_000),
          durationMinutes: 60,
          seatPrice: 150,
          capacity: 10,
          minSeats: 3,
          commissionPercent: 25,
        },
      });
      const a = await seedPastBooking({ studentId: inviter.id, status: "COMPLETION_PENDING", endedMinutesAgo: 60, cohortId: cohort.id });
      const b = await seedPastBooking({ studentId: sneaky.id, status: "COMPLETION_PENDING", endedMinutesAgo: 60, cohortId: cohort.id });
      const dropped = await seedPastBooking({ studentId: friend.id, status: "CANCELLED", endedMinutesAgo: 60, cohortId: cohort.id });

      const saved = await saveSessionNote(tutor.id, a.id, { ...note, wholeClass: true }, {}, prisma);
      expect(saved.savedFor).toBe(2);
      expect(await prisma.sessionNote.count({ where: { bookingId: { in: [a.id, b.id] } } })).toBe(2);
      expect(await prisma.sessionNote.findUnique({ where: { bookingId: dropped.id } })).toBeNull();
    });
  });
});
