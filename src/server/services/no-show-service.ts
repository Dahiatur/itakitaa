import type { PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { markNoShow } from "@/server/services/payment-service";

export type DbClient = PrismaClient;

export type CohortTutorNoShowResult = {
  cohortId: string;
  seatsRefunded: number;
  seatsSkipped: number;
  refundTotal: number;
  strikeId: string | null;
};

/**
 * The tutor missed a group class that already started (D062): every paid seat
 * gets the tutor no-show refund (100% + goodwill), and the tutor gets a single
 * strike for the class. Each seat goes through `markNoShow`, so the money rows,
 * emails and audit entries are exactly those of a 1-on-1 tutor no-show.
 *
 * Seats are handled one by one. A seat that changed underneath (for example a
 * dispute opened a moment ago) is skipped and reported, and running the action
 * again only picks up seats that are still confirmed.
 */
export async function markCohortTutorNoShow(
  adminId: string,
  cohortId: string,
  input: { note: string },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<CohortTutorNoShowResult> {
  const now = options.now ?? new Date();

  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });
  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "That area is only for the itakitaa team.", 403);
  }

  const cohort = await client.cohort.findUnique({
    where: { id: cohortId },
    select: {
      id: true,
      startAt: true,
      bookings: {
        where: { status: { in: ["CONFIRMED", "COMPLETION_PENDING"] } },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      },
    },
  });

  if (!cohort) {
    throw new ApiError("COHORT_NOT_FOUND", "We couldn't find that class.", 404);
  }
  if (cohort.startAt > now) {
    throw new ApiError(
      "COHORT_NOT_STARTED",
      "This class hasn't started yet. To call it off, use Cancel and refund on the class page.",
      409,
    );
  }
  if (cohort.bookings.length === 0) {
    throw new ApiError(
      "NO_CONFIRMED_SEATS",
      "No seats in this class are still confirmed. Refresh the page.",
      409,
    );
  }

  const alreadyStruck = await client.strike.findFirst({
    where: {
      type: "NO_SHOW",
      booking: { cohortId: cohort.id },
    },
    select: { id: true },
  });

  let strikeId: string | null = alreadyStruck?.id ?? null;
  let seatsRefunded = 0;
  let seatsSkipped = 0;
  let refundTotal = 0;

  for (const seat of cohort.bookings) {
    try {
      const result = await markNoShow(
        adminId,
        seat.id,
        { party: "TUTOR", note: input.note },
        { now, recordStrike: strikeId === null },
        client,
      );
      seatsRefunded += 1;
      refundTotal += result.amounts.studentTotalRefund;
      strikeId = strikeId ?? result.strikeId;
    } catch (error) {
      seatsSkipped += 1;
      logger.error("Could not record tutor no-show for a class seat", error, {
        cohortId: cohort.id,
        bookingId: seat.id,
      });
    }
  }

  return {
    cohortId: cohort.id,
    seatsRefunded,
    seatsSkipped,
    refundTotal,
    strikeId,
  };
}
