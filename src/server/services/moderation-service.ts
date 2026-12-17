import type { PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { sendTutorWarningEmail } from "@/lib/email/review-emails";
import { releaseHeldMessage } from "@/server/services/chat-service";
import { releaseHeldMaterial } from "@/server/services/materials-service";
import type {
  ResolveFlagInput,
  ResolveReportInput,
} from "@/lib/validation/admin";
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

export type ResolveFlagResult = {
  flagId: string;
  status: ResolveFlagInput["status"];
  strikeId: string | null;
  released: boolean;
  message: string;
};

/**
 * A keyword flag is advisory. Resolving or dismissing it only closes the admin
 * review; a strike is a separate, explicit decision.
 */
export async function resolveFlag(
  adminId: string,
  flagId: string,
  input: ResolveFlagInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<ResolveFlagResult> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();

  const flag = await client.fraudFlag.findUnique({
    where: { id: flagId },
    select: {
      id: true,
      status: true,
      type: true,
      matchedText: true,
      senderId: true,
      bookingId: true,
      messageId: true,
      materialId: true,
    },
  });

  if (!flag) {
    throw new ApiError(
      "FLAG_NOT_FOUND",
      "We couldn't find that flag. Refresh the queue and try again.",
      404,
    );
  }

  if (flag.status !== "OPEN") {
    throw new ApiError(
      "FLAG_ALREADY_REVIEWED",
      "This flag has already been reviewed. Refresh the queue to see it.",
      409,
    );
  }

  const strikeReason = input.strikeReason?.trim() ?? "";
  let target: TargetUser | null = null;

  if (input.strikeType) {
    target = await findTarget(flag.senderId, client);
    assertNotAdmin(target);
  }

  const result = await client.$transaction(
    async (tx) => {
      const updated = await tx.fraudFlag.updateMany({
        where: { id: flag.id, status: "OPEN" },
        data: {
          status: input.status,
          reviewedById: adminId,
          resolvedAt: now,
          resolutionNote: input.resolutionNote.trim(),
        },
      });

      if (updated.count === 0) {
        throw new ApiError(
          "FLAG_ALREADY_REVIEWED",
          "This flag was reviewed by someone else. Refresh the queue.",
          409,
        );
      }

      let strikeId: string | null = null;

      if (input.strikeType && target) {
        const strike = await tx.strike.create({
          data: {
            userId: target.id,
            type: input.strikeType,
            reason: strikeReason,
            bookingId: flag.bookingId,
            issuedById: adminId,
          },
          select: { id: true },
        });
        strikeId = strike.id;

        await tx.auditLog.create({
          data: {
            actorId: adminId,
            action: "STRIKE_ISSUED",
            entityType: "Strike",
            entityId: strike.id,
            metadata: {
              userId: target.id,
              type: input.strikeType,
              reason: strikeReason,
              source: "FraudFlag",
              flagId: flag.id,
            },
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action:
            input.status === "RESOLVED" ? "FLAG_RESOLVED" : "FLAG_DISMISSED",
          entityType: "FraudFlag",
          entityId: flag.id,
          metadata: {
            status: input.status,
            type: flag.type,
            matchedText: flag.matchedText,
            senderId: flag.senderId,
            bookingId: flag.bookingId,
            strikeId,
            resolutionNote: input.resolutionNote.trim(),
          },
        },
      });

      return { strikeId };
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  // D068: releasing is separate from the verdict, and safe to repeat.
  let released = false;
  if (input.releaseHeld) {
    if (flag.messageId) {
      released = await releaseHeldMessage(flag.messageId, now, client);
    } else if (flag.materialId && flag.bookingId) {
      released = await releaseHeldMaterial(
        flag.materialId,
        flag.bookingId,
        now,
        client,
      );
    }
    if (released) {
      await client.auditLog.create({
        data: {
          actorId: adminId,
          action: flag.messageId ? "MESSAGE_RELEASED" : "MATERIAL_RELEASED",
          entityType: flag.messageId ? "Message" : "ClassMaterial",
          entityId: flag.messageId ?? flag.materialId,
          metadata: { flagId: flag.id, bookingId: flag.bookingId },
        },
      });
    }
  }

  const verdict =
    input.status === "RESOLVED"
      ? result.strikeId
        ? "Flag resolved and a strike was recorded."
        : "Flag resolved and closed."
      : "Flag dismissed. No strike was recorded.";

  return {
    flagId: flag.id,
    status: input.status,
    strikeId: result.strikeId,
    released,
    message: released ? `${verdict} The held item was delivered.` : verdict,
  };
}

export type ResolveReportResult = {
  reportId: string;
  status: ResolveReportInput["status"];
  strikeId: string | null;
  accountAction: ResolveReportInput["accountAction"];
  message: string;
};

/**
 * Closes a safety report with an audit trail. A strike, suspension, or ban is
 * applied in the same transaction so the report can never claim an action that
 * did not happen.
 */
export async function resolveReport(
  adminId: string,
  reportId: string,
  input: ResolveReportInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<ResolveReportResult> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();

  const report = await client.chatReport.findUnique({
    where: { id: reportId },
    select: {
      id: true,
      status: true,
      category: true,
      bookingId: true,
      reporterId: true,
      reportedUserId: true,
    },
  });

  if (!report) {
    throw new ApiError(
      "REPORT_NOT_FOUND",
      "We couldn't find that report. Refresh the queue and try again.",
      404,
    );
  }

  if (report.status !== "OPEN" && report.status !== "REVIEWING") {
    throw new ApiError(
      "REPORT_ALREADY_REVIEWED",
      "This report has already been reviewed. Refresh the queue to see it.",
      409,
    );
  }

  const needsTarget =
    Boolean(input.strikeType) || input.accountAction !== "NONE";
  const target = needsTarget
    ? await findTarget(report.reportedUserId, client)
    : null;

  if (target) {
    assertNotAdmin(target);
  }

  const strikeReason = input.strikeReason?.trim() ?? "";
  const accountReason = input.accountReason?.trim() ?? "";
  const days = input.suspendDays ?? 0;
  let suspendedUntil: Date | null = null;

  if (input.accountAction === "BAN" && target?.isBanned) {
    throw new ApiError(
      "ACCOUNT_ALREADY_BANNED",
      "This account is already banned.",
      409,
    );
  }

  if (input.accountAction === "SUSPEND") {
    if (target?.isBanned) {
      throw new ApiError(
        "ACCOUNT_BANNED",
        "Restore this account before suspending it.",
        409,
      );
    }

    if (days < 1) {
      throw new ApiError(
        "SUSPENSION_DAYS_REQUIRED",
        "Choose how many days to suspend the account.",
        422,
      );
    }

    suspendedUntil = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  }

  const result = await client.$transaction(
    async (tx) => {
      const updated = await tx.chatReport.updateMany({
        where: { id: report.id, status: { in: ["OPEN", "REVIEWING"] } },
        data: {
          status: input.status,
          resolvedById: adminId,
          resolvedAt: now,
          resolutionNote: input.resolutionNote.trim(),
        },
      });

      if (updated.count === 0) {
        throw new ApiError(
          "REPORT_ALREADY_REVIEWED",
          "This report was reviewed by someone else. Refresh the queue.",
          409,
        );
      }

      let strikeId: string | null = null;

      if (input.strikeType && target) {
        const strike = await tx.strike.create({
          data: {
            userId: target.id,
            type: input.strikeType,
            reason: strikeReason,
            bookingId: report.bookingId,
            issuedById: adminId,
          },
          select: { id: true },
        });
        strikeId = strike.id;

        await tx.auditLog.create({
          data: {
            actorId: adminId,
            action: "STRIKE_ISSUED",
            entityType: "Strike",
            entityId: strike.id,
            metadata: {
              userId: target.id,
              type: input.strikeType,
              reason: strikeReason,
              source: "ChatReport",
              reportId: report.id,
            },
          },
        });
      }

      if (input.accountAction !== "NONE" && target) {
        if (input.accountAction === "BAN") {
          await tx.user.update({
            where: { id: target.id },
            data: {
              isBanned: true,
              bannedReason: accountReason,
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
              entityId: target.id,
              metadata: {
                reason: accountReason,
                source: "ChatReport",
                reportId: report.id,
                previousSuspendedUntil:
                  target.suspendedUntil?.toISOString() ?? null,
              },
            },
          });
        } else {
          await tx.user.update({
            where: { id: target.id },
            data: {
              suspendedUntil,
              suspensionReason: accountReason,
              sessionInvalidBefore: now,
            },
          });

          await tx.auditLog.create({
            data: {
              actorId: adminId,
              action: "USER_SUSPENDED",
              entityType: "User",
              entityId: target.id,
              metadata: {
                reason: accountReason,
                days,
                suspendedUntil: suspendedUntil?.toISOString() ?? null,
                source: "ChatReport",
                reportId: report.id,
                previousSuspendedUntil:
                  target.suspendedUntil?.toISOString() ?? null,
              },
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action:
            input.status === "RESOLVED" ? "REPORT_RESOLVED" : "REPORT_DISMISSED",
          entityType: "ChatReport",
          entityId: report.id,
          metadata: {
            status: input.status,
            category: report.category,
            bookingId: report.bookingId,
            reporterId: report.reporterId,
            reportedUserId: report.reportedUserId,
            strikeId,
            accountAction: input.accountAction,
            suspendDays: input.accountAction === "SUSPEND" ? days : null,
            resolutionNote: input.resolutionNote.trim(),
          },
        },
      });

      return { strikeId };
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  return {
    reportId: report.id,
    status: input.status,
    strikeId: result.strikeId,
    accountAction: input.accountAction,
    message:
      input.status === "RESOLVED"
        ? "Report resolved and recorded."
        : "Report dismissed and recorded.",
  };
}
