import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

export type DbClient = PrismaClient;

const joinableStatuses = [
  "CONFIRMED",
  "COMPLETION_PENDING",
  "COMPLETED",
  "DISPUTED",
];

export type JoinClickResult = {
  meetLink: string | null;
  recorded: boolean;
  role: "STUDENT" | "TUTOR" | null;
};

/**
 * Records a participant opening the saved Meet link. It deliberately never
 * treats a click as proof of attendance; it is one piece of dispute evidence.
 */
export async function recordJoinClick(
  input: {
    userId: string;
    bookingId: string;
    ipHash?: string | null;
    userAgent?: string | null;
    now?: Date;
  },
  client: DbClient = prisma,
): Promise<JoinClickResult> {
  const booking = await client.booking.findFirst({
    where: {
      id: input.bookingId,
      OR: [{ studentId: input.userId }, { tutor: { userId: input.userId } }],
    },
    select: {
      id: true,
      status: true,
      meetLink: true,
      studentId: true,
      tutor: { select: { userId: true } },
    },
  });

  if (
    !booking ||
    !booking.meetLink ||
    !joinableStatuses.includes(booking.status)
  ) {
    return { meetLink: null, recorded: false, role: null };
  }

  const role = booking.studentId === input.userId ? "STUDENT" : "TUTOR";
  const now = input.now ?? new Date();

  await client.$transaction([
    client.sessionJoinLog.create({
      data: {
        bookingId: booking.id,
        userId: input.userId,
        role,
        clickedAt: now,
        ipHash: input.ipHash ?? null,
        userAgent: input.userAgent?.slice(0, 500) ?? null,
      },
    }),
    client.booking.updateMany({
      where: {
        id: booking.id,
        ...(role === "STUDENT"
          ? { studentJoinedAt: null }
          : { tutorJoinedAt: null }),
      },
      data:
        role === "STUDENT"
          ? { studentJoinedAt: now }
          : { tutorJoinedAt: now },
    }),
  ]);

  return { meetLink: booking.meetLink, recorded: true, role };
}
