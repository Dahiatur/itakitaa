import type { PrismaClient } from "@prisma/client";
import { COHORT_RULES, SETTING_COHORT_MAX_SEATS } from "@/config/cohorts";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";

/**
 * Admin-editable platform settings (D049). The code owns each key's default
 * and allowed range; a stored value outside the range is ignored.
 */

export type DbClient = PrismaClient;

function clampInt(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

export async function getCohortMaxSeats(
  client: DbClient = prisma,
): Promise<number> {
  const row = await client.platformSetting.findUnique({
    where: { key: SETTING_COHORT_MAX_SEATS },
    select: { value: true },
  });
  return (
    clampInt(
      row?.value,
      COHORT_RULES.maxSeatsFloor,
      COHORT_RULES.maxSeatsCeiling,
    ) ?? COHORT_RULES.defaultMaxSeats
  );
}

export async function setCohortMaxSeats(
  adminId: string,
  value: number,
  client: DbClient = prisma,
): Promise<number> {
  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });
  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "That action is only for the itakitaa team.", 403);
  }

  const next = clampInt(
    value,
    COHORT_RULES.maxSeatsFloor,
    COHORT_RULES.maxSeatsCeiling,
  );
  if (next === null) {
    const message = `Choose a whole number from ${COHORT_RULES.maxSeatsFloor} to ${COHORT_RULES.maxSeatsCeiling}.`;
    throw new ApiError("INVALID_SETTING", message, 422, { maxSeats: message });
  }

  const previous = await getCohortMaxSeats(client);

  await client.$transaction(async (tx) => {
    await tx.platformSetting.upsert({
      where: { key: SETTING_COHORT_MAX_SEATS },
      create: { key: SETTING_COHORT_MAX_SEATS, value: next, updatedById: adminId },
      update: { value: next, updatedById: adminId },
    });
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "SETTING_UPDATED",
        entityType: "PlatformSetting",
        entityId: SETTING_COHORT_MAX_SEATS,
        metadata: { previous, next },
      },
    });
  });

  return next;
}
