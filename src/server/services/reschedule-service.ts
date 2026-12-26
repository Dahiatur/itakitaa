import type { Prisma, PrismaClient } from "@prisma/client";
import {
  BOOKING_HORIZON_DAYS,
  MIN_LEAD_MINUTES,
  TIMEZONE,
} from "@/config/booking";
import { ApiError } from "@/lib/api";
import { rangesOverlap } from "@/lib/cohorts";
import { prisma } from "@/lib/db";
import { sendBookingRescheduledEmail } from "@/lib/email/payment-emails";
import { logger } from "@/lib/logger";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import type { RescheduleInput } from "@/lib/validation/cohort";
import { activeBookingWhere, lockTutorTime } from "@/server/services/booking-service";
import { dhakaStart } from "@/server/services/cohort-service";

/**
 * Move a confirmed session (1-on-1) or a whole group class to a new time
 * (owner rule, D049): when a tutor doesn't show, the student can take a full
 * refund (the existing tutor no-show action) or agree on a new time (this).
 * A move for a tutor no-show still records the NO_SHOW strike. Students who
 * can't make the new time are refunded in full with "Cancel — tutor can't
 * join" on their booking.
 */

export type DbClient = PrismaClient;

const MOVABLE = ["CONFIRMED", "COMPLETION_PENDING"] as const;

const dhakaDateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: TIMEZONE,
});

async function requireAdmin(adminId: string, client: DbClient) {
  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });
  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "That action is only for the itakitaa team.", 403);
  }
}

function newTimes(input: RescheduleInput, durationMinutes: number, now: Date) {
  const startAt = dhakaStart(input.date, input.startTime);
  if (!startAt) {
    throw new ApiError("INVALID_START", "That date didn't look right.", 400, {
      date: "That date didn't look right.",
    });
  }
  const earliest = now.getTime() + MIN_LEAD_MINUTES * 60_000;
  const latest = now.getTime() + BOOKING_HORIZON_DAYS * 24 * 3_600_000;
  if (startAt.getTime() < earliest || startAt.getTime() > latest) {
    const message = `Pick a time at least ${MIN_LEAD_MINUTES / 60} hours from now and within ${BOOKING_HORIZON_DAYS} days.`;
    throw new ApiError("START_OUT_OF_RANGE", message, 422, { date: message });
  }
  return { startAt, endAt: new Date(startAt.getTime() + durationMinutes * 60_000) };
}

async function assertTutorFree(
  client: Prisma.TransactionClient,
  tutorId: string,
  startAt: Date,
  endAt: Date,
  now: Date,
  exclude: { bookingId?: string; cohortId?: string },
) {
  const bookings = await client.booking.findMany({
    where: {
      ...activeBookingWhere(tutorId, now),
      cohortId: null,
      ...(exclude.bookingId ? { id: { not: exclude.bookingId } } : {}),
    },
    select: { startAt: true, endAt: true },
  });
  const cohorts = await client.cohort.findMany({
    where: {
      tutorId,
      status: "OPEN",
      endAt: { gt: now },
      ...(exclude.cohortId ? { id: { not: exclude.cohortId } } : {}),
    },
    select: { startAt: true, endAt: true },
  });
  if (
    [...bookings, ...cohorts].some((r) =>
      rangesOverlap(startAt, endAt, r.startAt, r.endAt),
    )
  ) {
    const message =
      "The tutor already has a session or class at that time. Pick another time.";
    throw new ApiError("TIME_CONFLICT", message, 409, { startTime: message });
  }
}

const resetCompletion = {
  status: "CONFIRMED" as const,
  studentConfirmedAt: null,
  tutorConfirmedAt: null,
  studentJoinedAt: null,
  tutorJoinedAt: null,
};

export type RescheduleResult = {
  startAt: Date;
  endAt: Date;
  bookingsMoved: number;
  strikeId: string | null;
};

export async function rescheduleBooking(
  adminId: string,
  bookingId: string,
  input: RescheduleInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<RescheduleResult> {
  const now = options.now ?? new Date();
  await requireAdmin(adminId, client);

  const booking = await client.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      code: true,
      status: true,
      cohortId: true,
      tutorId: true,
      courseName: true,
      startAt: true,
      durationMinutes: true,
      student: { select: { id: true, name: true, email: true } },
      tutor: {
        select: { userId: true, user: { select: { id: true, name: true, email: true } } },
      },
    },
  });

  if (!booking) {
    throw new ApiError("BOOKING_NOT_FOUND", "We couldn't find that booking.", 404);
  }
  if (booking.cohortId) {
    throw new ApiError(
      "MOVE_THE_CLASS",
      "This is a seat in a group class. Move the whole class from the group classes page instead.",
      409,
    );
  }
  if (!(MOVABLE as readonly string[]).includes(booking.status)) {
    throw new ApiError(
      "CANNOT_RESCHEDULE",
      "Only a confirmed session that hasn't been completed can be moved.",
      409,
    );
  }

  const { startAt, endAt } = newTimes(input, booking.durationMinutes, now);
  let strikeId: string | null = null;
  try {
    await client.$transaction(
      async (tx) => {
        await lockTutorTime(tx, booking.tutorId);
        await assertTutorFree(tx, booking.tutorId, startAt, endAt, now, {
          bookingId: booking.id,
        });

        const moved = await tx.booking.updateMany({
          where: { id: booking.id, status: { in: [...MOVABLE] } },
          data: { ...resetCompletion, startAt, endAt },
        });
        if (moved.count === 0) {
          throw new ApiError(
            "STATUS_CHANGED",
            "This booking changed while you were moving it. Refresh and check.",
            409,
          );
        }

        if (input.reason === "TUTOR_NO_SHOW") {
          const strike = await tx.strike.create({
            data: {
              userId: booking.tutor.userId,
              type: "NO_SHOW",
              reason: `Tutor did not join; session moved to a new time. ${input.note}`,
              bookingId: booking.id,
              issuedById: adminId,
            },
            select: { id: true },
          });
          strikeId = strike.id;
          await tx.tutorProfile.update({
            where: { id: booking.tutorId },
            data: { noShowCount: { increment: 1 } },
          });
        }

        await tx.auditLog.create({
          data: {
            actorId: adminId,
            action: "BOOKING_RESCHEDULED",
            entityType: "Booking",
            entityId: booking.id,
            metadata: {
              bookingCode: booking.code,
              reason: input.reason,
              from: booking.startAt.toISOString(),
              to: startAt.toISOString(),
              strikeId,
              note: input.note,
            },
          },
        });
      },
      { maxWait: 5_000, timeout: 20_000 },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const message = "The tutor already has a session at that time. Pick another time.";
      throw new ApiError("TIME_CONFLICT", message, 409, { startTime: message });
    }
    throw error;
  }

  const oldStartLabel = dhakaDateTime.format(booking.startAt);
  const newStartLabel = dhakaDateTime.format(startAt);
  await Promise.all(
    (
      [
        ["student", booking.student],
        ["tutor", booking.tutor.user],
      ] as const
    ).map(([recipient, user]) =>
      sendBookingRescheduledEmail({
        bookingId: booking.id,
        bookingCode: booking.code,
        courseName: booking.courseName,
        recipient,
        user,
        oldStartLabel,
        newStartAt: startAt,
        newStartLabel,
        note: input.note,
        client,
      }).catch((error: unknown) =>
        logger.error("Could not send reschedule email", error, { bookingId }),
      ),
    ),
  );

  return { startAt, endAt, bookingsMoved: 1, strikeId };
}

export async function rescheduleCohort(
  adminId: string,
  cohortId: string,
  input: RescheduleInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<RescheduleResult> {
  const now = options.now ?? new Date();
  await requireAdmin(adminId, client);

  const cohort = await client.cohort.findUnique({
    where: { id: cohortId },
    select: {
      id: true,
      code: true,
      status: true,
      title: true,
      tutorId: true,
      startAt: true,
      durationMinutes: true,
      tutor: {
        select: { userId: true, user: { select: { id: true, name: true, email: true } } },
      },
    },
  });

  if (!cohort) {
    throw new ApiError("COHORT_NOT_FOUND", "We couldn't find that class.", 404);
  }
  if (cohort.status !== "OPEN") {
    throw new ApiError("COHORT_CLOSED", "A cancelled class can't be moved.", 409);
  }

  const { startAt, endAt } = newTimes(input, cohort.durationMinutes, now);
  let strikeId: string | null = null;
  const movedIds = await client.$transaction(
    async (tx) => {
      await lockTutorTime(tx, cohort.tutorId);
      await assertTutorFree(tx, cohort.tutorId, startAt, endAt, now, {
        cohortId: cohort.id,
      });

      // Hold the class row so no seat is claimed mid-move.
      await tx.$queryRaw`SELECT "id" FROM "Cohort" WHERE "id" = ${cohortId} FOR UPDATE`;

      const seats = await tx.booking.findMany({
        where: {
          cohortId,
          status: { in: ["PENDING_PAYMENT", "PAYMENT_SUBMITTED", ...MOVABLE] },
        },
        select: { id: true, status: true },
      });

      await tx.cohort.update({ where: { id: cohortId }, data: { startAt, endAt } });

      const confirmed = seats
        .filter((s) => (MOVABLE as readonly string[]).includes(s.status))
        .map((s) => s.id);
      const pending = seats
        .filter((s) => !(MOVABLE as readonly string[]).includes(s.status))
        .map((s) => s.id);

      if (confirmed.length > 0) {
        await tx.booking.updateMany({
          where: { id: { in: confirmed }, status: { in: [...MOVABLE] } },
          data: { ...resetCompletion, startAt, endAt },
        });
      }
      if (pending.length > 0) {
        await tx.booking.updateMany({
          where: { id: { in: pending } },
          data: { startAt, endAt },
        });
      }

      if (input.reason === "TUTOR_NO_SHOW") {
        const strike = await tx.strike.create({
          data: {
            userId: cohort.tutor.userId,
            type: "NO_SHOW",
            reason: `Tutor did not join group class ${cohort.code}; class moved. ${input.note}`,
            issuedById: adminId,
          },
          select: { id: true },
        });
        strikeId = strike.id;
        await tx.tutorProfile.update({
          where: { id: cohort.tutorId },
          data: { noShowCount: { increment: 1 } },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "COHORT_RESCHEDULED",
          entityType: "Cohort",
          entityId: cohortId,
          metadata: {
            cohortCode: cohort.code,
            reason: input.reason,
            from: cohort.startAt.toISOString(),
            to: startAt.toISOString(),
            bookingsMoved: seats.length,
            strikeId,
            note: input.note,
          },
        },
      });

      return seats.map((s) => s.id);
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  const oldStartLabel = dhakaDateTime.format(cohort.startAt);
  const newStartLabel = dhakaDateTime.format(startAt);
  const rows = await client.booking.findMany({
    where: { id: { in: movedIds }, status: { in: ["PAYMENT_SUBMITTED", ...MOVABLE] } },
    select: {
      id: true,
      code: true,
      student: { select: { id: true, name: true, email: true } },
    },
  });

  for (const [index, row] of rows.entries()) {
    const sends = [
      sendBookingRescheduledEmail({
        bookingId: row.id,
        bookingCode: row.code,
        courseName: cohort.title,
        recipient: "student",
        user: row.student,
        oldStartLabel,
        newStartAt: startAt,
        newStartLabel,
        note: input.note,
        client,
      }),
    ];
    // One email to the tutor, not one per seat.
    if (index === 0) {
      sends.push(
        sendBookingRescheduledEmail({
          bookingId: row.id,
          bookingCode: cohort.code,
          courseName: cohort.title,
          recipient: "tutor",
          user: cohort.tutor.user,
          oldStartLabel,
          newStartAt: startAt,
          newStartLabel,
          note: input.note,
          client,
        }),
      );
    }
    await Promise.all(sends).catch((error: unknown) =>
      logger.error("Could not send class reschedule email", error, { cohortId }),
    );
  }

  return { startAt, endAt, bookingsMoved: movedIds.length, strikeId };
}
