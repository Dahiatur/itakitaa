import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { DbClient } from "@/server/services/chat-service";

const flagQueueSelect = {
  id: true,
  type: true,
  matchedText: true,
  status: true,
  createdAt: true,
  resolvedAt: true,
  resolutionNote: true,
  message: {
    select: { id: true, content: true, createdAt: true },
  },
  booking: { select: { id: true, code: true, status: true } },
  sender: { select: { id: true, name: true, email: true, role: true } },
} satisfies Prisma.FraudFlagSelect;

export type AdminFlagRow = Prisma.FraudFlagGetPayload<{
  select: typeof flagQueueSelect;
}>;

export async function listOpenFlags(
  client: DbClient = prisma,
  take = 100,
): Promise<AdminFlagRow[]> {
  return client.fraudFlag.findMany({
    where: { status: "OPEN" },
    select: flagQueueSelect,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take,
  });
}

export async function listRecentResolvedFlags(
  client: DbClient = prisma,
  take = 20,
): Promise<AdminFlagRow[]> {
  return client.fraudFlag.findMany({
    where: { status: { in: ["RESOLVED", "DISMISSED"] } },
    select: flagQueueSelect,
    orderBy: { resolvedAt: "desc" },
    take,
  });
}

const reportQueueSelect = {
  id: true,
  category: true,
  details: true,
  status: true,
  createdAt: true,
  resolvedAt: true,
  resolutionNote: true,
  booking: {
    select: {
      id: true,
      code: true,
      status: true,
      startAt: true,
      courseName: true,
      student: { select: { id: true, name: true } },
      tutor: {
        select: { user: { select: { id: true, name: true } } },
      },
    },
  },
  reporter: { select: { id: true, name: true, email: true, role: true } },
  reportedUser: { select: { id: true, name: true, email: true, role: true } },
} satisfies Prisma.ChatReportSelect;

export type AdminReportRow = Prisma.ChatReportGetPayload<{
  select: typeof reportQueueSelect;
}>;

export async function listOpenReports(
  client: DbClient = prisma,
  take = 100,
): Promise<AdminReportRow[]> {
  return client.chatReport.findMany({
    where: { status: { in: ["OPEN", "REVIEWING"] } },
    select: reportQueueSelect,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take,
  });
}

export async function listRecentResolvedReports(
  client: DbClient = prisma,
  take = 20,
): Promise<AdminReportRow[]> {
  return client.chatReport.findMany({
    where: { status: { in: ["RESOLVED", "DISMISSED"] } },
    select: reportQueueSelect,
    orderBy: { resolvedAt: "desc" },
    take,
  });
}
