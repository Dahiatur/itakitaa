import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

export type DbClient = PrismaClient;

const adminUserListSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isBanned: true,
  suspendedUntil: true,
  createdAt: true,
  tutorProfile: {
    select: {
      slug: true,
      status: true,
      ratingAvg: true,
      ratingCount: true,
      noShowCount: true,
    },
  },
  strikes: {
    where: { isActive: true },
    orderBy: { createdAt: "desc" as const },
    take: 5,
    select: {
      id: true,
      type: true,
      reason: true,
      createdAt: true,
    },
  },
} satisfies Prisma.UserSelect;

export type AdminUserListRow = Prisma.UserGetPayload<{
  select: typeof adminUserListSelect;
}>;

export async function listAdminUsers(
  options: { q?: string } = {},
  client: DbClient = prisma,
  take = 50,
): Promise<AdminUserListRow[]> {
  const q = options.q?.trim() ?? "";

  return client.user.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: [
      { isBanned: "desc" },
      { suspendedUntil: { sort: "desc", nulls: "last" } },
      { createdAt: "desc" },
    ],
    take,
    select: adminUserListSelect,
  });
}

const adminUserDetailSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  university: true,
  department: true,
  year: true,
  emailVerifiedAt: true,
  isBanned: true,
  bannedReason: true,
  suspendedUntil: true,
  suspensionReason: true,
  createdAt: true,
  tutorProfile: {
    select: {
      id: true,
      slug: true,
      status: true,
      bio: true,
      hourlyRate: true,
      ratingAvg: true,
      ratingCount: true,
      sessionsCompleted: true,
      sessionsCancelled: true,
      noShowCount: true,
      approvedAt: true,
      bookings: {
        orderBy: { createdAt: "desc" as const },
        take: 10,
        select: {
          id: true,
          code: true,
          status: true,
          courseName: true,
          startAt: true,
          sessionFee: true,
          student: { select: { name: true } },
          payment: {
            select: {
              status: true,
              amountDue: true,
              refundedAmount: true,
            },
          },
          payout: { select: { status: true, amount: true } },
        },
      },
      payouts: {
        orderBy: { createdAt: "desc" as const },
        take: 10,
        select: {
          id: true,
          amount: true,
          status: true,
          trxId: true,
          paidAt: true,
          createdAt: true,
          booking: { select: { id: true, code: true } },
        },
      },
    },
  },
  strikes: {
    orderBy: { createdAt: "desc" as const },
    take: 50,
    select: {
      id: true,
      type: true,
      reason: true,
      isActive: true,
      expiresAt: true,
      createdAt: true,
      booking: { select: { id: true, code: true } },
      issuedById: true,
    },
  },
  bookingsAsStudent: {
    orderBy: { createdAt: "desc" as const },
    take: 10,
    select: {
      id: true,
      code: true,
      status: true,
      courseName: true,
      startAt: true,
      sessionFee: true,
      tutor: { select: { user: { select: { name: true } } } },
      payment: {
        select: {
          id: true,
          status: true,
          amountDue: true,
          refundedAmount: true,
          tutorPayout: true,
        },
      },
      payout: { select: { status: true, amount: true } },
      dispute: { select: { id: true, status: true } },
    },
  },
  reviewsGiven: {
    orderBy: { createdAt: "desc" as const },
    take: 10,
    select: {
      id: true,
      rating: true,
      comment: true,
      isHidden: true,
      createdAt: true,
      tutor: { select: { user: { select: { name: true } } } },
    },
  },
  reportsMade: {
    orderBy: { createdAt: "desc" as const },
    take: 10,
    select: {
      id: true,
      category: true,
      status: true,
      details: true,
      createdAt: true,
      booking: { select: { id: true, code: true } },
      reportedUser: { select: { id: true, name: true, email: true } },
    },
  },
  reportsAgainst: {
    orderBy: { createdAt: "desc" as const },
    take: 10,
    select: {
      id: true,
      category: true,
      status: true,
      details: true,
      createdAt: true,
      booking: { select: { id: true, code: true } },
      reporter: { select: { id: true, name: true, email: true } },
    },
  },
  flags: {
    orderBy: { createdAt: "desc" as const },
    take: 10,
    select: {
      id: true,
      type: true,
      status: true,
      matchedText: true,
      createdAt: true,
      booking: { select: { id: true, code: true } },
    },
  },
  _count: {
    select: {
      bookingsAsStudent: true,
      strikes: true,
      reviewsGiven: true,
      reportsMade: true,
      reportsAgainst: true,
      flags: true,
    },
  },
} satisfies Prisma.UserSelect;

export type AdminUserDetail = Prisma.UserGetPayload<{
  select: typeof adminUserDetailSelect;
}>;

export async function getAdminUserDetail(
  userId: string,
  client: DbClient = prisma,
): Promise<AdminUserDetail | null> {
  return client.user.findUnique({
    where: { id: userId },
    select: adminUserDetailSelect,
  });
}

const activeStrikeSelect = {
  id: true,
  type: true,
  reason: true,
  createdAt: true,
  expiresAt: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isBanned: true,
      suspendedUntil: true,
    },
  },
  issuedById: true,
} satisfies Prisma.StrikeSelect;

export type ActiveStrikeRow = Prisma.StrikeGetPayload<{
  select: typeof activeStrikeSelect;
}>;

export async function listActiveStrikes(
  client: DbClient = prisma,
  take = 50,
): Promise<ActiveStrikeRow[]> {
  return client.strike.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
    take,
    select: activeStrikeSelect,
  });
}
