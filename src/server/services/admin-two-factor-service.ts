import { randomInt } from "crypto";
import { DateTime } from "luxon";
import type { Prisma, PrismaClient } from "@prisma/client";
import QRCode from "qrcode";
import { TIMEZONE } from "@/config/booking";
import { ApiError } from "@/lib/api";
import {
  ADMIN_CODE_LOCK_MINUTES,
  ADMIN_CODE_MAX_FAILURES,
  RECOVERY_CODE_ALPHABET,
  RECOVERY_CODE_COUNT,
  formatRecoveryCode,
  looksLikeRecoveryCode,
  normalizeRecoveryCode,
} from "@/lib/admin-session";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { sendEmail } from "@/lib/email/provider";
import { adminSecurityAlertEmail } from "@/lib/email/templates";
import { logger } from "@/lib/logger";
import { formatSecretForTyping, generateTotpSecret, totpUri, verifyTotp } from "@/lib/totp";
import { keyedHash, openSecret, sealSecret } from "@/server/secret-box";

/**
 * Admin two-factor login (D080). Admins confirm every login with a 6-digit
 * code from an authenticator app. Ten one-time recovery codes cover a lost
 * phone, and another admin can reset the setup when both are gone.
 */

type DbClient = PrismaClient;
const TX = { maxWait: 5_000, timeout: 20_000 } as const;

const twoFactorSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  totpSecretEnc: true,
  totpPendingSecretEnc: true,
  totpEnabledAt: true,
  totpLastStep: true,
  totpFailedCount: true,
  totpLockedUntil: true,
} satisfies Prisma.UserSelect;

type TwoFactorUser = Prisma.UserGetPayload<{ select: typeof twoFactorSelect }>;

export type TwoFactorStatus = {
  enabled: boolean;
  enabledAt: Date | null;
  recoveryCodesLeft: number;
  phoneChangePending: boolean;
  pausedUntil: Date | null;
};

export type SetupDetails = {
  secret: string;
  secretForTyping: string;
  qrDataUrl: string;
};

export type LoginCheck = { method: "code" | "recovery" | "setup"; recoveryCodesLeft: number };

const pausedMessage = (until: Date) =>
  `Too many wrong codes, so the code step is paused until ${dhakaTime(until)}. Please wait and try again.`;

function dhakaTime(date: Date): string {
  return DateTime.fromJSDate(date).setZone(TIMEZONE).toFormat("h:mm a");
}

function dhakaDateTime(date: Date): string {
  return DateTime.fromJSDate(date).setZone(TIMEZONE).toFormat("d LLL yyyy, h:mm a");
}

async function loadUser(userId: string, client: DbClient): Promise<TwoFactorUser> {
  const user = await client.user.findUnique({ where: { id: userId }, select: twoFactorSelect });
  if (!user || user.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "That area is only for the itakitaa team.", 403);
  }
  return user;
}

function newRecoveryCodes(): string[] {
  const codes = new Set<string>();
  while (codes.size < RECOVERY_CODE_COUNT) {
    let raw = "";
    for (let i = 0; i < 8; i += 1) raw += RECOVERY_CODE_ALPHABET[randomInt(RECOVERY_CODE_ALPHABET.length)];
    codes.add(raw);
  }
  return [...codes];
}

/** Replaces every unused recovery code. Used ones keep their rows. */
async function replaceRecoveryCodes(tx: Prisma.TransactionClient, userId: string): Promise<string[]> {
  const codes = newRecoveryCodes();
  await tx.adminRecoveryCode.deleteMany({ where: { userId, usedAt: null } });
  await tx.adminRecoveryCode.createMany({
    data: codes.map((code) => ({ userId, codeHash: keyedHash(code) })),
  });
  return codes.map(formatRecoveryCode);
}

async function setupDetails(secret: string, email: string): Promise<SetupDetails> {
  const uri = totpUri({ secret, account: email });
  const qrDataUrl = await QRCode.toDataURL(uri, { margin: 1, width: 240, errorCorrectionLevel: "M" });
  return { secret, secretForTyping: formatSecretForTyping(secret), qrDataUrl };
}

/** Best effort: the alert must never block the action it reports. */
async function sendAlert(user: { email: string; name: string }, headline: string, detail: string) {
  try {
    await sendEmail({
      to: user.email,
      ...adminSecurityAlertEmail({
        name: user.name,
        headline,
        detail,
        whenText: dhakaDateTime(new Date()),
        securityUrl: `${getAppUrl()}/admin/security`,
      }),
    });
  } catch (error) {
    logger.error("Could not send admin security alert", error, { headline });
  }
}

async function audit(
  client: DbClient | Prisma.TransactionClient,
  input: { actorId: string | null; action: string; userId: string; metadata?: Prisma.InputJsonValue },
) {
  await client.auditLog.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      entityType: "User",
      entityId: input.userId,
      metadata: input.metadata ?? {},
    },
  });
}

function assertNotPaused(user: TwoFactorUser, now: Date) {
  if (user.totpLockedUntil && user.totpLockedUntil.getTime() > now.getTime()) {
    throw new ApiError("TWO_FACTOR_PAUSED", pausedMessage(user.totpLockedUntil), 429);
  }
}

/** Counts a wrong code; the fifth in a row pauses the code step. */
async function pauseCodeStep(user: TwoFactorUser, now: Date, client: DbClient): Promise<never> {
  const until = new Date(now.getTime() + ADMIN_CODE_LOCK_MINUTES * 60_000);
  // Only the request that turns the pause on logs it and sends the alert.
  const paused = await client.user.updateMany({
    where: { id: user.id, OR: [{ totpLockedUntil: null }, { totpLockedUntil: { lte: now } }] },
    data: { totpFailedCount: 0, totpLockedUntil: until },
  });
  if (paused.count > 0) {
    await audit(client, {
      actorId: null,
      action: "ADMIN_2FA_PAUSED",
      userId: user.id,
      metadata: { pausedUntil: until.toISOString() },
    });
    await sendAlert(
      user,
      "Too many wrong codes",
      `Someone typed ${ADMIN_CODE_MAX_FAILURES} wrong two-factor codes in a row, so the code step is paused for ${ADMIN_CODE_LOCK_MINUTES} minutes. They already had your password or Google login.`,
    );
  }
  throw new ApiError("TWO_FACTOR_PAUSED", pausedMessage(until), 429);
}

/**
 * Counts this try before the code is checked, so parallel guesses can't get
 * more than the limit between them (D096). A right code resets the count.
 */
async function claimCodeAttempt(user: TwoFactorUser, now: Date, client: DbClient): Promise<number> {
  assertNotPaused(user, now);
  // One statement, so a request that read the account before another one
  // paused it can't slip in another try.
  const rows = await client.$queryRaw<{ totpFailedCount: number }[]>`
    UPDATE "User" SET "totpFailedCount" = "totpFailedCount" + 1, "updatedAt" = ${now}
    WHERE "id" = ${user.id} AND ("totpLockedUntil" IS NULL OR "totpLockedUntil" <= ${now})
    RETURNING "totpFailedCount"`;
  const attempt = rows[0]?.totpFailedCount;
  if (attempt === undefined) {
    const fresh = await loadUser(user.id, client);
    throw new ApiError("TWO_FACTOR_PAUSED", pausedMessage(fresh.totpLockedUntil ?? now), 429);
  }
  if (attempt > ADMIN_CODE_MAX_FAILURES) return pauseCodeStep(user, now, client);
  return attempt;
}

async function recordWrongCode(user: TwoFactorUser, attempt: number, now: Date, client: DbClient): Promise<never> {
  if (attempt >= ADMIN_CODE_MAX_FAILURES) return pauseCodeStep(user, now, client);
  throw new ApiError(
    "CODE_INCORRECT",
    "That code doesn't match. Check the app shows itakitaa and try the newest code.",
    400,
  );
}

async function consumeCode(user: TwoFactorUser, code: string, now: Date, client: DbClient): Promise<void> {
  assertNotPaused(user, now);
  const secret = user.totpSecretEnc ? openSecret(user.totpSecretEnc) : null;
  if (!secret) {
    throw new ApiError("TWO_FACTOR_NOT_SET_UP", "Two-factor login isn't set up on this account yet.", 409);
  }
  const attempt = await claimCodeAttempt(user, now, client);
  const step = verifyTotp(secret, code.trim(), now, user.totpLastStep);
  if (step === null) return recordWrongCode(user, attempt, now, client);

  // Guarded: two requests racing with the same code can't both pass.
  const updated = await client.user.updateMany({
    where: {
      id: user.id,
      OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }],
    },
    data: { totpLastStep: step, totpFailedCount: 0, totpLockedUntil: null },
  });
  if (updated.count === 0) return recordWrongCode(user, attempt, now, client);
}

export async function getTwoFactorStatus(userId: string, client: DbClient = prisma): Promise<TwoFactorStatus> {
  const user = await loadUser(userId, client);
  const recoveryCodesLeft = await client.adminRecoveryCode.count({ where: { userId, usedAt: null } });
  const now = Date.now();
  return {
    enabled: Boolean(user.totpEnabledAt && user.totpSecretEnc),
    enabledAt: user.totpEnabledAt,
    recoveryCodesLeft: user.totpEnabledAt ? recoveryCodesLeft : 0,
    phoneChangePending: Boolean(user.totpEnabledAt && user.totpPendingSecretEnc),
    pausedUntil: user.totpLockedUntil && user.totpLockedUntil.getTime() > now ? user.totpLockedUntil : null,
  };
}

/**
 * First-time setup: the QR code and the recovery codes to save. The secret
 * stays the same on reload, so a half-finished scan still works; recovery
 * codes are made fresh each time (only hashes are kept, so they can't be
 * shown twice) and only start working once setup is confirmed.
 */
export async function startFirstSetup(
  userId: string,
  client: DbClient = prisma,
): Promise<SetupDetails & { recoveryCodes: string[] }> {
  const user = await loadUser(userId, client);
  if (user.totpEnabledAt) {
    throw new ApiError("TWO_FACTOR_ON", "Two-factor login is already on for this account.", 409);
  }
  const existing = user.totpPendingSecretEnc ? openSecret(user.totpPendingSecretEnc) : null;
  const secret = existing ?? generateTotpSecret();
  const recoveryCodes = await client.$transaction(async (tx) => {
    if (!existing) {
      await tx.user.update({ where: { id: user.id }, data: { totpPendingSecretEnc: sealSecret(secret) } });
    }
    return replaceRecoveryCodes(tx, user.id);
  }, TX);
  return { ...(await setupDetails(secret, user.email)), recoveryCodes };
}

/**
 * The second login step for an admin. Accepts a code from the app, a
 * recovery code, or (first time) the code that proves the new setup works.
 */
export async function checkAdminLoginCode(
  userId: string,
  input: { code?: string; recoveryCode?: string },
  now: Date = new Date(),
  client: DbClient = prisma,
): Promise<LoginCheck> {
  const user = await loadUser(userId, client);
  assertNotPaused(user, now);

  if (!user.totpEnabledAt) {
    const pending = user.totpPendingSecretEnc ? openSecret(user.totpPendingSecretEnc) : null;
    if (!pending) {
      throw new ApiError("TWO_FACTOR_NOT_SET_UP", "Please scan the QR code first.", 409);
    }
    const attempt = await claimCodeAttempt(user, now, client);
    const step = verifyTotp(pending, (input.code ?? "").trim(), now);
    if (step === null) return recordWrongCode(user, attempt, now, client);

    await client.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: { id: user.id, totpEnabledAt: null, totpPendingSecretEnc: user.totpPendingSecretEnc },
        data: {
          totpSecretEnc: user.totpPendingSecretEnc,
          totpPendingSecretEnc: null,
          totpEnabledAt: now,
          totpLastStep: step,
          totpFailedCount: 0,
          totpLockedUntil: null,
        },
      });
      if (updated.count === 0) {
        throw new ApiError("STATUS_CHANGED", "Setup changed in another tab. Please reload the page.", 409);
      }
      await audit(tx, { actorId: user.id, action: "ADMIN_2FA_ENABLED", userId: user.id });
    }, TX);
    await sendAlert(user, "Two-factor login is on", "Your admin account now asks for a code from your authenticator app at every login.");
    const left = await client.adminRecoveryCode.count({ where: { userId: user.id, usedAt: null } });
    return { method: "setup", recoveryCodesLeft: left };
  }

  if (input.recoveryCode) {
    const attempt = await claimCodeAttempt(user, now, client);
    if (!looksLikeRecoveryCode(input.recoveryCode)) return recordWrongCode(user, attempt, now, client);
    const codeHash = keyedHash(normalizeRecoveryCode(input.recoveryCode));
    const used = await client.adminRecoveryCode.updateMany({
      where: { userId: user.id, codeHash, usedAt: null },
      data: { usedAt: now },
    });
    if (used.count === 0) return recordWrongCode(user, attempt, now, client);
    await client.user.update({ where: { id: user.id }, data: { totpFailedCount: 0, totpLockedUntil: null } });
    const left = await client.adminRecoveryCode.count({ where: { userId: user.id, usedAt: null } });
    await audit(client, { actorId: user.id, action: "ADMIN_2FA_RECOVERY_USED", userId: user.id, metadata: { codesLeft: left } });
    await sendAlert(user, "A recovery code was used", `Someone logged in to your admin account with a recovery code. ${left} codes are left.`);
    return { method: "recovery", recoveryCodesLeft: left };
  }

  await consumeCode(user, input.code ?? "", now, client);
  const left = await client.adminRecoveryCode.count({ where: { userId: user.id, usedAt: null } });
  return { method: "code", recoveryCodesLeft: left };
}

/** New recovery codes; the old unused ones stop working. Needs a current code. */
export async function regenerateRecoveryCodes(
  userId: string,
  code: string,
  now: Date = new Date(),
  client: DbClient = prisma,
): Promise<{ codes: string[] }> {
  const user = await loadUser(userId, client);
  await consumeCode(user, code, now, client);
  const codes = await client.$transaction(async (tx) => {
    const fresh = await replaceRecoveryCodes(tx, user.id);
    await audit(tx, { actorId: user.id, action: "ADMIN_2FA_RECOVERY_REPLACED", userId: user.id });
    return fresh;
  }, TX);
  await sendAlert(user, "New recovery codes were made", "Your old recovery codes no longer work. Keep the new ones somewhere safe, off your phone.");
  return { codes };
}

/** Step one of moving to a new phone: prove the old one, get a new QR. */
export async function startPhoneChange(
  userId: string,
  code: string,
  now: Date = new Date(),
  client: DbClient = prisma,
): Promise<SetupDetails> {
  const user = await loadUser(userId, client);
  await consumeCode(user, code, now, client);
  const secret = generateTotpSecret();
  await client.user.update({ where: { id: user.id }, data: { totpPendingSecretEnc: sealSecret(secret) } });
  return setupDetails(secret, user.email);
}

/** Step two: a code from the new phone swaps it in. */
export async function confirmPhoneChange(
  userId: string,
  code: string,
  now: Date = new Date(),
  client: DbClient = prisma,
): Promise<{ message: string }> {
  const user = await loadUser(userId, client);
  assertNotPaused(user, now);
  const pending = user.totpPendingSecretEnc ? openSecret(user.totpPendingSecretEnc) : null;
  if (!user.totpEnabledAt || !pending) {
    throw new ApiError("NO_PHONE_CHANGE", "Start the phone change again from the Security page.", 409);
  }
  const attempt = await claimCodeAttempt(user, now, client);
  const step = verifyTotp(pending, code.trim(), now);
  if (step === null) return recordWrongCode(user, attempt, now, client);

  await client.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: user.id, totpPendingSecretEnc: user.totpPendingSecretEnc },
      data: {
        totpSecretEnc: user.totpPendingSecretEnc,
        totpPendingSecretEnc: null,
        totpLastStep: step,
        totpFailedCount: 0,
        totpLockedUntil: null,
      },
    });
    if (updated.count === 0) {
      throw new ApiError("STATUS_CHANGED", "The phone change was replaced in another tab. Please start again.", 409);
    }
    await audit(tx, { actorId: user.id, action: "ADMIN_2FA_PHONE_CHANGED", userId: user.id });
  }, TX);
  await sendAlert(user, "Your authenticator phone changed", "Codes now come from the new phone. The old phone's codes no longer work.");
  return { message: "Done. Codes now come from your new phone." };
}

export async function cancelPhoneChange(userId: string, client: DbClient = prisma): Promise<void> {
  const user = await loadUser(userId, client);
  if (!user.totpEnabledAt) return;
  await client.user.update({ where: { id: user.id }, data: { totpPendingSecretEnc: null } });
}

/** Ends every login of this admin, this one included. */
export async function signOutEverywhere(userId: string, client: DbClient = prisma): Promise<void> {
  const user = await loadUser(userId, client);
  await client.user.update({ where: { id: user.id }, data: { sessionInvalidBefore: new Date() } });
  await audit(client, { actorId: user.id, action: "ADMIN_SIGNED_OUT_EVERYWHERE", userId: user.id });
}

/**
 * Another admin switches off someone's two-factor setup after a lost phone
 * and lost recovery codes. Needs the acting admin's own current code and a
 * reason; signs the account out everywhere so it sets up again at login.
 */
export async function resetTwoFactorFor(
  actorId: string,
  targetId: string,
  input: { code: string; reason: string },
  now: Date = new Date(),
  client: DbClient = prisma,
): Promise<{ message: string }> {
  if (actorId === targetId) {
    throw new ApiError(
      "OWN_ACCOUNT",
      "You can't reset your own two-factor login here. Use Move to a new phone on the Security page.",
      400,
    );
  }
  const actor = await loadUser(actorId, client);
  const target = await client.user.findUnique({ where: { id: targetId }, select: twoFactorSelect });
  if (!target) throw new ApiError("NOT_FOUND", "We couldn't find that account.", 404);
  if (!target.totpEnabledAt && !target.totpPendingSecretEnc) {
    throw new ApiError("TWO_FACTOR_OFF", "This account has no two-factor setup to reset.", 409);
  }

  await consumeCode(actor, input.code, now, client);

  await client.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: {
        totpSecretEnc: null,
        totpPendingSecretEnc: null,
        totpEnabledAt: null,
        totpLastStep: null,
        totpFailedCount: 0,
        totpLockedUntil: null,
        sessionInvalidBefore: now,
      },
    });
    // Unused codes stop working; the rows stay as a record.
    await tx.adminRecoveryCode.updateMany({ where: { userId: target.id, usedAt: null }, data: { usedAt: now } });
    await audit(tx, {
      actorId: actor.id,
      action: "ADMIN_2FA_RESET",
      userId: target.id,
      metadata: { reason: input.reason.trim(), previousEnabledAt: target.totpEnabledAt?.toISOString() ?? null },
    });
  }, TX);

  await sendAlert(target, "Your two-factor login was reset", `${actor.name} reset it. Reason given: ${input.reason.trim()} You'll set up the app again at your next login.`);
  await sendAlert(actor, `You reset two-factor login for ${target.name}`, `They are signed out everywhere and will set up the app again at their next login.`);
  return { message: `${target.name} is signed out and will set up two-factor login again at their next login.` };
}
