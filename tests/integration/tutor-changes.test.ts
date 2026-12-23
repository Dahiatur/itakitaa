import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";

vi.mock("@/lib/email/tutor-emails", () => ({
  sendTutorChangesAskedEmail: vi.fn().mockResolvedValue(undefined),
  sendTutorEditApprovedEmail: vi.fn().mockResolvedValue(undefined),
  sendTutorEditRejectedEmail: vi.fn().mockResolvedValue(undefined),
  sendMeetLinkChangedEmail: vi.fn().mockResolvedValue(undefined),
}));

import { sendTutorChangesAskedEmail } from "@/lib/email/tutor-emails";
import { readNotifications } from "@/server/services/notification-service";
import { saveTutorProfile, submitTutorProfile } from "@/server/services/tutor-service";
import {
  cancelTutorChangeRequest,
  getOpenChangeRequest,
  requestTutorChanges,
} from "@/server/services/tutor-change-service";
import {
  approveTutorEdit,
  getLatestTutorEdit,
  rejectTutorEdit,
  submitTutorEdit,
} from "@/server/services/tutor-edit-service";
import type { TutorProfileInput } from "@/lib/validation/tutor";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;
const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const ALL_CHECKS = ["identity", "university", "demo", "courses", "contact"];
const ask = { items: [{ section: "about" as const, note: "Please write in clear sentences." }] };

describeWithDatabase("asking a tutor for changes (D091)", () => {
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
  const status = async () => (await prisma.tutorProfile.findUniqueOrThrow({ where: { id: tutorId } })).status;
  const pendingId = async () => (await getLatestTutorEdit(tutorId, prisma))!.id;
  const better = () => ({ ...base(), bio: `${base().bio} I also set short practice problems.` });

  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: { email: `ask-admin-${suffix}@example.test`, name: "Ask Admin", role: "ADMIN", passwordHash: "x" },
    });
    adminId = admin.id;
    const tutor = await prisma.user.create({
      data: {
        email: `ask-tutor-${suffix}@student.sust.edu`,
        name: `Ask Tutor ${suffix}`,
        role: "TUTOR",
        passwordHash: "x",
        emailVerifiedAt: new Date(),
      },
    });
    userId = tutor.id;
    tutorId = (await saveTutorProfile(userId, base(), prisma)).id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("sends a tutor in first review back, and closes the ask when they resubmit", async () => {
    await expect(requestTutorChanges(adminId, tutorId, ask, prisma)).rejects.toMatchObject({ code: "STATUS_CHANGED" });
    await submitTutorProfile(userId, prisma);
    expect((await requestTutorChanges(adminId, tutorId, ask, prisma)).live).toBe(false);
    expect(await status()).toBe("REJECTED");
    expect((await getOpenChangeRequest(tutorId, prisma))?.items).toEqual(ask.items);
    await submitTutorProfile(userId, prisma);
    expect(await getOpenChangeRequest(tutorId, prisma)).toBeNull();
  });

  it("keeps a live tutor live, emails them, and keeps only the newest ask open", async () => {
    await prisma.tutorProfile.update({ where: { id: tutorId }, data: { status: "APPROVED" } });
    await requestTutorChanges(adminId, tutorId, ask, prisma);
    await requestTutorChanges(adminId, tutorId, { ...ask, message: "Thanks" }, prisma);
    expect(await status()).toBe("APPROVED");
    expect(await prisma.tutorChangeRequest.count({ where: { tutorId, resolvedAt: null } })).toBe(1);
    expect(sendTutorChangesAskedEmail).toHaveBeenLastCalledWith(expect.objectContaining({ live: true }));
    const bell = await readNotifications({ id: userId, role: "TUTOR", adminRole: null }, prisma);
    expect(bell.items.map((item) => item.title)).toContain("Your tutor profile needs changes");
  });

  it("stays open through a sent, turned-down or withdrawn change, and closes on approval", async () => {
    await submitTutorEdit(userId, better(), prisma);
    expect(await getOpenChangeRequest(tutorId, prisma)).not.toBeNull();
    await expect(requestTutorChanges(adminId, tutorId, ask, prisma)).rejects.toMatchObject({ code: "STATUS_CHANGED" });
    await rejectTutorEdit(adminId, await pendingId(), "Still not quite clear enough.", prisma);
    await submitTutorEdit(userId, base(), prisma);
    expect(await getOpenChangeRequest(tutorId, prisma)).not.toBeNull();
    await submitTutorEdit(userId, better(), prisma);
    await approveTutorEdit(adminId, await pendingId(), ALL_CHECKS, prisma);
    expect(await getOpenChangeRequest(tutorId, prisma)).toBeNull();
  });

  it("lets an admin take an ask back once", async () => {
    await requestTutorChanges(adminId, tutorId, ask, prisma);
    await cancelTutorChangeRequest(adminId, tutorId, prisma);
    expect(await getOpenChangeRequest(tutorId, prisma)).toBeNull();
    await expect(cancelTutorChangeRequest(adminId, tutorId, prisma)).rejects.toMatchObject({ code: "STATUS_CHANGED" });
  });
});
