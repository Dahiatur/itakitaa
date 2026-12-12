import type { PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { getAppUrl } from "@/lib/env";
import { prisma } from "@/lib/db";
import {
  sendTutorReinstatedEmail,
  sendTutorSuspendedEmail,
} from "@/lib/email/tutor-emails";
import { REPEAT_FLAG_THRESHOLD, repeatFlagWindowStart } from "@/lib/flags";
import { logger } from "@/lib/logger";
import { resendVerificationEmail } from "@/server/services/auth-service";

/**
 * Admin panel step 4 (D063): actions on people. Private notes, phone and email
 * verification help, fraud watch, and pausing a tutor profile. Every change
 * writes an audit row in the same transaction.
 */

export type DbClient = PrismaClient;

async function requireAdminActor(adminId: string, client: DbClient): Promise<void> {
  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });
  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "That area is only for the itakitaa team.", 403);
  }
}

async function findUser(userId: string, client: DbClient) {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      phoneVerifiedAt: true,
      emailVerifiedAt: true,
      fraudWatchAt: true,
      fraudWatchReason: true,
    },
  });
  if (!user) {
    throw new ApiError(
      "USER_NOT_FOUND",
      "We couldn't find that account. Refresh the page and try again.",
      404,
    );
  }
  return user;
}

const TX = { maxWait: 5_000, timeout: 20_000 } as const;

/* ------------------------------------------------------------------ */
/* Private notes                                                       */
/* ------------------------------------------------------------------ */

export async function addAdminNote(
  adminId: string,
  userId: string,
  body: string,
  client: DbClient = prisma,
): Promise<{ noteId: string; message: string }> {
  await requireAdminActor(adminId, client);
  const user = await findUser(userId, client);
  const text = body.trim();

  const note = await client.$transaction(async (tx) => {
    const created = await tx.adminNote.create({
      data: { userId: user.id, authorId: adminId, body: text },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "ADMIN_NOTE_ADDED",
        entityType: "User",
        entityId: user.id,
        metadata: { noteId: created.id, length: text.length },
      },
    });
    return created;
  }, TX);

  return { noteId: note.id, message: "Note saved. Only the team can see it." };
}

/* ------------------------------------------------------------------ */
/* Verification help                                                   */
/* ------------------------------------------------------------------ */

/**
 * Clears a verified phone so the person must confirm their number again with
 * a code. Used when someone changed SIM or the wrong number got verified.
 */
export async function resetPhoneVerification(
  adminId: string,
  userId: string,
  reason: string,
  client: DbClient = prisma,
): Promise<{ message: string }> {
  await requireAdminActor(adminId, client);
  const user = await findUser(userId, client);
  if (!user.phoneVerifiedAt) {
    throw new ApiError(
      "PHONE_NOT_VERIFIED",
      "This account has no verified phone to reset.",
      409,
    );
  }

  await client.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: user.id, phoneVerifiedAt: { not: null } },
      data: { phoneVerifiedAt: null },
    });
    if (updated.count === 0) {
      throw new ApiError("STATUS_CHANGED", "Someone else just changed this. Refresh the page.", 409);
    }
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "PHONE_VERIFICATION_RESET",
        entityType: "User",
        entityId: user.id,
        metadata: {
          reason: reason.trim(),
          phone: user.phone,
          previousVerifiedAt: user.phoneVerifiedAt?.toISOString() ?? null,
        },
      },
    });
  }, TX);

  return {
    message: `${user.name} will be asked to confirm their phone with a new code.`,
  };
}

/** Sends a fresh verification link, with the same cooldown as the sign-up page. */
export async function adminResendVerification(
  adminId: string,
  userId: string,
  client: DbClient = prisma,
): Promise<{ message: string }> {
  await requireAdminActor(adminId, client);
  const user = await findUser(userId, client);
  if (user.emailVerifiedAt) {
    throw new ApiError("EMAIL_ALREADY_VERIFIED", "This email is already verified.", 409);
  }

  const result = await resendVerificationEmail(user.email);
  if (result.cooldown) {
    throw new ApiError(
      "RESEND_COOLDOWN",
      "A link was sent a moment ago. Wait a minute before sending another.",
      429,
    );
  }

  await client.auditLog.create({
    data: {
      actorId: adminId,
      action: "VERIFICATION_EMAIL_RESENT",
      entityType: "User",
      entityId: user.id,
      metadata: { email: user.email, sent: result.sent },
    },
  });

  return { message: `A new verification link is on its way to ${user.email}.` };
}

/* ------------------------------------------------------------------ */
/* Fraud watch                                                         */
/* ------------------------------------------------------------------ */

export async function setFraudWatch(
  adminId: string,
  userId: string,
  input: { on: boolean; reason: string },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ message: string }> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();
  const user = await findUser(userId, client);
  const reason = input.reason.trim();

  if (input.on && user.fraudWatchAt) {
    throw new ApiError("ALREADY_ON_WATCH", "This account is already on fraud watch.", 409);
  }
  if (!input.on && !user.fraudWatchAt) {
    throw new ApiError("NOT_ON_WATCH", "This account isn't on fraud watch.", 409);
  }

  await client.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: user.id, fraudWatchAt: input.on ? null : { not: null } },
      data: input.on
        ? { fraudWatchAt: now, fraudWatchReason: reason }
        : { fraudWatchAt: null, fraudWatchReason: null },
    });
    if (updated.count === 0) {
      throw new ApiError("STATUS_CHANGED", "Someone else just changed this. Refresh the page.", 409);
    }
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: input.on ? "FRAUD_WATCH_RAISED" : "FRAUD_WATCH_CLEARED",
        entityType: "User",
        entityId: user.id,
        metadata: input.on
          ? { reason }
          : { reason, previousReason: user.fraudWatchReason, since: user.fraudWatchAt?.toISOString() ?? null },
      },
    });
  }, TX);

  return {
    message: input.on
      ? `${user.name} is on fraud watch. They show first in the safety inbox.`
      : `Fraud watch cleared for ${user.name}.`,
  };
}

/**
 * Repeat chat flags escalate to fraud watch on their own (CLAUDE.md port
 * list). It marks the account for the team and blocks nothing. Idempotent:
 * an account already on watch is left as it is. Best-effort: never fails the
 * message that triggered it.
 */
export async function escalateRepeatFlagger(
  senderId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<boolean> {
  const now = options.now ?? new Date();
  try {
    const rows = await client.fraudFlag.groupBy({
      by: ["messageId"],
      where: { senderId, createdAt: { gte: repeatFlagWindowStart(now) } },
    });
    if (rows.length < REPEAT_FLAG_THRESHOLD) return false;

    const reason = `${rows.length} flagged chat messages in 30 days (automatic).`;
    return await client.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: { id: senderId, fraudWatchAt: null, role: { not: "ADMIN" } },
        data: { fraudWatchAt: now, fraudWatchReason: reason },
      });
      if (updated.count === 0) return false;
      await tx.auditLog.create({
        data: {
          actorId: null,
          action: "FRAUD_WATCH_RAISED",
          entityType: "User",
          entityId: senderId,
          metadata: { reason, automatic: true, flaggedMessages: rows.length },
        },
      });
      return true;
    }, TX);
  } catch (error) {
    logger.error("Could not escalate repeat flagger", error, { senderId });
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Pause and reinstate a tutor                                         */
/* ------------------------------------------------------------------ */

async function findTutor(tutorId: string, client: DbClient) {
  const tutor = await client.tutorProfile.findUnique({
    where: { id: tutorId },
    select: {
      id: true,
      status: true,
      userId: true,
      slug: true,
      user: { select: { name: true, email: true } },
    },
  });
  if (!tutor) {
    throw new ApiError("TUTOR_NOT_FOUND", "We couldn't find that tutor profile.", 404);
  }
  return tutor;
}

/**
 * APPROVED → SUSPENDED. The profile drops out of search and can't take new
 * bookings (search and booking only accept APPROVED). Sessions already booked
 * stay as they are, so the admin decides each one.
 */
export async function suspendTutorProfile(
  adminId: string,
  tutorId: string,
  reason: string,
  client: DbClient = prisma,
): Promise<{ message: string; upcomingSessions: number }> {
  await requireAdminActor(adminId, client);
  const tutor = await findTutor(tutorId, client);
  if (tutor.status !== "APPROVED") {
    throw new ApiError("STATUS_CHANGED", "Only a live (approved) profile can be paused.", 409);
  }
  const text = reason.trim();

  const upcomingSessions = await client.$transaction(async (tx) => {
    const updated = await tx.tutorProfile.updateMany({
      where: { id: tutor.id, status: "APPROVED" },
      data: { status: "SUSPENDED", rejectionReason: text },
    });
    if (updated.count === 0) {
      throw new ApiError("STATUS_CHANGED", "Someone else just changed this profile. Refresh the page.", 409);
    }
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "TUTOR_SUSPENDED",
        entityType: "TutorProfile",
        entityId: tutor.id,
        metadata: { tutorUserId: tutor.userId, slug: tutor.slug, reason: text },
      },
    });
    return tx.booking.count({
      where: {
        tutorId: tutor.id,
        status: { in: ["PENDING_PAYMENT", "PAYMENT_SUBMITTED", "CONFIRMED"] },
      },
    });
  }, TX);

  try {
    await sendTutorSuspendedEmail({ to: tutor.user.email, name: tutor.user.name, reason: text });
  } catch (error) {
    logger.error("Could not send tutor suspended email", error, { tutorId });
  }

  return {
    upcomingSessions,
    message:
      upcomingSessions > 0
        ? `${tutor.user.name}'s profile is paused. ${upcomingSessions} booked session${upcomingSessions === 1 ? " still needs" : "s still need"} a decision.`
        : `${tutor.user.name}'s profile is paused and hidden from search.`,
  };
}

/** SUSPENDED → APPROVED. */
export async function reinstateTutorProfile(
  adminId: string,
  tutorId: string,
  reason: string,
  client: DbClient = prisma,
): Promise<{ message: string }> {
  await requireAdminActor(adminId, client);
  const tutor = await findTutor(tutorId, client);
  if (tutor.status !== "SUSPENDED") {
    throw new ApiError("STATUS_CHANGED", "Only a paused profile can be reinstated.", 409);
  }
  const text = reason.trim();

  await client.$transaction(async (tx) => {
    const updated = await tx.tutorProfile.updateMany({
      where: { id: tutor.id, status: "SUSPENDED" },
      data: { status: "APPROVED", rejectionReason: null },
    });
    if (updated.count === 0) {
      throw new ApiError("STATUS_CHANGED", "Someone else just changed this profile. Refresh the page.", 409);
    }
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "TUTOR_REINSTATED",
        entityType: "TutorProfile",
        entityId: tutor.id,
        metadata: { tutorUserId: tutor.userId, slug: tutor.slug, reason: text },
      },
    });
  }, TX);

  try {
    await sendTutorReinstatedEmail({
      to: tutor.user.email,
      name: tutor.user.name,
      url: `${getAppUrl()}/tutor/availability`,
    });
  } catch (error) {
    logger.error("Could not send tutor reinstated email", error, { tutorId });
  }

  return { message: `${tutor.user.name}'s profile is live again.` };
}
