import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { repeatFlagWindowStart } from "@/lib/flags";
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
    select: {
      id: true,
      content: true,
      createdAt: true,
      heldAt: true,
      releasedAt: true,
    },
  },
  material: {
    select: {
      id: true,
      fileName: true,
      createdAt: true,
      heldAt: true,
      releasedAt: true,
    },
  },
  booking: { select: { id: true, code: true, status: true } },
  sender: { select: { id: true, name: true, email: true, role: true } },
} satisfies Prisma.FraudFlagSelect;

export type AdminFlagRow = Prisma.FraudFlagGetPayload<{
  select: typeof flagQueueSelect;
}>;

/** D068: true while the flagged message or file is hidden from the other side. */
export function isFlagItemHeld(flag: AdminFlagRow): boolean {
  const item = flag.message ?? flag.material;
  return Boolean(item?.heldAt && !item.releasedAt);
}

/**
 * D068: images can't be scanned, so the team glances through recent ones.
 * A group-class file is opened through any seat's booking.
 */
export async function listRecentImageMaterials(
  client: DbClient = prisma,
  take = 30,
) {
  const rows = await client.classMaterial.findMany({
    where: { contentType: { startsWith: "image/" }, status: "ACTIVE" },
    select: {
      id: true,
      fileName: true,
      createdAt: true,
      bookingId: true,
      uploadedBy: { select: { id: true, name: true } },
      booking: { select: { code: true } },
      cohort: { select: { bookings: { select: { id: true, code: true }, take: 1 } } },
    },
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows.flatMap((row) => {
    const seat = row.cohort?.bookings[0];
    const bookingId = row.bookingId ?? seat?.id;
    if (!bookingId) return [];
    return [
      {
        id: row.id,
        fileName: row.fileName,
        createdAt: row.createdAt,
        bookingId,
        bookingCode: row.booking?.code ?? seat?.code ?? "",
        tutor: row.uploadedBy,
      },
    ];
  });
}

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

/**
 * Flagged messages per sender inside the repeat window, counting every flag
 * status so a dismissed flag still shows the pattern. One message that trips
 * several keywords counts once. Used to mark repeat senders.
 */
export async function countRecentFlagsBySender(
  senderIds: string[],
  client: DbClient = prisma,
  now: Date = new Date(),
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (senderIds.length === 0) return counts;

  const rows = await client.fraudFlag.groupBy({
    by: ["senderId", "messageId"],
    where: {
      senderId: { in: [...new Set(senderIds)] },
      createdAt: { gte: repeatFlagWindowStart(now) },
    },
  });

  for (const row of rows) {
    counts.set(row.senderId, (counts.get(row.senderId) ?? 0) + 1);
  }
  return counts;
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
