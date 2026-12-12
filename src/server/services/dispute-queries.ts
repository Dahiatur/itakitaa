import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

export type DbClient = PrismaClient;

const disputeQueueInclude = {
  booking: {
    select: {
      id: true,
      code: true,
      status: true,
      courseName: true,
      startAt: true,
      endAt: true,
      sessionFee: true,
      student: { select: { id: true, name: true, email: true } },
      tutor: {
        select: {
          id: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
      payment: {
        select: { status: true, amountDue: true, tutorPayout: true },
      },
      payout: { select: { id: true, status: true, amount: true } },
      cohortId: true,
    },
  },
  openedBy: {
    select: { id: true, name: true, email: true, role: true },
  },
  statements: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      authorId: true,
      role: true,
      body: true,
      createdAt: true,
      author: { select: { name: true } },
    },
  },
} satisfies Prisma.DisputeInclude;

export type OpenDisputeRow = Prisma.DisputeGetPayload<{
  include: typeof disputeQueueInclude;
}>;

export async function listOpenDisputes(
  client: DbClient = prisma,
): Promise<OpenDisputeRow[]> {
  return client.dispute.findMany({
    where: { status: "OPEN" },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: disputeQueueInclude,
  });
}

export async function getDisputeById(
  disputeId: string,
  client: DbClient = prisma,
): Promise<OpenDisputeRow | null> {
  return client.dispute.findUnique({
    where: { id: disputeId },
    include: disputeQueueInclude,
  });
}
