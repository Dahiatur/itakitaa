import type { Prisma, PrismaClient, TutorStatus } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import { missingReviewChecks } from "@/lib/people";
import { chooseUniqueSlug, slugify } from "@/lib/slug";
import {
  canEditTutorProfile,
  canSubmitTutorProfile,
  BIO_PHONE_MESSAGE,
  getTutorApprovalBlockers,
  type TutorReadinessInput,
} from "@/lib/tutor-rules";
import { containsPhoneNumber } from "@/lib/flags";
import { isOwnedMediaKey } from "@/lib/upload-rules";
import {
  dedupeCourses,
  type TutorProfileInput,
} from "@/lib/validation/tutor";
import {
  sendTutorApprovedEmail,
  sendTutorRejectedEmail,
} from "@/lib/email/tutor-emails";
import { resolveChangeRequest } from "@/server/services/tutor-change-service";

export const tutorUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  gender: true,
  university: true,
  department: true,
  year: true,
  role: true,
  avatarKey: true,
  emailVerifiedAt: true,
  isBanned: true,
  suspendedUntil: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

const tutorProfileInclude = {
  user: { select: tutorUserSelect },
  courses: { orderBy: { courseName: "asc" as const } },
} satisfies Prisma.TutorProfileInclude;

export type TutorProfileWithRelations = Prisma.TutorProfileGetPayload<{
  include: typeof tutorProfileInclude;
}>;

export type DbClient = PrismaClient;

function statusLockMessage(status: TutorStatus): string {
  switch (status) {
    case "PENDING_REVIEW":
      return "Your profile is with our review team right now. You can edit it once the review is done.";
    case "APPROVED":
      return "Your profile is live. Send your changes from the profile page and our team will review them.";
    case "SUSPENDED":
      return "Your profile is paused right now. Please contact support so we can sort it out together.";
    default:
      return "That change can't be made right now. Please refresh and try again.";
  }
}

export function readinessFromProfile(
  profile: TutorProfileWithRelations,
): TutorReadinessInput {
  return {
    bio: profile.bio,
    hourlyRate: profile.hourlyRate,
    courses: profile.courses.map((course) => course.courseName),
    demoVideoKey: profile.demoVideoKey,
    photoKey: profile.user.avatarKey,
    meetLink: profile.meetLink,
    email: profile.user.email,
    emailVerified: Boolean(profile.user.emailVerifiedAt),
  };
}

export async function getTutorProfileByUserId(
  userId: string,
  client: DbClient = prisma,
): Promise<TutorProfileWithRelations | null> {
  return client.tutorProfile.findUnique({
    where: { userId },
    include: tutorProfileInclude,
  });
}

export async function getTutorProfileById(
  tutorId: string,
  client: DbClient = prisma,
): Promise<TutorProfileWithRelations | null> {
  return client.tutorProfile.findUnique({
    where: { id: tutorId },
    include: tutorProfileInclude,
  });
}

async function pickSlug(
  client: DbClient,
  name: string,
): Promise<string> {
  const base = slugify(name);
  const existing = await client.tutorProfile.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  });
  const taken = new Set(existing.map((row) => row.slug));
  return chooseUniqueSlug(base, (candidate) => taken.has(candidate));
}

export function assertOwnedMediaKeys(
  input: TutorProfileInput,
  userId: string,
): void {
  if (input.photoKey && !isOwnedMediaKey(input.photoKey, userId, "photo")) {
    throw new ApiError(
      "INVALID_PHOTO",
      "That photo upload didn't match your account. Please upload it again.",
      400,
      { photoKey: "Please upload your photo again." },
    );
  }

  if (
    input.demoVideoKey &&
    !isOwnedMediaKey(input.demoVideoKey, userId, "video")
  ) {
    throw new ApiError(
      "INVALID_VIDEO",
      "That video upload didn't match your account. Please upload it again.",
      400,
      { demoVideoKey: "Please upload your video again." },
    );
  }
}

/**
 * Writes a validated profile: the user's study fields, the tutor profile and its
 * course list. `slug` is only used when the profile does not exist yet.
 */
export async function applyTutorProfile(
  tx: Prisma.TransactionClient,
  userId: string,
  input: TutorProfileInput,
  slug: string,
): Promise<void> {
  await tx.user.update({
    where: { id: userId },
    data: {
      gender: input.gender,
      university: input.university,
      department: input.department,
      year: input.year,
      avatarKey: input.photoKey,
    },
  });

  const profile = await tx.tutorProfile.upsert({
    where: { userId },
    create: {
      userId,
      slug,
      bio: input.bio,
      hourlyRate: input.hourlyRate,
      meetLink: input.meetLink,
      demoVideoKey: input.demoVideoKey,
      status: "DRAFT",
    },
    update: {
      bio: input.bio,
      hourlyRate: input.hourlyRate,
      meetLink: input.meetLink,
      demoVideoKey: input.demoVideoKey,
    },
    select: { id: true },
  });

  const existing = await tx.tutorCourse.findMany({
    where: { tutorId: profile.id },
    select: {
      id: true,
      courseName: true,
      universityCode: true,
    },
  });

  const byName = new Map(
    existing.map((course) => [course.courseName.toLowerCase(), course]),
  );
  const keep = new Set<string>();

  for (const course of dedupeCourses(input.courses)) {
    const key = course.courseName.toLowerCase();
    keep.add(key);
    const match = byName.get(key);

    if (match) {
      if ((match.universityCode || "") !== (course.universityCode || "")) {
        await tx.tutorCourse.update({
          where: { id: match.id },
          data: { universityCode: course.universityCode || null },
        });
      }
      continue;
    }

    await tx.tutorCourse.create({
      data: {
        tutorId: profile.id,
        courseName: course.courseName,
        universityCode: course.universityCode || null,
      },
    });
  }

  // Bookings and classes keep their own copy of the course name, and their
  // link to this row just empties, so a dropped course can always go (D090).
  for (const course of existing) {
    if (keep.has(course.courseName.toLowerCase())) continue;
    await tx.tutorCourse.delete({ where: { id: course.id } });
  }
}

export async function saveTutorProfile(
  userId: string,
  input: TutorProfileInput,
  client: DbClient = prisma,
): Promise<TutorProfileWithRelations> {
  const user = await client.user.findUnique({
    where: { id: userId },
    include: { tutorProfile: { select: { id: true, status: true } } },
  });

  if (!user) {
    throw new ApiError("UNAUTHENTICATED", "Please log in to continue.", 401);
  }
  if (user.role !== "TUTOR") {
    throw new ApiError(
      "FORBIDDEN",
      "Only tutor accounts can build a tutor profile.",
      403,
    );
  }

  if (
    user.tutorProfile &&
    !canEditTutorProfile(user.tutorProfile.status)
  ) {
    throw new ApiError(
      "PROFILE_LOCKED",
      statusLockMessage(user.tutorProfile.status),
      409,
    );
  }

  assertOwnedMediaKeys(input, userId);

  const slug = user.tutorProfile ? null : await pickSlug(client, user.name);

  await client.$transaction(
    async (tx) => {
      // The profile may have been sent for review since the check above.
      await tx.$queryRaw`SELECT "id" FROM "TutorProfile" WHERE "userId" = ${userId} FOR UPDATE`;
      const current = await tx.tutorProfile.findUnique({
        where: { userId },
        select: { status: true },
      });
      if (current && !canEditTutorProfile(current.status)) {
        throw new ApiError("PROFILE_LOCKED", statusLockMessage(current.status), 409);
      }
      await applyTutorProfile(
        tx,
        userId,
        input,
        slug ?? `${slugify(user.name)}-${Date.now().toString(36)}`,
      );
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  const saved = await getTutorProfileByUserId(userId, client);
  if (!saved) {
    throw new ApiError(
      "PROFILE_SAVE_FAILED",
      "We couldn't save your profile just now. Please try again.",
      500,
    );
  }
  return saved;
}

export async function submitTutorProfile(
  userId: string,
  client: DbClient = prisma,
): Promise<TutorProfileWithRelations> {
  const profile = await getTutorProfileByUserId(userId, client);

  if (!profile) {
    throw new ApiError(
      "PROFILE_MISSING",
      "Add your profile details first, then send it for review.",
      400,
    );
  }

  if (!canSubmitTutorProfile(profile.status)) {
    if (profile.status === "PENDING_REVIEW") {
      throw new ApiError(
        "ALREADY_SUBMITTED",
        "Your profile is already with our review team. We'll email you as soon as it's done.",
        409,
      );
    }
    throw new ApiError(
      "PROFILE_LOCKED",
      statusLockMessage(profile.status),
      409,
    );
  }

  if (!profile.user.emailVerifiedAt) {
    throw new ApiError(
      "EMAIL_NOT_VERIFIED",
      "Verify your email first — it keeps the marketplace safe for everyone.",
      403,
    );
  }

  const blockers = getTutorApprovalBlockers(readinessFromProfile(profile));
  if (blockers.length > 0) {
    throw new ApiError(
      "PROFILE_NOT_READY",
      "A few things still need your attention before we can review your profile.",
      400,
      { form: blockers.join(" ") },
    );
  }

  const updated = await client.$transaction(async (tx) => {
    const sent = await tx.tutorProfile.updateMany({
      where: { id: profile.id, status: { in: ["DRAFT", "REJECTED"] } },
      data: { status: "PENDING_REVIEW", rejectionReason: null },
    });
    // Sending it again answers whatever was asked (D091).
    if (sent.count > 0) await resolveChangeRequest(tx, profile.id);
    return sent;
  });

  if (updated.count === 0) {
    throw new ApiError(
      "STATUS_CHANGED",
      "Your profile changed while you were submitting. Please refresh and check the page.",
      409,
    );
  }

  const submitted = await getTutorProfileByUserId(userId, client);
  if (!submitted) {
    throw new ApiError(
      "PROFILE_SAVE_FAILED",
      "We couldn't submit your profile just now. Please try again.",
      500,
    );
  }
  return submitted;
}

export async function listTutorsForReview(
  client: DbClient = prisma,
): Promise<TutorProfileWithRelations[]> {
  return client.tutorProfile.findMany({
    where: { status: "PENDING_REVIEW" },
    orderBy: [{ updatedAt: "asc" }, { createdAt: "asc" }],
    include: tutorProfileInclude,
  });
}

export async function listRecentlyReviewedTutors(
  client: DbClient = prisma,
  take = 6,
): Promise<TutorProfileWithRelations[]> {
  return client.tutorProfile.findMany({
    where: { status: { in: ["APPROVED", "REJECTED"] } },
    orderBy: { updatedAt: "desc" },
    take,
    include: tutorProfileInclude,
  });
}

export type TutorDecisionResult = {
  tutorId: string;
  email: string;
  name: string;
  status: "APPROVED" | "REJECTED";
};

export async function approveTutor(
  adminId: string,
  tutorId: string,
  client: DbClient = prisma,
  options: { checks?: readonly string[]; version?: string } = {},
): Promise<TutorDecisionResult> {
  const profile = await getTutorProfileById(tutorId, client);

  if (!profile) {
    throw new ApiError(
      "TUTOR_NOT_FOUND",
      "We couldn't find that tutor profile. It may have been removed.",
      404,
    );
  }

  if (profile.status !== "PENDING_REVIEW") {
    throw new ApiError(
      "STATUS_CHANGED",
      "That profile is no longer waiting for review. Refresh the queue to see its current state.",
      409,
    );
  }

  const blockers = getTutorApprovalBlockers(readinessFromProfile(profile));
  if (blockers.length > 0) {
    throw new ApiError(
      "PROFILE_NOT_READY",
      `This profile isn't ready to approve yet. ${blockers.join(" ")}`,
      409,
      { form: blockers.join(" ") },
    );
  }

  if (containsPhoneNumber(profile.bio)) {
    throw new ApiError("BIO_HAS_PHONE", BIO_PHONE_MESSAGE, 409);
  }

  // D065: the judgement checks a person makes by eye, ticked one by one.
  const checks = options.checks ?? [];
  const unticked = missingReviewChecks(checks);
  if (unticked.length > 0) {
    throw new ApiError(
      "REVIEW_CHECKS_MISSING",
      `Tick every check before approving. Still open: ${unticked.join("; ")}.`,
      409,
    );
  }

  // The approval only counts for the version the admin had on screen.
  if (options.version !== profile.updatedAt.toISOString()) {
    throw new ApiError(
      "STATUS_CHANGED",
      "This profile changed since you opened it. Refresh the page and check it again.",
      409,
    );
  }

  const now = new Date();

  await client.$transaction(
    async (tx) => {
      const updated = await tx.tutorProfile.updateMany({
        where: { id: tutorId, status: "PENDING_REVIEW", updatedAt: profile.updatedAt },
        data: {
          status: "APPROVED",
          approvedAt: now,
          approvedById: adminId,
          rejectionReason: null,
        },
      });

      if (updated.count === 0) {
        throw new ApiError(
          "STATUS_CHANGED",
          "Someone else just reviewed this profile. Refresh the queue to see its current state.",
          409,
        );
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "TUTOR_APPROVED",
          entityType: "TutorProfile",
          entityId: tutorId,
          metadata: {
            tutorUserId: profile.userId,
            tutorEmail: profile.user.email,
            slug: profile.slug,
            checks: [...checks],
          },
        },
      });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  try {
    await sendTutorApprovedEmail({
      to: profile.user.email,
      name: profile.user.name,
      url: `${getAppUrl()}/tutor/profile`,
    });
  } catch (error) {
    logger.error("Could not send tutor approval email", error, {
      tutorId,
      userId: profile.userId,
    });
  }

  return {
    tutorId,
    email: profile.user.email,
    name: profile.user.name,
    status: "APPROVED",
  };
}

export async function rejectTutor(
  adminId: string,
  tutorId: string,
  reason: string,
  client: DbClient = prisma,
  options: { templateKey?: string | null } = {},
): Promise<TutorDecisionResult> {
  const profile = await getTutorProfileById(tutorId, client);

  if (!profile) {
    throw new ApiError(
      "TUTOR_NOT_FOUND",
      "We couldn't find that tutor profile. It may have been removed.",
      404,
    );
  }

  if (profile.status !== "PENDING_REVIEW") {
    throw new ApiError(
      "STATUS_CHANGED",
      "That profile is no longer waiting for review. Refresh the queue to see its current state.",
      409,
    );
  }

  const trimmedReason = reason.trim();

  await client.$transaction(
    async (tx) => {
      const updated = await tx.tutorProfile.updateMany({
        where: { id: tutorId, status: "PENDING_REVIEW" },
        data: {
          status: "REJECTED",
          rejectionReason: trimmedReason,
          approvedAt: null,
          approvedById: null,
        },
      });

      if (updated.count === 0) {
        throw new ApiError(
          "STATUS_CHANGED",
          "Someone else just reviewed this profile. Refresh the queue to see its current state.",
          409,
        );
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "TUTOR_REJECTED",
          entityType: "TutorProfile",
          entityId: tutorId,
          metadata: {
            tutorUserId: profile.userId,
            tutorEmail: profile.user.email,
            slug: profile.slug,
            reason: trimmedReason,
            templateKey: options.templateKey ?? null,
          },
        },
      });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  try {
    await sendTutorRejectedEmail({
      to: profile.user.email,
      name: profile.user.name,
      reason: trimmedReason,
      url: `${getAppUrl()}/tutor/profile`,
    });
  } catch (error) {
    logger.error("Could not send tutor rejection email", error, {
      tutorId,
      userId: profile.userId,
    });
  }

  return {
    tutorId,
    email: profile.user.email,
    name: profile.user.name,
    status: "REJECTED",
  };
}
