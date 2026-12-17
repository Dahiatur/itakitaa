import type { PrismaClient } from "@prisma/client";
import { SETTING_COHORT_MAX_SEATS } from "@/config/cohorts";
import {
  DESIGN_KEYS,
  type DesignField,
  SETTING_COMMISSION_COHORT,
  SETTING_COMMISSION_ONE_ON_ONE,
  SETTING_DEFINITIONS,
  SETTING_HISTORY_LIMIT,
  SETTING_PHONE_VERIFICATION,
  SETTING_REFERRALS_ON,
  SETTING_REFERRAL_FRIEND_DISCOUNT,
  SETTING_REFERRAL_REWARD,
  SETTING_REASON_MAX_LENGTH,
  SETTING_REASON_MIN_LENGTH,
  SETTING_SAMPLE_CONTENT,
  SETTING_SMS_REMINDERS,
  definitionsForPage,
  getSettingDefinition,
  type SettingDefinition,
  type SettingKey,
} from "@/config/settings";
import { ApiError } from "@/lib/api";
import { AA, INK, WHITE, contrast, normalizeHex } from "@/lib/color";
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

export type DesignSettings = {
  brandColor: string;
  highlightColor: string;
  bandColor: string;
  cornerStyle: "sharp" | "soft" | "round";
  announcementOn: boolean;
  announcementText: string;
  announcementLink: string;
  announcementTone: "brand" | "ink" | "highlight";
  heroHeadline: string;
  heroHighlight: string;
  heroSubheading: string;
  homeClasses: boolean;
  homeCourses: boolean;
  homeReviews: boolean;
  homeHowItWorks: boolean;
  homeMoneySafety: boolean;
  homeParents: boolean;
  homeTutorCta: boolean;
  homeFaq: boolean;
  homeLastCall: boolean;
};

export type PlatformSettings = {
  commissionOneOnOnePercent: number;
  commissionCohortPercent: number;
  cohortMaxSeats: number;
  sampleContent: boolean;
  phoneVerification: boolean;
  smsReminders: boolean;
  referralsOn: boolean;
  referralFriendDiscount: number;
  referralReward: number;
  design: DesignSettings;
};

export type SettingValue = number | boolean | string;

/** A site path ("/classes", not "//evil") or an https URL. */
export function isSafeLink(value: string): boolean {
  if (value === "") return true;
  if (/^\/(?!\/)[^\s]*$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !/\s/.test(value);
  } catch {
    return false;
  }
}

function cleanText(value: string): string {
  // One line, no control characters.
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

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
  switch (definition.kind) {
    case "int":
      return clampInt(value, definition.min, definition.max);
    case "bool":
      return typeof value === "boolean" ? value : null;
    case "color":
      return normalizeHex(value);
    case "choice":
      return typeof value === "string" &&
        definition.options.some((option) => option.value === value)
        ? value
        : null;
    case "text":
      if (typeof value !== "string") return null;
      if (value.length > definition.maxLength || cleanText(value) !== value) return null;
      if (definition.format === "link" && !isSafeLink(value)) return null;
      return value;
  }
}

export function defaultSettingValue(
  definition: SettingDefinition,
  env: NodeJS.ProcessEnv = process.env,
): SettingValue {
  return definition.kind === "bool"
    ? definition.defaultValue(env)
    : definition.defaultValue;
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
    smsReminders: resolve(SETTING_SMS_REMINDERS) as boolean,
    referralsOn: resolve(SETTING_REFERRALS_ON) as boolean,
    referralFriendDiscount: resolve(SETTING_REFERRAL_FRIEND_DISCOUNT) as number,
    referralReward: resolve(SETTING_REFERRAL_REWARD) as number,
    design: Object.fromEntries(
      (Object.keys(DESIGN_KEYS) as DesignField[]).map((field) => [
        field,
        resolve(DESIGN_KEYS[field]),
      ]),
    ) as DesignSettings,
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
  const fail = (message: string): never => {
    throw new ApiError("INVALID_SETTING", message, 422, { value: message });
  };

  switch (definition.kind) {
    case "bool":
      if (typeof raw === "boolean") return raw;
      if (raw === "true" || raw === "on") return true;
      if (raw === "false" || raw === "off") return false;
      return fail("Choose on or off.");
    case "int": {
      const number =
        typeof raw === "number"
          ? raw
          : typeof raw === "string" && raw.trim() !== ""
            ? Number(raw.trim())
            : Number.NaN;
      const value = clampInt(number, definition.min, definition.max);
      if (value === null) {
        return fail(`Choose a whole number from ${definition.min} to ${definition.max}.`);
      }
      return value;
    }
    case "color":
      return normalizeHex(raw) ?? fail("Use a colour code like #2337C6.");
    case "choice":
      return typeof raw === "string" &&
        definition.options.some((option) => option.value === raw)
        ? raw
        : fail(`Choose one of: ${definition.options.map((o) => o.label).join(", ")}.`);
    case "text": {
      if (typeof raw !== "string") return fail("Enter some text, or leave it empty.");
      const value = cleanText(raw);
      if (value.length > definition.maxLength) {
        return fail(`Keep it under ${definition.maxLength} characters.`);
      }
      if (definition.format === "link" && !isSafeLink(value)) {
        return fail("Use a page on the site such as /classes, or a full https:// link.");
      }
      return value;
    }
  }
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
  if (
    key === SETTING_SMS_REMINDERS &&
    value === true &&
    context.production &&
    (context.smsProvider === "" || context.smsProvider === "console")
  ) {
    return "SMS reminders need a real SMS provider first. Set up the BulkSMSBD account, then turn this on.";
  }
  if (typeof value === "string") {
    if (key === DESIGN_KEYS.brandColor && contrast(value, WHITE) < AA) {
      return `That brand colour is too light: white button text on it would be hard to read (${contrast(value, WHITE).toFixed(1)}:1, needs ${AA}:1). Pick a darker shade.`;
    }
    if (key === DESIGN_KEYS.bandColor && contrast(value, WHITE) < AA) {
      return `That band colour is too light for white text (${contrast(value, WHITE).toFixed(1)}:1, needs ${AA}:1). Pick a darker shade.`;
    }
    if (key === DESIGN_KEYS.highlightColor && contrast(value, INK) < AA) {
      return `That highlighter colour is too dark: text on it would be hard to read (${contrast(value, INK).toFixed(1)}:1, needs ${AA}:1). Pick a lighter shade.`;
    }
  }
  return null;
}

/** Rules that depend on more than one setting, checked on the merged result. */
export function crossSettingGuardMessage(design: DesignSettings): string | null {
  if (design.announcementOn && design.announcementText === "") {
    return "Write the announcement message before turning the bar on.";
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

function checkReason(raw: string): string {
  const reason = raw.trim();
  if (reason.length < SETTING_REASON_MIN_LENGTH) {
    const message = "Add a short reason so the team knows why this changed.";
    throw new ApiError("INVALID_SETTING", message, 422, { reason: message });
  }
  if (reason.length > SETTING_REASON_MAX_LENGTH) {
    const message = `Please keep the reason under ${SETTING_REASON_MAX_LENGTH} characters.`;
    throw new ApiError("INVALID_SETTING", message, 422, { reason: message });
  }
  return reason;
}

/**
 * Change several settings at once (the Design page saves a whole theme).
 * Every value is checked first; then the changed ones are written together
 * with one audit row each, in one transaction. Nothing is written if any
 * value fails.
 */
export async function updatePlatformSettings(
  input: {
    adminId: string;
    values: Record<string, unknown>;
    reason: string;
    /** Only keys on this admin page may be changed. */
    page?: "settings" | "design";
  },
  options: { client?: DbClient; guard?: SettingGuardContext } = {},
): Promise<UpdateSettingResult[]> {
  const client = options.client ?? prisma;
  await assertAdmin(input.adminId, client);
  const reason = checkReason(input.reason);
  const guardContext = options.guard ?? guardContextFromEnv();
  const allowed = input.page
    ? new Set(definitionsForPage(input.page).map((definition) => definition.key))
    : null;

  const parsed: Array<{ definition: SettingDefinition; next: SettingValue }> = [];
  for (const [key, raw] of Object.entries(input.values)) {
    const definition = getSettingDefinition(key);
    if (!definition || (allowed && !allowed.has(definition.key))) {
      throw new ApiError("UNKNOWN_SETTING", "That setting doesn't exist.", 404);
    }
    let next: SettingValue;
    try {
      next = parseSettingInput(definition, raw);
    } catch (error) {
      if (error instanceof ApiError) {
        const message = `${definition.label}: ${error.message}`;
        throw new ApiError(error.code, message, error.status, { [key]: error.message, value: message });
      }
      throw error;
    }
    const guard = settingGuardMessage(definition.key, next, guardContext);
    if (guard) {
      throw new ApiError("SETTING_BLOCKED", guard, 409, { [key]: guard, value: guard });
    }
    parsed.push({ definition, next });
  }
  if (parsed.length === 0) return [];

  const rows = await client.platformSetting.findMany({
    where: { key: { in: SETTING_DEFINITIONS.map((definition) => definition.key) } },
    select: { key: true, value: true },
  });
  const stored = new Map(rows.map((row) => [row.key, row.value]));

  const results: UpdateSettingResult[] = parsed.map(({ definition, next }) => {
    const previous =
      validStoredValue(definition, stored.get(definition.key)) ??
      defaultSettingValue(definition);
    return { key: definition.key, previous, next, changed: previous !== next };
  });

  // Cross-field rules run on what the settings will be after the save.
  const merged = resolvePlatformSettings([
    ...rows.filter((row) => !results.some((result) => result.key === row.key)),
    ...results.map((result) => ({ key: result.key, value: result.next })),
  ]);
  const cross = crossSettingGuardMessage(merged.design);
  if (cross) throw new ApiError("SETTING_BLOCKED", cross, 409, { value: cross });

  const changed = results.filter((result) => result.changed);
  if (changed.length === 0) return results;

  await client.$transaction(async (tx) => {
    for (const result of changed) {
      await tx.platformSetting.upsert({
        where: { key: result.key },
        create: { key: result.key, value: result.next, updatedById: input.adminId },
        update: { value: result.next, updatedById: input.adminId },
      });
      await tx.auditLog.create({
        data: {
          actorId: input.adminId,
          action: "SETTING_UPDATED",
          entityType: "PlatformSetting",
          entityId: result.key,
          metadata: { previous: result.previous, next: result.next, reason },
        },
      });
    }
  });

  return results;
}

/** Change one setting (the settings centre). */
export async function updatePlatformSetting(
  input: { adminId: string; key: string; value: unknown; reason: string },
  options: { client?: DbClient; guard?: SettingGuardContext } = {},
): Promise<UpdateSettingResult> {
  const definition = getSettingDefinition(input.key);
  if (!definition) {
    await assertAdmin(input.adminId, options.client ?? prisma);
    throw new ApiError("UNKNOWN_SETTING", "That setting doesn't exist.", 404);
  }
  const [result] = await updatePlatformSettings(
    { adminId: input.adminId, values: { [input.key]: input.value }, reason: input.reason },
    options,
  );
  return result;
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
