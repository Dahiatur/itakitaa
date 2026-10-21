import type { PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { sendTutorWarningEmail } from "@/lib/email/review-emails";
import type {
  IssueStrikeInput,
  RestrictUserInput,
  TutorWarningInput,
} from "@/lib/validation/review";

export type DbClient = PrismaClient;

async function requireAdminActor(
  adminId: string,
  client: DbClient,
): Promise<void> {
  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });

  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError(
      "FORBIDDEN",
      "That area is only for the itakitaa team.",
      403,
    );
  }
}

const targetUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isBanned: true,
  bannedReason: true,
  suspendedUntil: true,
  suspensionReason: true,
  tutorProfile: { select: { id: true, slug: true } },
} as const;

type TargetUser = {
  id: string;
  name: string;
  email: string;
  role: "STUDENT" | "TUTOR" | "ADMIN";
  isBanned: boolean;
  bannedReason: string | null;
  suspendedUntil: Date | null;
  suspensionReason: string | null;
  tutorProfile: { id: string; slug: string } | null;
};

async function findTarget(
  userId: string,
  client: DbClient,
): Promise<TargetUser> {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: targetUserSelect,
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

function assertNotAdmin(user: TargetUser): void {
  if (user.role === "ADMIN") {
    throw new ApiError(
      "CANNOT_MODERATE_ADMIN",
      "Admin accounts can't be warned, suspended, or banned from here.",
      409,
    );
  }
}

export type IssueStrikeResult = {
  strikeId: string;
  userId: string;
  type: IssueStrikeInput["type"];
  reason: string;
  message: string;
};

export async function issueStrike(
  adminId: string,
  userId: string,
  input: IssueStrikeInput,
  client: DbClient = prisma,
): Promise<IssueStrikeResult> {
  await requireAdminActor(adminId, client);
  const user = await findTarget(userId, client);
  assertNotAdmin(user);

  const reason = input.reason.trim();

  const strike = await client.$transaction(
    async (tx) => {
      const created = await tx.strike.create({
        data: {
          userId: user.id,
          type: input.type,
          reason,
          issuedById: adminId,
        },
        select: { id: true, type: true, reason: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "STRIKE_ISSUED",
          entityType: "Strike",
          entityId: created.id,
          metadata: {
            userId: user.id,
            type: created.type,
            reason: created.reason,
          },
        },
      });

      return created;
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  return {
    strikeId: strike.id,
    userId: user.id,
    type: strike.type,
    reason: strike.reason,
    message: `Strike recorded for ${user.name}.`,
  };
}

export type TutorWarningResult = {
  strikeId: string;
  emailResult: "sent" | "duplicate" | "failed";
  message: string;
};

/**
 * Admin-triggered warning. It records a WARNING strike immediately, then sends
 * the email through the tracked/retry path. A failed email never hides the
 * fact that the warning was recorded.
 */
export async function sendTutorWarning(
  adminId: string,
  userId: string,
  input: TutorWarningInput,
  client: DbClient = prisma,
): Promise<TutorWarningResult> {
  await requireAdminActor(adminId, client);
  const user = await findTarget(userId, client);
  assertNotAdmin(user);

  if (user.role !== "TUTOR" || !user.tutorProfile) {
    throw new ApiError(
      "TUTOR_ONLY",
      "Tutor warnings can only be sent to an account with a tutor profile.",
      422,
    );
  }

  const reason = input.reason.trim();

  const strike = await client.$transaction(
    async (tx) => {
      const created = await tx.strike.create({
        data: {
          userId: user.id,
          type: "WARNING",
          reason,
          issuedById: adminId,
        },
        select: { id: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "TUTOR_WARNING_ISSUED",
          entityType: "Strike",
          entityId: created.id,
          metadata: {
            userId: user.id,
            reason,
          },
        },
      });

      return created;
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  const emailResult = await sendTutorWarningEmail({
    strikeId: strike.id,
    tutor: { id: user.id, name: user.name, email: user.email },
    reason,
    client,
  });

  return {
    strikeId: strike.id,
    emailResult,
    message:
      emailResult === "sent"
        ? `Warning recorded and emailed to ${user.name}.`
        : `Warning recorded for ${user.name}. The email will be retried automatically.`,
  };
}

export type RestrictUserResult = {
  userId: string;
  action: RestrictUserInput["action"];
  isBanned: boolean;
  suspendedUntil: Date | null;
  message: string;
};

export async function restrictUser(
  adminId: string,
  userId: string,
  input: RestrictUserInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<RestrictUserResult> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();
  const user = await findTarget(userId, client);
  assertNotAdmin(user);

  if (input.action === "RESTORE") {
    if (!user.isBanned && !user.suspendedUntil) {
      throw new ApiError(
        "ACCOUNT_ALREADY_ACTIVE",
        "This account is already active.",
        409,
      );
    }

    await client.$transaction(
      async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: {
            isBanned: false,
            bannedReason: null,
            suspendedUntil: null,
            suspensionReason: null,
            sessionInvalidBefore: now,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: adminId,
            action: "USER_RESTORED",
            entityType: "User",
            entityId: user.id,
            metadata: {
              previousBanned: user.isBanned,
              previousSuspendedUntil: user.suspendedUntil?.toISOString() ?? null,
              previousReasons: {
                banned: user.bannedReason,
                suspension: user.suspensionReason,
              },
            },
          },
        });
      },
      { maxWait: 5_000, timeout: 20_000 },
    );

    return {
      userId: user.id,
      action: "RESTORE",
      isBanned: false,
      suspendedUntil: null,
      message: `${user.name} can sign in and use itakitaa again.`,
    };
  }

  const reason = input.reason?.trim() || "No reason recorded.";

  if (input.action === "BAN") {
    if (user.isBanned) {
      throw new ApiError(
        "ACCOUNT_ALREADY_BANNED",
        "This account is already banned.",
        409,
      );
    }

    await client.$transaction(
      async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: {
            isBanned: true,
            bannedReason: reason,
            suspendedUntil: null,
            suspensionReason: null,
            sessionInvalidBefore: now,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: adminId,
            action: "USER_BANNED",
            entityType: "User",
            entityId: user.id,
            metadata: {
              reason,
              previousSuspendedUntil: user.suspendedUntil?.toISOString() ?? null,
            },
          },
        });
      },
      { maxWait: 5_000, timeout: 20_000 },
    );

    return {
      userId: user.id,
      action: "BAN",
      isBanned: true,
      suspendedUntil: null,
      message: `${user.name} is banned. Their sessions are invalidated immediately.`,
    };
  }

  if (user.isBanned) {
    throw new ApiError(
      "ACCOUNT_BANNED",
      "Restore this account before suspending it.",
      409,
    );
  }

  const days = input.suspendDays ?? 0;
  if (days < 1) {
    throw new ApiError(
      "SUSPENSION_DAYS_REQUIRED",
      "Choose how many days to suspend the account.",
      422,
    );
  }

  const suspendedUntil = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  await client.$transaction(
    async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          suspendedUntil,
          suspensionReason: reason,
          sessionInvalidBefore: now,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "USER_SUSPENDED",
          entityType: "User",
          entityId: user.id,
          metadata: {
            reason,
            days,
            suspendedUntil: suspendedUntil.toISOString(),
            previousSuspendedUntil: user.suspendedUntil?.toISOString() ?? null,
          },
        },
      });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  return {
    userId: user.id,
    action: "SUSPEND",
    isBanned: false,
    suspendedUntil,
    message: `${user.name} is suspended for ${days} day${days === 1 ? "" : "s"}.`,
  };
}
