import type { PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getPhoneVerificationMode } from "@/lib/env";
import {
  PHONE_CODE_DAILY_LIMIT,
  PHONE_CODE_MAX_ATTEMPTS,
  generatePhoneCode,
  hashPhoneCode,
  isPhoneCodeCoolingDown,
  maskPhone,
  phoneCodeExpiry,
  phoneCodeMatches,
  phoneCodeText,
} from "@/lib/phone-verification";
import { sendSms } from "@/lib/sms/provider";
import { getPlatformSettings } from "@/server/settings-cache";

type DbClient = PrismaClient;

/**
 * Only students get an SMS step; tutors and admins log in as before. Pure:
 * `phoneVerificationOn` defaults to the PHONE_VERIFICATION environment value.
 */
export function isLoginCodeRequired(
  role: string,
  phoneVerificationOn: boolean = getPhoneVerificationMode() === "signup_and_login",
): boolean {
  return role === "STUDENT" && phoneVerificationOn;
}

/**
 * The live check. The admin settings centre can switch SMS login codes on or
 * off (D059); the environment value is only the default.
 */
export async function loginCodeRequired(role: string): Promise<boolean> {
  if (role !== "STUDENT") return false;
  const settings = await getPlatformSettings();
  return isLoginCodeRequired(role, settings.phoneVerification);
}

export type SendPhoneCodeResult = {
  sent: boolean;
  cooldown: boolean;
  maskedPhone: string | null;
};

export async function sendPhoneCode(
  userId: string,
  options: {
    now?: Date;
    client?: DbClient;
    send?: typeof sendSms;
    generate?: () => string;
  } = {},
): Promise<SendPhoneCodeResult> {
  const now = options.now ?? new Date();
  const client = options.client ?? prisma;

  const user = await client.user.findUnique({
    where: { id: userId },
    select: { id: true, phone: true, phoneVerifiedAt: true },
  });
  if (!user) {
    throw new ApiError("UNAUTHENTICATED", "Please log in to continue.", 401);
  }
  if (!user.phone) {
    throw new ApiError(
      "PHONE_MISSING",
      "There's no phone number on your account. Please contact support so we can add it.",
      422,
    );
  }

  const maskedPhone = maskPhone(user.phone);

  const code = (options.generate ?? generatePhoneCode)();
  const phone = user.phone;

  // One lock per phone number, so parallel requests (or several accounts using
  // one number) can't send more texts than the limits allow (D096).
  const coolingDown = await client.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${phone}))`;
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const recent = await tx.phoneVerificationCode.findMany({
      where: { userId, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true, usedAt: true },
    });

    const pending = recent[0] && !recent[0].usedAt ? recent[0] : null;
    if (isPhoneCodeCoolingDown(pending?.createdAt ?? null, now)) return true;

    const sentToNumber = await tx.phoneVerificationCode.count({
      where: { phone, createdAt: { gte: since } },
    });
    // Someone who has proved the number is theirs is only held to their own
    // count, so another account on it can't lock them out of logging in.
    const used = user.phoneVerifiedAt ? recent.length : Math.max(recent.length, sentToNumber);
    if (used >= PHONE_CODE_DAILY_LIMIT) {
      throw new ApiError(
        "RATE_LIMITED",
        "We've sent several codes today. Please try again tomorrow, or contact support if the SMS isn't arriving.",
        429,
      );
    }

    await tx.phoneVerificationCode.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: now },
    });
    await tx.phoneVerificationCode.create({
      data: {
        userId,
        phone,
        codeHash: hashPhoneCode(userId, code),
        expiresAt: phoneCodeExpiry(now),
        createdAt: now,
      },
    });
    return false;
  }, { maxWait: 5_000, timeout: 20_000 });
  if (coolingDown) return { sent: false, cooldown: true, maskedPhone };

  await (options.send ?? sendSms)({ to: user.phone, text: phoneCodeText(code) });

  return { sent: true, cooldown: false, maskedPhone };
}

export async function verifyPhoneCode(
  userId: string,
  code: string,
  options: { now?: Date; client?: DbClient } = {},
): Promise<{ verified: true }> {
  const now = options.now ?? new Date();
  const client = options.client ?? prisma;

  const user = await client.user.findUnique({
    where: { id: userId },
    select: { phone: true, phoneVerifiedAt: true },
  });
  if (!user) {
    throw new ApiError("UNAUTHENTICATED", "Please log in to continue.", 401);
  }

  const latest = await client.phoneVerificationCode.findFirst({
    where: { userId, usedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (
    !latest ||
    latest.expiresAt.getTime() <= now.getTime() ||
    latest.phone !== user.phone
  ) {
    throw new ApiError(
      "CODE_EXPIRED",
      "That code has expired. Please ask for a new one.",
      410,
    );
  }

  // Take one of the tries before comparing, so parallel guesses can't get
  // more than the limit between them (D096).
  const counted = await client.phoneVerificationCode.updateMany({
    where: { id: latest.id, usedAt: null, attempts: { lt: PHONE_CODE_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) {
    throw new ApiError(
      "TOO_MANY_ATTEMPTS",
      "Too many wrong tries for this code. Please ask for a new one.",
      429,
    );
  }

  if (!phoneCodeMatches(userId, code, latest.codeHash)) {
    throw new ApiError(
      "CODE_INCORRECT",
      "That code doesn't match. Check the SMS and try again.",
      422,
    );
  }

  await client.$transaction(async (tx) => {
    const claim = await tx.phoneVerificationCode.updateMany({
      where: { id: latest.id, usedAt: null },
      data: { usedAt: now },
    });
    if (claim.count === 0) {
      throw new ApiError(
        "CODE_EXPIRED",
        "That code was already used. Please ask for a new one.",
        410,
      );
    }
    // The first code ever entered is the signup confirmation of the phone.
    if (!user.phoneVerifiedAt) {
      await tx.user.update({
        where: { id: userId },
        data: { phoneVerifiedAt: now },
      });
    }
  });

  return { verified: true };
}
