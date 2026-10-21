import type { PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";

export type DbClient = PrismaClient;

/**
 * Re-checks the account at the moment of a protected action. Middleware and
 * `getCurrentUser` cover pages and routes; this guard keeps services safe too,
 * so a banned or suspended account can never slip through a direct call.
 */
export async function assertAccountActive(
  userId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<void> {
  const now = options.now ?? new Date();
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { isBanned: true, suspendedUntil: true },
  });

  if (!user) {
    throw new ApiError(
      "UNAUTHENTICATED",
      "Please log in again to continue.",
      401,
    );
  }

  if (
    user.isBanned ||
    (user.suspendedUntil && user.suspendedUntil.getTime() > now.getTime())
  ) {
    throw new ApiError(
      "ACCOUNT_RESTRICTED",
      "This account can't do that right now. Please contact support and we'll sort it out together.",
      403,
    );
  }
}
