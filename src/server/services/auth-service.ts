import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  generateToken,
  hashToken,
  RESET_TOKEN_HOURS,
  tokenExpiry,
  VERIFICATION_TOKEN_HOURS,
} from "@/lib/tokens";
import { suggestUniversityFromEmail } from "@/config/universities";
import type { RegisterInput } from "@/lib/validation/auth";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/email/auth-emails";
import { attachReferral, precheckSignupCode } from "@/server/services/referral-service";

const RESEND_COOLDOWN_MS = 60_000;

async function createVerificationToken(
  userId: string,
): Promise<{ token: string; tokenHash: string }> {
  const token = generateToken();
  const tokenHash = hashToken(token);
  const expiresAt = tokenExpiry(VERIFICATION_TOKEN_HOURS);

  await prisma.$transaction([
    prisma.emailVerificationToken.deleteMany({
      where: { userId, usedAt: null },
    }),
    prisma.emailVerificationToken.create({
      data: { userId, tokenHash, expiresAt },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { verificationSentAt: new Date() },
    }),
  ]);

  return { token, tokenHash };
}

export async function registerUser(input: RegisterInput): Promise<{
  user: { id: string; email: string; name: string; role: string };
  verificationSent: boolean;
}> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new ApiError(
      "EMAIL_IN_USE",
      "An account with that email already exists. Try logging in instead.",
      409,
    );
  }

  const referralCode = input.role === "STUDENT" ? input.referralCode : undefined;
  if (referralCode) {
    await precheckSignupCode({
      code: referralCode,
      email: input.email,
      phone: input.phone,
      role: input.role,
    });
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const university =
    input.role === "TUTOR"
      ? input.university || suggestUniversityFromEmail(input.email) || null
      : input.university || null;

  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        phone: input.phone,
        role: input.role,
        gender: input.gender ?? null,
        university,
        department: input.department || null,
        year: input.year ?? null,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ApiError(
        "EMAIL_IN_USE",
        "An account with that email already exists. Try logging in instead.",
        409,
      );
    }
    throw error;
  }

  if (referralCode) {
    // Checked above; a race (the inviter banned in between) only loses the
    // discount, never the new account.
    await attachReferral(user.id, referralCode).catch((error: unknown) => {
      logger.warn("Could not attach referral at signup", {
        userId: user.id,
        error: String(error),
      });
    });
  }

  let verificationSent = false;
  try {
    const { token, tokenHash } = await createVerificationToken(user.id);
    const url = `${getAppUrl()}/verify-email?token=${encodeURIComponent(token)}`;
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      url,
      userId: user.id,
      tokenHash,
    });
    verificationSent = true;
  } catch (error) {
    logger.error("Could not send verification email", error, {
      userId: user.id,
    });
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    verificationSent,
  };
}

export async function verifyEmailToken(token: string): Promise<string> {
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });

  if (
    !record ||
    record.usedAt ||
    record.expiresAt.getTime() <= Date.now()
  ) {
    throw new ApiError(
      "INVALID_VERIFICATION_TOKEN",
      "That verification link has expired or was already used. Request a fresh one and we'll send it right away.",
      400,
    );
  }

  await prisma.$transaction([
    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: record.user.emailVerifiedAt ?? new Date() },
    }),
  ]);

  return record.user.email;
}

export async function resendVerificationEmail(
  email: string,
): Promise<{ sent: boolean; cooldown: boolean }> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.emailVerifiedAt) {
    return { sent: false, cooldown: false };
  }

  // Claim the send in one statement, so parallel requests get one email.
  const claimed = await prisma.user.updateMany({
    where: {
      id: user.id,
      OR: [
        { verificationSentAt: null },
        { verificationSentAt: { lte: new Date(Date.now() - RESEND_COOLDOWN_MS) } },
      ],
    },
    data: { verificationSentAt: new Date() },
  });
  if (claimed.count === 0) {
    return { sent: false, cooldown: true };
  }

  const { token, tokenHash } = await createVerificationToken(user.id);
  const url = `${getAppUrl()}/verify-email?token=${encodeURIComponent(token)}`;

  try {
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      url,
      userId: user.id,
      tokenHash,
    });
  } catch (error) {
    logger.error("Could not resend verification email", error, {
      userId: user.id,
    });
    throw new ApiError(
      "EMAIL_SEND_FAILED",
      "We couldn't send that email just now. Please try again in a minute.",
      502,
    );
  }

  return { sent: true, cooldown: false };
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return;

  // One reset email a minute per account, whoever asks, so the form can't be
  // used to flood someone's inbox (D096).
  const token = generateToken();
  const tokenHash = hashToken(token);
  const expiresAt = tokenExpiry(RESET_TOKEN_HOURS);

  // One lock per account, so parallel requests can't both pass the cooldown.
  const issued = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`password-reset:${user.id}`}))`;
    const justSent = await tx.passwordResetToken.count({
      where: { userId: user.id, usedAt: null, createdAt: { gt: new Date(Date.now() - RESEND_COOLDOWN_MS) } },
    });
    if (justSent > 0) return false;
    await tx.passwordResetToken.deleteMany({
      where: { userId: user.id, usedAt: null },
    });
    await tx.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });
    return true;
  }, { maxWait: 5_000, timeout: 20_000 });
  if (!issued) return;

  const url = `${getAppUrl()}/reset-password?token=${encodeURIComponent(token)}`;

  try {
    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      url,
      userId: user.id,
      tokenHash,
    });
  } catch (error) {
    logger.error("Could not send password reset email", error, {
      userId: user.id,
    });
  }
}

export async function resetPasswordWithToken(
  token: string,
  password: string,
): Promise<void> {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });

  if (
    !record ||
    record.usedAt ||
    record.expiresAt.getTime() <= Date.now()
  ) {
    throw new ApiError(
      "INVALID_RESET_TOKEN",
      "That reset link has expired or was already used. Request a new one and we'll send it right away.",
      400,
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        sessionInvalidBefore: now,
        failedLoginCount: 0,
        lockedUntil: null,
        totpPendingSecretEnc: null,
      },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: now },
    }),
    prisma.passwordResetToken.deleteMany({
      where: { userId: record.userId, usedAt: null, id: { not: record.id } },
    }),
    // Recovery codes from a two-factor setup that was never confirmed.
    prisma.adminRecoveryCode.deleteMany({
      where: { userId: record.userId, usedAt: null, user: { totpEnabledAt: null } },
    }),
  ]);
}

/**
 * Signed-in password change (D063). Checks the current password, stores the
 * new one, and ends every existing session, this one included, so a stolen
 * session can't outlive the change. The page then sends the person to log in.
 */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user) {
    throw new ApiError("UNAUTHENTICATED", "Please log in to continue.", 401);
  }

  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new ApiError(
      "WRONG_PASSWORD",
      "That isn't your current password. Check it and try again, or use “Forgot password” to get a reset link.",
      400,
    );
  }

  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    throw new ApiError(
      "SAME_PASSWORD",
      "Your new password is the same as the current one. Pick a different one.",
      400,
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        sessionInvalidBefore: now,
        failedLoginCount: 0,
        lockedUntil: null,
        totpPendingSecretEnc: null,
      },
    }),
    // A reset link sent before the change must not undo it.
    prisma.passwordResetToken.deleteMany({
      where: { userId, usedAt: null },
    }),
    prisma.adminRecoveryCode.deleteMany({
      where: { userId, usedAt: null, user: { totpEnabledAt: null } },
    }),
  ]);
}
