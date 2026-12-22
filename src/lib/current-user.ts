import { cache } from "react";
import { getServerSession } from "next-auth";
import type { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { loginCodeRequired } from "@/server/services/phone-verification-service";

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

    if (
      user.sessionInvalidBefore &&
      typeof session.iat === "number" &&
      session.iat * 1000 < user.sessionInvalidBefore.getTime()
    ) {
      return null;
    }

    return user;
  },
);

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
