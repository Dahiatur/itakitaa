import { cache } from "react";
import { getServerSession } from "next-auth";
import type { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { loginCodeRequired } from "@/server/services/phone-verification-service";
import { adminSessionState } from "@/lib/admin-session";

export const currentUserSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  gender: true,
  university: true,
  department: true,
  year: true,
  role: true,
  adminRole: true,
  avatarKey: true,
  emailVerifiedAt: true,
  phoneVerifiedAt: true,
  isBanned: true,
  suspendedUntil: true,
  sessionInvalidBefore: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type CurrentUser = Prisma.UserGetPayload<{
  select: typeof currentUserSelect;
}>;

export const getCurrentUser = cache(
  async (): Promise<CurrentUser | null> => {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return null;

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: currentUserSelect,
    });
    if (!user) return null;

    if (user.isBanned) return null;

    // With login codes on, a student session must have passed the SMS step.
    // Sessions issued before the switch end here, so the student logs in again.
    if ((await loginCodeRequired(user.role)) && !session.phoneCodeVerified) {
      return null;
    }

    if (user.suspendedUntil && user.suspendedUntil.getTime() > Date.now()) {
      return null;
    }

    // Signed out by a password change, reset, ban or suspension. Uses the
    // login time, not the JWT's `iat`: NextAuth re-issues the token on every
    // session read, which would move `iat` past the cutoff (D096).
    if (loggedInBefore(session.authAt, user.sessionInvalidBefore)) return null;

    // Admins (D080): signed in within 12 hours, two-factor code accepted, and
    // not signed out everywhere since. Uses the role in the database, so a
    // newly promoted account logs in again before it can act as an admin.
    if (user.role === "ADMIN") {
      if (adminSessionState({ role: user.role, authAt: session.authAt, adminVerifiedAt: session.adminVerifiedAt }, Date.now()) !== "verified") {
        return null;
      }
    }

    return user;
  },
);

function loggedInBefore(authAt: number | undefined, cutoff: Date | null): boolean {
  return Boolean(cutoff && (typeof authAt !== "number" || authAt < cutoff.getTime()));
}

/**
 * An admin who passed the password or Google step and still owes the
 * two-factor code (D080). Only the code and setup routes use this.
 */
export async function getAdminAwaitingCode(): Promise<CurrentUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: currentUserSelect });
  if (!user || user.role !== "ADMIN" || user.isBanned) return null;
  if (user.suspendedUntil && user.suspendedUntil.getTime() > Date.now()) return null;
  if (loggedInBefore(session.authAt, user.sessionInvalidBefore)) return null;
  const state = adminSessionState(
    { role: session.user.role, authAt: session.authAt, adminVerifiedAt: session.adminVerifiedAt },
    Date.now(),
  );
  return state === "needs-code" ? user : null;
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new ApiError(
      "UNAUTHENTICATED",
      "Please log in to continue.",
      401,
    );
  }
  return user;
}

export async function requireVerifiedUser(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.emailVerifiedAt) {
    throw new ApiError(
      "EMAIL_NOT_VERIFIED",
      "Please verify your email first — it keeps the marketplace safe for everyone.",
      403,
    );
  }
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") {
    throw new ApiError(
      "FORBIDDEN",
      "That area is only for the itakitaa team.",
      403,
    );
  }
  return user;
}
