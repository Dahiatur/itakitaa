import type { PrismaClient } from "@prisma/client";
import { SETTING_COHORT_MAX_SEATS } from "@/config/cohorts";
import {
  SETTING_COMMISSION_COHORT,
  SETTING_COMMISSION_ONE_ON_ONE,
  SETTING_DEFINITIONS,
  SETTING_HISTORY_LIMIT,
  SETTING_PHONE_VERIFICATION,
  SETTING_REASON_MAX_LENGTH,
  SETTING_REASON_MIN_LENGTH,
  SETTING_SAMPLE_CONTENT,
  getSettingDefinition,
  type SettingDefinition,
  type SettingKey,
} from "@/config/settings";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { isProductionDeployment } from "@/lib/env";

/**
 * Admin-editable platform settings (D049, D059). The code owns each key's
 * default and allowed range; a stored value outside the range is ignored.
 *
 * Writes and money paths (booking, publishing a class, login) read the
 * database directly through `readPlatformSettings`. Pages read the cached
 * copy in `@/server/settings-cache`, which a save clears.
 */

export type DbClient = PrismaClient;

export type PlatformSettings = {
  commissionOneOnOnePercent: number;
  commissionCohortPercent: number;
  cohortMaxSeats: number;
  sampleContent: boolean;
  phoneVerification: boolean;
};

export type SettingValue = number | boolean;

function clampInt(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

/** The stored value if it is valid for the setting, otherwise null. */
export function validStoredValue(
  definition: SettingDefinition,
  value: unknown,
): SettingValue | null {
  if (definition.kind === "int") {
    return clampInt(value, definition.min, definition.max);
  }
  return typeof value === "boolean" ? value : null;
}

export function defaultSettingValue(
  definition: SettingDefinition,
  env: NodeJS.ProcessEnv = process.env,
): SettingValue {
  return definition.kind === "int"
    ? definition.defaultValue
    : definition.defaultValue(env);
}

/** Pure: turn stored rows into the full, validated settings object. */
export function resolvePlatformSettings(
  rows: ReadonlyArray<{ key: string; value: unknown }>,
  env: NodeJS.ProcessEnv = process.env,
): PlatformSettings {
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  const resolve = (key: SettingKey): SettingValue => {
    const definition = getSettingDefinition(key);
    if (!definition) throw new Error(`Unknown setting ${key}`);
    return (
      validStoredValue(definition, stored.get(key)) ??
      defaultSettingValue(definition, env)
    );
  };

  return {
    commissionOneOnOnePercent: resolve(SETTING_COMMISSION_ONE_ON_ONE) as number,
    commissionCohortPercent: resolve(SETTING_COMMISSION_COHORT) as number,
    cohortMaxSeats: resolve(SETTING_COHORT_MAX_SEATS) as number,
    sampleContent: resolve(SETTING_SAMPLE_CONTENT) as boolean,
    phoneVerification: resolve(SETTING_PHONE_VERIFICATION) as boolean,
  };
}

export async function readPlatformSettings(
  client: DbClient = prisma,
): Promise<PlatformSettings> {
  const rows = await client.platformSetting.findMany({
    where: { key: { in: SETTING_DEFINITIONS.map((definition) => definition.key) } },
    select: { key: true, value: true },
  });
  return resolvePlatformSettings(rows);
}

export async function getCohortMaxSeats(
  client: DbClient = prisma,
): Promise<number> {
  return (await readPlatformSettings(client)).cohortMaxSeats;
}

/**
 * Parse what the admin typed into a value for the setting. Throws a
 * field-level error the form can show.
 */
export function parseSettingInput(
  definition: SettingDefinition,
  raw: unknown,
): SettingValue {
  if (definition.kind === "bool") {
    if (typeof raw === "boolean") return raw;
    if (raw === "true" || raw === "on") return true;
    if (raw === "false" || raw === "off") return false;
    throw new ApiError("INVALID_SETTING", "Choose on or off.", 422, {
      value: "Choose on or off.",
    });
  }

  const number =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim() !== ""
        ? Number(raw.trim())
        : Number.NaN;
  const value = clampInt(number, definition.min, definition.max);
  if (value === null) {
    const message = `Choose a whole number from ${definition.min} to ${definition.max}.`;
    throw new ApiError("INVALID_SETTING", message, 422, { value: message });
  }
  return value;
}

export type SettingGuardContext = {
  production: boolean;
  smsProvider: string;
};

/**
 * Rules a value must pass beyond its range. Returns a message the admin can
 * act on, or null when the change is allowed.
 */
export function settingGuardMessage(
  key: SettingKey,
  value: SettingValue,
  context: SettingGuardContext,
): string | null {
  if (
    key === SETTING_PHONE_VERIFICATION &&
    value === true &&
    context.production &&
    (context.smsProvider === "" || context.smsProvider === "console")
  ) {
    return "SMS login codes need a real SMS provider first. Set up the BulkSMSBD account, then try again; otherwise students could not log in.";
  }
  return null;
}

function guardContextFromEnv(env: NodeJS.ProcessEnv = process.env): SettingGuardContext {
  return {
    production: isProductionDeployment(env),
    smsProvider: (env.SMS_PROVIDER || "console").toLowerCase(),
  };
}

async function assertAdmin(adminId: string, client: DbClient) {
  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });
  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "That action is only for the itakitaa team.", 403);
  }
}

export type UpdateSettingResult = {
  key: SettingKey;
  previous: SettingValue;
  next: SettingValue;
  changed: boolean;
};

/**
 * Change one setting. Writes the new value and an audit row with the old
 * value, the new value and the admin's reason, in one transaction.
 */
export async function updatePlatformSetting(
  input: {
    adminId: string;
    key: string;
    value: unknown;
    reason: string;
  },
  options: { client?: DbClient; guard?: SettingGuardContext } = {},
): Promise<UpdateSettingResult> {
  const client = options.client ?? prisma;
  await assertAdmin(input.adminId, client);

  const definition = getSettingDefinition(input.key);
  if (!definition) {
    throw new ApiError("UNKNOWN_SETTING", "That setting doesn't exist.", 404);
  }

  const reason = input.reason.trim();
  if (reason.length < SETTING_REASON_MIN_LENGTH) {
    const message = "Add a short reason so the team knows why this changed.";
    throw new ApiError("INVALID_SETTING", message, 422, { reason: message });
  }
  if (reason.length > SETTING_REASON_MAX_LENGTH) {
    const message = `Please keep the reason under ${SETTING_REASON_MAX_LENGTH} characters.`;
    throw new ApiError("INVALID_SETTING", message, 422, { reason: message });
  }

  const next = parseSettingInput(definition, input.value);
  const guard = settingGuardMessage(
    definition.key,
    next,
    options.guard ?? guardContextFromEnv(),
  );
  if (guard) {
    throw new ApiError("SETTING_BLOCKED", guard, 409, { value: guard });
  }

  const row = await client.platformSetting.findUnique({
    where: { key: definition.key },
    select: { value: true },
  });
  const previous =
    validStoredValue(definition, row?.value) ?? defaultSettingValue(definition);

  if (previous === next) {
    return { key: definition.key, previous, next, changed: false };
  }

  await client.$transaction(async (tx) => {
    await tx.platformSetting.upsert({
      where: { key: definition.key },
      create: { key: definition.key, value: next, updatedById: input.adminId },
      update: { value: next, updatedById: input.adminId },
    });
    await tx.auditLog.create({
      data: {
        actorId: input.adminId,
        action: "SETTING_UPDATED",
        entityType: "PlatformSetting",
        entityId: definition.key,
        metadata: { previous, next, reason },
      },
    });
  });

  return { key: definition.key, previous, next, changed: true };
}

/** Kept for the group-class flow and its tests (D049). */
export async function setCohortMaxSeats(
  adminId: string,
  value: number,
  client: DbClient = prisma,
): Promise<number> {
  const result = await updatePlatformSetting(
    {
      adminId,
      key: SETTING_COHORT_MAX_SEATS,
      value,
      reason: "Changed the group class seat limit",
    },
    { client },
  );
  return result.next as number;
}

export type SettingHistoryEntry = {
  id: string;
  key: string;
  previous: SettingValue | null;
  next: SettingValue | null;
  reason: string | null;
  actorName: string | null;
  createdAt: Date;
};

function asSettingValue(value: unknown): SettingValue | null {
  return typeof value === "number" || typeof value === "boolean" ? value : null;
}

/** Recent changes for every setting, newest first, grouped by key. */
export async function listSettingHistory(
  client: DbClient = prisma,
): Promise<Record<string, SettingHistoryEntry[]>> {
  const keys = SETTING_DEFINITIONS.map((definition) => definition.key);
  const rows = await client.auditLog.findMany({
    where: {
      entityType: "PlatformSetting",
      action: "SETTING_UPDATED",
      entityId: { in: keys },
    },
    orderBy: { createdAt: "desc" },
    take: SETTING_HISTORY_LIMIT * keys.length,
    select: {
      id: true,
      entityId: true,
      metadata: true,
      createdAt: true,
      actor: { select: { name: true } },
    },
  });

  const history: Record<string, SettingHistoryEntry[]> = {};
  for (const row of rows) {
    if (!row.entityId) continue;
    const list = (history[row.entityId] ??= []);
    if (list.length >= SETTING_HISTORY_LIMIT) continue;
    const metadata =
      row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {};
    list.push({
      id: row.id,
      key: row.entityId,
      previous: asSettingValue(metadata.previous),
      next: asSettingValue(metadata.next),
      reason: typeof metadata.reason === "string" ? metadata.reason : null,
      actorName: row.actor?.name ?? null,
      createdAt: row.createdAt,
    });
  }
  return history;
}
