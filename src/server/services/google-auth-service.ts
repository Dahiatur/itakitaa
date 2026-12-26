import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { Prisma, type PrismaClient } from "@prisma/client";
import { suggestUniversityFromEmail } from "@/config/universities";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import {
  decideGoogleSignIn,
  type GoogleIdentity,
  type GoogleRejectReason,
} from "@/lib/google-auth";
import type { GoogleSignupInput } from "@/lib/validation/auth";

type DbClient = PrismaClient;

const candidateSelect = {
  id: true,
  googleId: true,
  emailVerifiedAt: true,
  isBanned: true,
  suspendedUntil: true,
} satisfies Prisma.UserSelect;

/** A password nobody knows, for accounts that only sign in with Google. */
async function unusablePasswordHash(): Promise<string> {
  return bcrypt.hash(randomBytes(32).toString("hex"), 10);
}

export type GoogleSignInResult =
  | { ok: true; userId: string | null }
  | { ok: false; reason: GoogleRejectReason };

/**
 * Runs when Google sends the person back. Links an existing account by email
 * when needed. `userId: null` means there is no account yet, so the person is
 * asked to finish signing up.
 */
export async function resolveGoogleSignIn(
  identity: GoogleIdentity,
  options: { now?: Date; client?: DbClient } = {},
): Promise<GoogleSignInResult> {
  const now = options.now ?? new Date();
  const client = options.client ?? prisma;

  const [byGoogleId, byEmail] = await Promise.all([
    client.user.findUnique({
      where: { googleId: identity.sub },
      select: candidateSelect,
    }),
    client.user.findUnique({
      where: { email: identity.email },
      select: candidateSelect,
    }),
  ]);

  const decision = decideGoogleSignIn(identity, byGoogleId, byEmail, now);

  switch (decision.kind) {
    case "reject":
      return { ok: false, reason: decision.reason };
    case "signup":
      return { ok: true, userId: null };
    case "signIn":
      return { ok: true, userId: decision.userId };
    case "link": {
      const data: Prisma.UserUpdateManyMutationInput = { googleId: identity.sub };
      if (decision.claimUnverified) {
        data.emailVerifiedAt = now;
        data.passwordHash = await unusablePasswordHash();
        data.sessionInvalidBefore = now;
        data.failedLoginCount = 0;
        data.lockedUntil = null;
        data.totpPendingSecretEnc = null;
        // Whoever registered proved the number, not this person. The number
        // stays: login codes need one and there is no way to add it later.
        data.phoneVerifiedAt = null;
      }
      const linked = await client.user.updateMany({
        where: { id: decision.userId, googleId: null },
        data,
      });
      if (linked.count === 0) {
        return { ok: false, reason: "GoogleMismatch" };
      }
      if (decision.claimUnverified) {
        await client.adminRecoveryCode.deleteMany({
          where: { userId: decision.userId, usedAt: null, user: { totpEnabledAt: null } },
        });
      }
      return { ok: true, userId: decision.userId };
    }
  }
}

export async function findUserByGoogleId(
  googleId: string,
  client: DbClient = prisma,
) {
  return client.user.findUnique({
    where: { googleId },
    select: { id: true, role: true },
  });
}

/** Creates the account for someone who started signing up with Google. */
export async function completeGoogleSignup(
  identity: Pick<GoogleIdentity, "sub" | "email">,
  input: GoogleSignupInput,
  options: { now?: Date; client?: DbClient } = {},
): Promise<{ id: string; role: string }> {
  const now = options.now ?? new Date();
  const client = options.client ?? prisma;

  const university =
    input.role === "TUTOR" ? suggestUniversityFromEmail(identity.email) || null : null;

  try {
    return await client.user.create({
      data: {
        email: identity.email,
        googleId: identity.sub,
        passwordHash: await unusablePasswordHash(),
        emailVerifiedAt: now,
        name: input.name,
        phone: input.phone,
        role: input.role,
        gender: input.role === "TUTOR" ? (input.gender ?? null) : null,
        university,
        department: input.role === "TUTOR" ? input.department || null : null,
        year: input.role === "TUTOR" ? (input.year ?? null) : null,
      },
      select: { id: true, role: true },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ApiError(
        "EMAIL_IN_USE",
        "There's already an account for this Google email. Please continue with Google again to log in.",
        409,
      );
    }
    throw error;
  }
}
