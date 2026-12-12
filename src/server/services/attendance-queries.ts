import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  assessAttendance,
  type AttendanceAssessment,
  type AttendanceRole,
} from "@/lib/no-show";

export type DbClient = PrismaClient;

export type AttendanceJoin = {
  id: string;
  role: AttendanceRole;
  clickedAt: Date;
  name: string;
  /** True when the click was on another seat of the same group class. */
  otherSeat: boolean;
};

export type AttendanceEvidence = {
  assessment: AttendanceAssessment;
  joins: AttendanceJoin[];
};

/**
 * Loads the join clicks and chat timing for one booking and assesses them
 * (D062). For a group-class seat, the tutor's clicks on any seat of the class
 * count, because the tutor joins the class once, not once per student.
 */
export async function getAttendanceEvidence(
  bookingId: string,
  now: Date,
  client: DbClient = prisma,
): Promise<AttendanceEvidence | null> {
  const booking = await client.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      startAt: true,
      endAt: true,
      cohortId: true,
      studentId: true,
      tutor: { select: { userId: true } },
    },
  });
  if (!booking) return null;

  const [ownLogs, classTutorLogs, messages] = await Promise.all([
    client.sessionJoinLog.findMany({
      where: { bookingId: booking.id },
      orderBy: { clickedAt: "asc" },
      select: {
        id: true,
        role: true,
        clickedAt: true,
        user: { select: { name: true } },
      },
    }),
    booking.cohortId
      ? client.sessionJoinLog.findMany({
          where: {
            role: "TUTOR",
            bookingId: { not: booking.id },
            booking: { cohortId: booking.cohortId },
          },
          orderBy: { clickedAt: "asc" },
          select: {
            id: true,
            role: true,
            clickedAt: true,
            user: { select: { name: true } },
          },
        })
      : Promise.resolve([]),
    client.message.findMany({
      where: { bookingId: booking.id },
      select: { senderId: true, createdAt: true },
    }),
  ]);

  const joins: AttendanceJoin[] = [
    ...ownLogs.map((log) => ({
      id: log.id,
      role: log.role,
      clickedAt: log.clickedAt,
      name: log.user.name,
      otherSeat: false,
    })),
    ...classTutorLogs.map((log) => ({
      id: log.id,
      role: log.role,
      clickedAt: log.clickedAt,
      name: log.user.name,
      otherSeat: true,
    })),
  ].sort((a, b) => a.clickedAt.getTime() - b.clickedAt.getTime());

  const assessment = assessAttendance({
    startAt: booking.startAt,
    endAt: booking.endAt,
    now,
    joinLogs: joins,
    messages: messages
      .filter(
        (m) =>
          m.senderId === booking.studentId ||
          m.senderId === booking.tutor.userId,
      )
      .map((m) => ({
        role: m.senderId === booking.studentId ? "STUDENT" : "TUTOR",
        createdAt: m.createdAt,
      })),
  });

  return { assessment, joins };
}
