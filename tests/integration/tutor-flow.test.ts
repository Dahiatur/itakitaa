import { TUTOR_REVIEW_CHECK_KEYS } from "@/lib/people";
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";

vi.mock("@/lib/email/tutor-emails", () => ({
  sendTutorApprovedEmail: vi.fn().mockResolvedValue(undefined),
  sendTutorRejectedEmail: vi.fn().mockResolvedValue(undefined),
}));

import {
  approveTutor,
  rejectTutor,
  saveTutorProfile,
  submitTutorProfile,
} from "@/server/services/tutor-service";
import {
  sendTutorApprovedEmail,
  sendTutorRejectedEmail,
} from "@/lib/email/tutor-emails";
import type { TutorProfileInput } from "@/lib/validation/tutor";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

function completeProfile(userId: string): TutorProfileInput {
  return {
    bio: "I am a third-year EEE student at SUST. I like breaking hard chapters into small, calm steps and I always start from what you already know.",
    hourlyRate: 220,
    meetLink: "https://meet.google.com/abc-defg-hij",
    university: "Shahjalal University of Science and Technology",
    department: "EEE",
    year: 3,
    gender: "FEMALE",
    photoKey: `tutor-media/${userId}/photo/me.jpg`,
    demoVideoKey: `tutor-media/${userId}/video/demo.mp4`,
    courses: [
      { courseName: "Electrical Circuits I", universityCode: "EEE 101" },
      { courseName: "Signals and Systems" },
    ],
  };
}

describeWithDatabase("tutor profile lifecycle", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });

  let tutorId = "";
  let unverifiedTutorId = "";
  let adminId = "";

  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: {
        email: `m2-admin-${suffix}@example.test`,
        passwordHash: "not-used-in-this-test",
        name: "M2 Test Admin",
        role: "ADMIN",
        emailVerifiedAt: new Date(),
      },
    });
    adminId = admin.id;

    const tutor = await prisma.user.create({
      data: {
        email: `m2-tutor-${suffix}@student.sust.edu`,
        passwordHash: "not-used-in-this-test",
        name: `M2 Tutor ${suffix}`,
        role: "TUTOR",
        gender: "FEMALE",
        university: "Shahjalal University of Science and Technology",
        department: "EEE",
        year: 3,
        emailVerifiedAt: new Date(),
      },
    });
    tutorId = tutor.id;

    const unverified = await prisma.user.create({
      data: {
        email: `m2-unverified-${suffix}@student.sust.edu`,
        passwordHash: "not-used-in-this-test",
        name: `M2 Unverified ${suffix}`,
        role: "TUTOR",
        gender: "MALE",
        university: "Shahjalal University of Science and Technology",
        department: "EEE",
        year: 2,
      },
    });
    unverifiedTutorId = unverified.id;
  }, 30_000);

  afterAll(async () => {
    const userIds = [tutorId, unverifiedTutorId, adminId].filter(Boolean);
    if (userIds.length > 0) {
      const profiles = await prisma.tutorProfile.findMany({
        where: { userId: { in: userIds } },
        select: { id: true },
      });
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { actorId: adminId },
            { entityId: { in: profiles.map((profile) => profile.id) } },
          ],
        },
      });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  }, 30_000);

  it(
    "draft → submit → reject → resubmit → approve, with audit rows",
    async () => {
      const draft = await saveTutorProfile(
        tutorId,
        completeProfile(tutorId),
        prisma,
      );
      expect(draft.status).toBe("DRAFT");
      expect(draft.slug).toBeTruthy();
      expect(draft.courses).toHaveLength(2);

      const submitted = await submitTutorProfile(tutorId, prisma);
      expect(submitted.status).toBe("PENDING_REVIEW");

      await expect(
        saveTutorProfile(tutorId, completeProfile(tutorId), prisma),
      ).rejects.toMatchObject({ code: "PROFILE_LOCKED" });

      const rejected = await rejectTutor(
        adminId,
        draft.id,
        "The photo is a little blurry. Please upload a clearer one and resubmit.",
        prisma,
      );
      expect(rejected.status).toBe("REJECTED");
      expect(sendTutorRejectedEmail).toHaveBeenCalledTimes(1);

      const rejectedProfile = await prisma.tutorProfile.findUniqueOrThrow({
        where: { id: draft.id },
      });
      expect(rejectedProfile.status).toBe("REJECTED");
      expect(rejectedProfile.rejectionReason).toContain("blurry");

      // Rejected tutors can edit, but approval still needs every piece.
      await saveTutorProfile(
        tutorId,
        {
          ...completeProfile(tutorId),
          photoKey: null,
          demoVideoKey: null,
        },
        prisma,
      );
      await expect(submitTutorProfile(tutorId, prisma)).rejects.toMatchObject({
        code: "PROFILE_NOT_READY",
      });

      await saveTutorProfile(tutorId, completeProfile(tutorId), prisma);
      const resubmitted = await submitTutorProfile(tutorId, prisma);
      expect(resubmitted.status).toBe("PENDING_REVIEW");
      expect(resubmitted.rejectionReason).toBeNull();

      await expect(approveTutor(adminId, draft.id, prisma)).rejects.toMatchObject({
        code: "REVIEW_CHECKS_MISSING",
      });
      await expect(
        approveTutor(adminId, draft.id, prisma, {
          checks: TUTOR_REVIEW_CHECK_KEYS,
          version: draft.updatedAt.toISOString(),
        }),
      ).rejects.toMatchObject({ code: "STATUS_CHANGED" });
      const approved = await approveTutor(adminId, draft.id, prisma, {
        checks: TUTOR_REVIEW_CHECK_KEYS,
        version: resubmitted.updatedAt.toISOString(),
      });
      expect(approved.status).toBe("APPROVED");
      expect(sendTutorApprovedEmail).toHaveBeenCalledTimes(1);

      const approvedProfile = await prisma.tutorProfile.findUniqueOrThrow({
        where: { id: draft.id },
      });
      expect(approvedProfile.status).toBe("APPROVED");
      expect(approvedProfile.approvedById).toBe(adminId);
      expect(approvedProfile.approvedAt).toBeInstanceOf(Date);

      const logs = await prisma.auditLog.findMany({
        where: { entityType: "TutorProfile", entityId: draft.id },
        orderBy: { createdAt: "asc" },
      });
      expect(logs.map((log) => log.action)).toEqual([
        "TUTOR_REJECTED",
        "TUTOR_APPROVED",
      ]);
      expect(logs[0].actorId).toBe(adminId);
    },
    90_000,
  );

  it(
    "blocks submission until the university email is verified",
    async () => {
      await saveTutorProfile(
        unverifiedTutorId,
        completeProfile(unverifiedTutorId),
        prisma,
      );

      await expect(
        submitTutorProfile(unverifiedTutorId, prisma),
      ).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
    },
    60_000,
  );
});
