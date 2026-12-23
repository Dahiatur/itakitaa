import { tutorProfileSchema } from "@/lib/validation/tutor";
import { Prisma, type PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  changeListText,
  parseChangeItems,
  type TutorChangeItem,
  type TutorChangeRequestInput,
} from "@/lib/tutor-changes";
import { sendTutorChangesAskedEmail } from "@/lib/email/tutor-emails";

/**
 * "Ask for changes" (D091). A live tutor stays live while they fix things; a
 * tutor in first review goes back to them. The request stays open until a fix
 * is accepted (live) or they submit again (first review).
 */

const TX = { maxWait: 5_000, timeout: 20_000 };

export type OpenChangeRequest = {
  id: string;
  items: TutorChangeItem[];
  message: string | null;
  createdAt: Date;
};

export async function getOpenChangeRequest(
  tutorId: string,
  client: PrismaClient = prisma,
): Promise<OpenChangeRequest | null> {
  const row = await client.tutorChangeRequest.findFirst({
    where: { tutorId, resolvedAt: null },
  });
  if (!row) return null;
  return { id: row.id, items: parseChangeItems(row.items), message: row.message, createdAt: row.createdAt };
}

/** Serialises asking against a tutor sending changes at the same moment. */
export async function lockTutorProfile(tx: Prisma.TransactionClient, tutorId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "TutorProfile" WHERE "id" = ${tutorId} FOR UPDATE`;
}

export async function resolveChangeRequest(tx: Prisma.TransactionClient, tutorId: string): Promise<void> {
  await tx.tutorChangeRequest.updateMany({
    where: { tutorId, resolvedAt: null },
    data: { resolvedAt: new Date(), resolution: "ANSWERED" },
  });
}

function movedOn(message: string): ApiError {
  return new ApiError("STATUS_CHANGED", message, 409);
}

export async function requestTutorChanges(
  adminId: string,
  tutorId: string,
  input: TutorChangeRequestInput,
  client: PrismaClient = prisma,
): Promise<{ tutorId: string; name: string; live: boolean }> {
  const found = await client.tutorProfile.findUnique({
    where: { id: tutorId },
    select: { user: { select: { name: true, email: true } } },
  });
  if (!found) throw new ApiError("TUTOR_NOT_FOUND", "We couldn't find that tutor profile.", 404);
  const message = input.message?.trim() || null;

  const live = await client.$transaction(async (tx) => {
    await lockTutorProfile(tx, tutorId);
    const profile = await tx.tutorProfile.findUniqueOrThrow({
      where: { id: tutorId },
      select: { status: true, edits: { where: { status: "PENDING" }, select: { id: true, data: true } } },
    });

    if (profile.status === "PENDING_REVIEW") {
      await tx.tutorProfile.update({
        where: { id: tutorId },
        data: {
          status: "REJECTED",
          rejectionReason: changeListText(input.items, message),
          approvedAt: null,
          approvedById: null,
        },
      });
    } else if (profile.status !== "APPROVED") {
      throw movedOn("This tutor's status changed. Refresh the page to see it.");
    } else if (profile.edits.some((edit) => tutorProfileSchema.safeParse(edit.data).success)) {
      throw movedOn("The tutor just sent a change. Refresh and answer it there.");
    } else {
      // A waiting change that can't be read has no review panel, so asking replaces it.
      await tx.tutorProfileEdit.updateMany({
        where: { tutorId, status: "PENDING" },
        data: { status: "REPLACED" },
      });
    }

    const replaced = await tx.tutorChangeRequest.updateMany({
      where: { tutorId, resolvedAt: null },
      data: { resolvedAt: new Date(), resolution: "REPLACED" },
    });
    await tx.tutorChangeRequest.create({
      data: { tutorId, items: input.items, message, createdById: adminId },
    });
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        // First reviews keep the action name the audit trail already uses.
        action: profile.status === "APPROVED" ? "TUTOR_CHANGES_REQUESTED" : "TUTOR_REJECTED",
        entityType: "TutorProfile",
        entityId: tutorId,
        metadata: { tutorEmail: found.user.email, items: input.items, message, replaced: replaced.count },
      },
    });
    return profile.status === "APPROVED";
  }, TX);

  try {
    await sendTutorChangesAskedEmail({
      to: found.user.email,
      name: found.user.name,
      items: input.items,
      message,
      live,
      url: `${getAppUrl()}/tutor/profile`,
    });
  } catch (error) {
    logger.error("Could not send change request email", error, { tutorId });
  }

  return { tutorId, name: found.user.name, live };
}

/** Takes back an open request to a live tutor. */
export async function cancelTutorChangeRequest(
  adminId: string,
  tutorId: string,
  client: PrismaClient = prisma,
): Promise<void> {
  await client.$transaction(async (tx) => {
    await lockTutorProfile(tx, tutorId);
    const cancelled = await tx.tutorChangeRequest.updateMany({
      where: { tutorId, resolvedAt: null, tutor: { status: "APPROVED" } },
      data: { resolvedAt: new Date(), resolution: "CANCELLED" },
    });
    if (cancelled.count === 0) throw movedOn("There's no open request to cancel. Refresh the page.");
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "TUTOR_CHANGES_CANCELLED",
        entityType: "TutorProfile",
        entityId: tutorId,
        metadata: {},
      },
    });
  }, TX);
}
