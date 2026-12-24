import { Prisma, type PrismaClient } from "@prisma/client";
import { ACTIVE_BOOKING_STATUSES } from "@/config/booking";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import { TUTOR_REVIEW_CHECKS } from "@/lib/people";
import { checksForChanges, diffTutorProfile } from "@/lib/tutor-edit";
import { containsPhoneNumber } from "@/lib/flags";
import { BIO_PHONE_MESSAGE, getTutorApprovalBlockers } from "@/lib/tutor-rules";
import { tutorProfileSchema, type TutorProfileInput } from "@/lib/validation/tutor";
import {
  sendMeetLinkChangedEmail,
  sendTutorEditApprovedEmail,
  sendTutorEditRejectedEmail,
} from "@/lib/email/tutor-emails";
import { lockTutorProfile, resolveChangeRequest } from "@/server/services/tutor-change-service";
import {
  applyTutorProfile,
  assertOwnedMediaKeys,
  getTutorProfileById,
  getTutorProfileByUserId,
  readinessFromProfile,
  type TutorProfileWithRelations,
} from "@/server/services/tutor-service";

/**
 * Profile changes by approved tutors (D084). The live profile is untouched
 * until an admin approves; each new version replaces the waiting one, so the
 * row an admin approves is exactly what they read.
 */

const TX = { maxWait: 5_000, timeout: 20_000 };

/** The live profile in the same shape as a submitted change. */
export function liveProfileInput(profile: TutorProfileWithRelations): TutorProfileInput {
  return {
    bio: profile.bio,
    hourlyRate: profile.hourlyRate,
    meetLink: profile.meetLink ?? "",
    university: profile.user.university ?? "",
    department: profile.user.department ?? "",
    year: profile.user.year ?? 0,
    gender: profile.user.gender as TutorProfileInput["gender"],
    photoKey: profile.user.avatarKey,
    demoVideoKey: profile.demoVideoKey,
    courses: profile.courses.map((c) =>
      c.universityCode
        ? { courseName: c.courseName, universityCode: c.universityCode }
        : { courseName: c.courseName },
    ),
  };
}

/** The newest change for a tutor, with its proposed values read back safely. */
export async function getLatestTutorEdit(tutorId: string, client: PrismaClient = prisma) {
  const row = await client.tutorProfileEdit.findFirst({
    where: { tutorId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  if (!row) return null;
  const parsed = tutorProfileSchema.safeParse(row.data);
  return { ...row, proposed: parsed.success ? parsed.data : null };
}

/**
 * Courses the change drops that a booking or group class was made for. Those
 * still go ahead under the same name, so the admin is told before approving.
 */
export async function coursesInUseOnRemoval(
  tutorId: string,
  proposed: TutorProfileInput,
  client: PrismaClient = prisma,
): Promise<string[]> {
  const wanted = new Set(proposed.courses.map((c) => c.courseName.toLowerCase()));
  const used = await client.tutorCourse.findMany({
    where: {
      tutorId,
      OR: [
        { bookings: { some: { status: { in: [...ACTIVE_BOOKING_STATUSES] } } } },
        { cohorts: { some: { status: "OPEN", endAt: { gt: new Date() } } } },
      ],
    },
    select: { courseName: true },
  });
  return used.map((c) => c.courseName).filter((name) => !wanted.has(name.toLowerCase()));
}

function assertReady(profile: TutorProfileWithRelations, next: TutorProfileInput): void {
  const blockers = getTutorApprovalBlockers({
    ...readinessFromProfile(profile),
    bio: next.bio,
    hourlyRate: next.hourlyRate,
    courses: next.courses.map((c) => c.courseName),
    demoVideoKey: next.demoVideoKey,
    photoKey: next.photoKey,
    meetLink: next.meetLink,
  });
  if (blockers.length > 0) {
    throw new ApiError(
      "PROFILE_NOT_READY",
      `A few things still need attention. ${blockers.join(" ")}`,
      400,
      { form: blockers.join(" ") },
    );
  }
}

/**
 * An approved tutor sends changes for review. Sending the live values again
 * takes a waiting change back.
 */
export async function submitTutorEdit(
  userId: string,
  input: TutorProfileInput,
  client: PrismaClient = prisma,
): Promise<{ outcome: "sent" | "withdrawn" | "unchanged" }> {
  const profile = await getTutorProfileByUserId(userId, client);
  if (!profile || profile.status !== "APPROVED" || profile.user.role !== "TUTOR") {
    throw new ApiError(
      "STATUS_CHANGED",
      "Your profile's status changed. Please refresh and check the page.",
      409,
    );
  }

  const live = liveProfileInput(profile);
  const changes = diffTutorProfile(live, input);
  const latest = await getLatestTutorEdit(profile.id, client);
  const pending = latest?.status === "PENDING" ? latest : null;

  if (changes.length === 0) {
    // Going back to the live values also drops a turned-down draft.
    const open = pending ?? (latest?.status === "REJECTED" ? latest : null);
    if (!open) return { outcome: "unchanged" };
    const dropped = await client.tutorProfileEdit.updateMany({
      where: { id: open.id, status: open.status },
      data: { status: "REPLACED" },
    });
    if (dropped.count === 0) throw changedSince();
    return { outcome: pending ? "withdrawn" : "unchanged" };
  }

  // Already waiting with these exact values: keep its place in the queue.
  if (pending?.proposed && diffTutorProfile(pending.proposed, input).length === 0) {
    return { outcome: "sent" };
  }

  // Only newly chosen files must be the tutor's own uploads.
  assertOwnedMediaKeys(
    {
      ...input,
      photoKey: input.photoKey === live.photoKey ? null : input.photoKey,
      demoVideoKey: input.demoVideoKey === live.demoVideoKey ? null : input.demoVideoKey,
    },
    userId,
  );
  assertReady(profile, input);

  try {
    await client.$transaction(async (tx) => {
      await lockTutorProfile(tx, profile.id);
      await tx.tutorProfileEdit.updateMany({
        where: { tutorId: profile.id, status: "PENDING" },
        data: { status: "REPLACED" },
      });
      await tx.tutorProfileEdit.create({
        data: { tutorId: profile.id, data: input },
      });
    }, TX);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(
        "STATUS_CHANGED",
        "Your changes were already being sent. Please refresh and check the page.",
        409,
      );
    }
    throw error;
  }

  return { outcome: "sent" };
}

async function loadPendingEdit(editId: string, client: PrismaClient) {
  const edit = await client.tutorProfileEdit.findUnique({ where: { id: editId } });
  const profile = edit ? await getTutorProfileById(edit.tutorId, client) : null;
  if (!edit || !profile) {
    throw new ApiError("EDIT_NOT_FOUND", "We couldn't find that change.", 404);
  }
  if (edit.status !== "PENDING") throw changedSince();
  return { edit, profile };
}

function changedSince(): ApiError {
  return new ApiError(
    "STATUS_CHANGED",
    "This change was updated or already reviewed. Refresh the page to see the current one.",
    409,
  );
}

export async function approveTutorEdit(
  adminId: string,
  editId: string,
  checks: readonly string[],
  client: PrismaClient = prisma,
): Promise<{ tutorId: string; name: string }> {
  const { edit, profile } = await loadPendingEdit(editId, client);
  if (profile.status !== "APPROVED") {
    throw new ApiError(
      "STATUS_CHANGED",
      "This tutor isn't live right now, so the change can't be applied.",
      409,
    );
  }

  const parsed = tutorProfileSchema.safeParse(edit.data);
  if (!parsed.success) {
    throw new ApiError(
      "EDIT_UNREADABLE",
      "This change no longer passes the profile rules. Ask the tutor to send it again.",
      409,
    );
  }
  const next = parsed.data;
  assertReady(profile, next);
  if (containsPhoneNumber(next.bio)) {
    throw new ApiError("BIO_HAS_PHONE", BIO_PHONE_MESSAGE, 409);
  }

  const live = liveProfileInput(profile);
  const changes = diffTutorProfile(live, next);
  const ticked = new Set(checks);
  const unticked = checksForChanges(changes).filter((key) => !ticked.has(key));
  if (unticked.length > 0) {
    const labels = TUTOR_REVIEW_CHECKS.filter((c) => unticked.includes(c.key)).map((c) => c.label);
    throw new ApiError(
      "REVIEW_CHECKS_MISSING",
      `Tick every check before approving. Still open: ${labels.join("; ")}.`,
      409,
    );
  }

  const movedBookingIds: string[] = [];

  await client.$transaction(async (tx) => {
    // Same lock order as a tutor resending, so the two can't deadlock.
    await lockTutorProfile(tx, profile.id);
    const claimed = await tx.tutorProfileEdit.updateMany({
      where: { id: editId, status: "PENDING" },
      data: { status: "APPROVED", reviewedById: adminId, reviewedAt: new Date() },
    });
    // Also locks the profile row, so a pause can't slip in half way.
    const stillLive = await tx.tutorProfile.updateMany({
      where: { id: profile.id, status: "APPROVED" },
      data: { approvedById: adminId },
    });
    if (claimed.count === 0 || stillLive.count === 0) throw changedSince();

    await applyTutorProfile(tx, profile.userId, next, profile.slug);
    await resolveChangeRequest(tx, profile.id);

    // Classes already paid for move to the new room with the tutor.
    if (live.meetLink && next.meetLink !== live.meetLink) {
      const where = {
        tutorId: profile.id,
        status: "CONFIRMED" as const,
        endAt: { gt: new Date() },
        meetLink: live.meetLink,
      };
      const moving = await tx.booking.findMany({ where, select: { id: true } });
      movedBookingIds.push(...moving.map((b) => b.id));
      await tx.booking.updateMany({ where, data: { meetLink: next.meetLink } });
    }

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "TUTOR_EDIT_APPROVED",
        entityType: "TutorProfile",
        entityId: profile.id,
        metadata: {
          editId,
          tutorEmail: profile.user.email,
          changes: changes.map(({ field, before, after }) => ({ field, before, after })),
          checks: [...ticked],
        },
      },
    });
  }, TX);

  try {
    await sendTutorEditApprovedEmail({
      to: profile.user.email,
      name: profile.user.name,
      url: `${getAppUrl()}/tutor/profile`,
    });
  } catch (error) {
    logger.error("Could not send tutor edit approval email", error, { tutorId: profile.id });
  }

  // Earlier emails carry the old link, so tell those students.
  const moved = await client.booking.findMany({
    where: { id: { in: movedBookingIds } },
    select: { id: true, courseName: true, student: { select: { name: true, email: true } } },
  });
  for (const booking of moved) {
    try {
      await sendMeetLinkChangedEmail({
        to: booking.student.email,
        name: booking.student.name,
        courseName: booking.courseName,
        url: `${getAppUrl()}/bookings/${booking.id}`,
      });
    } catch (error) {
      logger.error("Could not send new class link email", error, { bookingId: booking.id });
    }
  }

  return { tutorId: profile.id, name: profile.user.name };
}

export async function rejectTutorEdit(
  adminId: string,
  editId: string,
  reason: string,
  client: PrismaClient = prisma,
): Promise<{ tutorId: string; name: string }> {
  const { profile } = await loadPendingEdit(editId, client);
  const trimmed = reason.trim();

  await client.$transaction(async (tx) => {
    const claimed = await tx.tutorProfileEdit.updateMany({
      where: { id: editId, status: "PENDING" },
      data: { status: "REJECTED", reason: trimmed, reviewedById: adminId, reviewedAt: new Date() },
    });
    if (claimed.count === 0) throw changedSince();

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "TUTOR_EDIT_REJECTED",
        entityType: "TutorProfile",
        entityId: profile.id,
        metadata: { editId, tutorEmail: profile.user.email, reason: trimmed },
      },
    });
  }, TX);

  try {
    await sendTutorEditRejectedEmail({
      to: profile.user.email,
      name: profile.user.name,
      reason: trimmed,
      url: `${getAppUrl()}/tutor/profile`,
    });
  } catch (error) {
    logger.error("Could not send tutor edit rejection email", error, { tutorId: profile.id });
  }

  return { tutorId: profile.id, name: profile.user.name };
}
