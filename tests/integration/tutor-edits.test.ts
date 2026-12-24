import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";

vi.mock("@/lib/email/tutor-emails", () => ({
  sendTutorEditApprovedEmail: vi.fn().mockResolvedValue(undefined),
  sendTutorEditRejectedEmail: vi.fn().mockResolvedValue(undefined),
  sendMeetLinkChangedEmail: vi.fn().mockResolvedValue(undefined),
}));

import { sendMeetLinkChangedEmail } from "@/lib/email/tutor-emails";
import { saveTutorProfile } from "@/server/services/tutor-service";
import {
  approveTutorEdit,
  coursesInUseOnRemoval,
  getLatestTutorEdit,
  rejectTutorEdit,
  submitTutorEdit,
} from "@/server/services/tutor-edit-service";
import type { TutorProfileInput } from "@/lib/validation/tutor";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;
const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const ALL_CHECKS = ["identity", "university", "demo", "courses", "contact"];

describeWithDatabase("approved tutor profile changes (D084)", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  let userId = "";
  let tutorId = "";
  let adminId = "";

  const base = (): TutorProfileInput => ({
    bio: "I am a third-year EEE student at SUST. I like breaking hard chapters into small, calm steps and I start from what you know.",
    hourlyRate: 220,
    meetLink: "https://meet.google.com/abc-defg-hij",
    university: "Shahjalal University of Science and Technology",
    department: "EEE",
    year: 3,
    gender: "FEMALE",
    photoKey: `tutor-media/${userId}/photo/me.jpg`,
    demoVideoKey: `tutor-media/${userId}/video/demo.mp4`,
    courses: [{ courseName: "Electrical Circuits I" }],
  });

  const pendingId = async () => (await getLatestTutorEdit(tutorId, prisma))!.id;
  const live = () =>
    prisma.tutorProfile.findUniqueOrThrow({ where: { id: tutorId }, include: { courses: true } });

  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: { email: `edit-admin-${suffix}@example.test`, name: "Edit Admin", role: "ADMIN", passwordHash: "x" },
    });
    adminId = admin.id;
    const tutor = await prisma.user.create({
      data: {
        email: `edit-tutor-${suffix}@student.sust.edu`,
        name: `Edit Tutor ${suffix}`,
        role: "TUTOR",
        passwordHash: "x",
        emailVerifiedAt: new Date(),
      },
    });
    userId = tutor.id;
    const profile = await saveTutorProfile(userId, base(), prisma);
    tutorId = profile.id;
    await prisma.tutorProfile.update({ where: { id: tutorId }, data: { status: "APPROVED" } });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("keeps the live profile unchanged while a change waits", async () => {
    expect(await submitTutorEdit(userId, base(), prisma)).toEqual({ outcome: "unchanged" });
    expect(await submitTutorEdit(userId, { ...base(), hourlyRate: 300 }, prisma)).toEqual({ outcome: "sent" });
    expect((await live()).hourlyRate).toBe(220);
    expect((await live()).status).toBe("APPROVED");
  });

  it("replaces the waiting change, so an old one can't be approved", async () => {
    const first = await pendingId();
    await submitTutorEdit(userId, { ...base(), hourlyRate: 320 }, prisma);
    await expect(approveTutorEdit(adminId, first, ALL_CHECKS, prisma)).rejects.toMatchObject({
      code: "STATUS_CHANGED",
    });
    expect(await prisma.tutorProfileEdit.count({ where: { tutorId, status: "PENDING" } })).toBe(1);
  });

  it("takes the change back when the tutor sends the live values", async () => {
    expect(await submitTutorEdit(userId, base(), prisma)).toEqual({ outcome: "withdrawn" });
    expect(await prisma.tutorProfileEdit.count({ where: { tutorId, status: "PENDING" } })).toBe(0);
  });

  it("refuses files that aren't the tutor's own", async () => {
    await expect(
      submitTutorEdit(userId, { ...base(), photoKey: "tutor-media/someone/photo/x.jpg" }, prisma),
    ).rejects.toMatchObject({ code: "INVALID_PHOTO" });
  });

  it("sends a rejected change back with the reason and leaves the profile", async () => {
    await submitTutorEdit(userId, { ...base(), bio: `${base().bio} Updated.` }, prisma);
    await rejectTutorEdit(adminId, await pendingId(), "Please remove the last sentence.", prisma);
    const latest = await getLatestTutorEdit(tutorId, prisma);
    expect(latest).toMatchObject({ status: "REJECTED", reason: "Please remove the last sentence." });
    expect((await live()).bio).toBe(base().bio);
  });

  it("drops a turned-down draft when the tutor goes back to the live values", async () => {
    await submitTutorEdit(userId, base(), prisma);
    expect((await getLatestTutorEdit(tutorId, prisma))!.status).toBe("REPLACED");
  });

  it("won't approve a bio with a phone number (D097)", async () => {
    await submitTutorEdit(userId, { ...base(), bio: `${base().bio} Call 01712-345678.` }, prisma);
    await expect(approveTutorEdit(adminId, await pendingId(), ALL_CHECKS, prisma)).rejects.toMatchObject({
      code: "BIO_HAS_PHONE",
    });
    expect((await live()).bio).toBe(base().bio);
  });

  it("needs the matching checks, then applies everything and audits it", async () => {
    const next = {
      ...base(),
      hourlyRate: 250,
      meetLink: "https://meet.google.com/new-link-abc",
      courses: [{ courseName: "Signals and Systems", universityCode: "EEE 201" }],
    };
    const student = await prisma.user.create({
      data: { email: `edit-student-${suffix}@example.test`, name: "Edit Student", role: "STUDENT", passwordHash: "x" },
    });
    const startAt = new Date(Date.now() + 86_400_000);
    const booking = await prisma.booking.create({
      data: {
        code: `ED-${suffix}`,
        studentId: student.id,
        tutorId,
        courseName: "Electrical Circuits I",
        startAt,
        endAt: new Date(startAt.getTime() + 3_600_000),
        hourlyRate: 220,
        sessionFee: 220,
        status: "CONFIRMED",
        meetLink: base().meetLink,
      },
    });
    await submitTutorEdit(userId, next, prisma);
    const id = await pendingId();
    await expect(approveTutorEdit(adminId, id, [], prisma)).rejects.toMatchObject({
      code: "REVIEW_CHECKS_MISSING",
    });
    await approveTutorEdit(adminId, id, ["courses"], prisma);

    const profile = await live();
    expect(profile.hourlyRate).toBe(250);
    expect(profile.meetLink).toBe(next.meetLink);
    const moved = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(moved.meetLink).toBe(next.meetLink);
    expect(sendMeetLinkChangedEmail).toHaveBeenCalledTimes(1);
    expect(profile.courses.map((c) => c.courseName)).toEqual(["Signals and Systems"]);
    expect(await prisma.auditLog.count({ where: { entityId: tutorId, action: "TUTOR_EDIT_APPROVED" } })).toBe(1);
    await expect(approveTutorEdit(adminId, id, ALL_CHECKS, prisma)).rejects.toMatchObject({
      code: "STATUS_CHANGED",
    });
  });

  it("takes a dropped course off the profile even when a booking and a class used it", async () => {
    const kept = { courseName: "Signals and Systems", universityCode: "EEE 201" };
    const used = { courseName: "Control Systems" };
    const change = async (courses: TutorProfileInput["courses"]) => {
      const now = await live();
      await submitTutorEdit(userId, { ...base(), meetLink: now.meetLink!, hourlyRate: now.hourlyRate, courses }, prisma);
    };
    await change([kept, used]);
    await approveTutorEdit(adminId, await pendingId(), ALL_CHECKS, prisma);
    const courseId = (await live()).courses.find((c) => c.courseName === used.courseName)!.id;
    const link = { courseId, courseName: used.courseName };
    const booking = await prisma.booking.findFirstOrThrow({ where: { tutorId } });
    await prisma.booking.update({ where: { id: booking.id }, data: { ...link, status: "CANCELLED" } });
    const startAt = new Date(Date.now() + 172_800_000);
    const cohort = await prisma.cohort.create({
      data: {
        ...link,
        code: `ED-C-${suffix}`,
        tutorId,
        title: "Revision class",
        startAt,
        endAt: new Date(startAt.getTime() + 3_600_000),
        durationMinutes: 60,
        seatPrice: 200,
        capacity: 10,
        minSeats: 3,
        commissionPercent: 25,
      },
    });

    await change([kept]);
    const proposed = (await getLatestTutorEdit(tutorId, prisma))!.proposed!;
    expect(await coursesInUseOnRemoval(tutorId, proposed, prisma)).toEqual([used.courseName]);
    await approveTutorEdit(adminId, await pendingId(), ALL_CHECKS, prisma);

    expect((await live()).courses.map((c) => c.courseName)).toEqual([kept.courseName]);
    // The booking and the class keep the course's name and still stand.
    for (const row of [
      await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
      await prisma.cohort.findUniqueOrThrow({ where: { id: cohort.id } }),
    ]) {
      expect(row).toMatchObject({ courseId: null, courseName: used.courseName });
    }
  });

  it("won't apply a change to a paused tutor", async () => {
    await submitTutorEdit(userId, { ...base(), hourlyRate: 260 }, prisma);
    await prisma.tutorProfile.update({ where: { id: tutorId }, data: { status: "SUSPENDED" } });
    await expect(approveTutorEdit(adminId, await pendingId(), ALL_CHECKS, prisma)).rejects.toMatchObject({
      code: "STATUS_CHANGED",
    });
    await expect(submitTutorEdit(userId, base(), prisma)).rejects.toMatchObject({ code: "STATUS_CHANGED" });
  });
});
