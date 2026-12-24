import type { Prisma, PrismaClient } from "@prisma/client";
import {
  sampleCohortByCode,
  sampleOpenCohorts,
} from "@/server/demo/sample-content";
import { isSampleContentOn } from "@/server/settings-cache";
import { DateTime } from "luxon";
import { ACTIVE_BOOKING_STATUSES, MIN_LEAD_MINUTES, TIMEZONE } from "@/config/booking";
import { COHORT_RULES } from "@/config/cohorts";
import { ApiError } from "@/lib/api";
import { generateBookingCode, holdExpiryFrom } from "@/lib/booking";
import {
  cohortFillState,
  cohortStartWindow,
  fullClassGross,
  generateCohortCode,
  seatPriceAt,
  seatPriceStepFor,
  rangesOverlap,
  seatsLeft,
  seatsPaid,
  seatsTaken,
  type FillState,
} from "@/lib/cohorts";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import {
  isUniqueConstraintError,
  uniqueTargetIncludes,
} from "@/lib/prisma-errors";
import type {
  CancelCohortInput,
  CreateCohortInput,
} from "@/lib/validation/cohort";
import {
  activeBookingWhere,
  lockTutorTime,
  assertOpenHoldLimit,
  assertStudentCanBook,
  type CreatedBooking,
} from "@/server/services/booking-service";
import { cancelConfirmedBooking } from "@/server/services/payment-service";
import { eligibleTutorWhere } from "@/server/services/search-service";
import { readPlatformSettings } from "@/server/services/settings-service";
import { getMediaUrl } from "@/server/storage";
import { claimDiscount } from "@/server/services/referral-service";

/**
 * Group classes (D049). A cohort is one scheduled class with N seats. Each
 * seat is an ordinary Booking with `cohortId` set, so payment, refunds, chat,
 * completion, reviews, and disputes all stay per student and reuse the
 * existing services. Capacity is enforced by locking the cohort row while a
 * seat is claimed.
 */

export type DbClient = PrismaClient;

const seatBookingSelect = {
  status: true,
  holdExpiresAt: true,
} satisfies Prisma.BookingSelect;

const activeSeatWhere = {
  status: { in: [...ACTIVE_BOOKING_STATUSES] },
} satisfies Prisma.BookingWhereInput;

export type CohortSeats = {
  taken: number;
  paid: number;
  left: number;
};

function seatSummary(
  capacity: number,
  bookings: Array<{ status: string; holdExpiresAt: Date | null }>,
  now: Date,
): CohortSeats {
  const taken = seatsTaken(bookings, now);
  return { taken, paid: seatsPaid(bookings), left: seatsLeft(capacity, taken) };
}

/** Parse a Dhaka wall-clock date + time into a UTC instant. */
export function dhakaStart(date: string, time: string): Date | null {
  const parsed = DateTime.fromISO(`${date}T${time}`, { zone: TIMEZONE });
  return parsed.isValid ? parsed.toJSDate() : null;
}

// ---------------------------------------------------------------------------
// Tutor: create and list
// ---------------------------------------------------------------------------

async function getCohortReadyTutor(
  userId: string,
  now: Date,
  client: DbClient,
) {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { role: true, tutorProfile: { select: { id: true } } },
  });

  if (!user) {
    throw new ApiError("UNAUTHENTICATED", "Please log in to continue.", 401);
  }

  if (user.role !== "TUTOR" || !user.tutorProfile) {
    throw new ApiError(
      "FORBIDDEN",
      "Group classes are run by tutor accounts.",
      403,
    );
  }

  const tutor = await client.tutorProfile.findFirst({
    where: { ...eligibleTutorWhere(now), userId },
    select: {
      id: true,
      user: { select: { university: true } },
      courses: { select: { id: true, courseName: true } },
    },
  });

  if (!tutor) {
    throw new ApiError(
      "COHORTS_LOCKED",
      "Group classes open once your profile is approved and complete, including your Meet link. Finish your profile and we'll take it from there.",
      409,
    );
  }

  return tutor;
}

export type CreatedCohort = {
  id: string;
  code: string;
  startAt: Date;
  endAt: Date;
};

export async function createCohort(
  tutorUserId: string,
  input: CreateCohortInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<CreatedCohort> {
  const now = options.now ?? new Date();
  const tutor = await getCohortReadyTutor(tutorUserId, now, client);

  const course = tutor.courses.find((row) => row.id === input.courseId);
  if (!course) {
    throw new ApiError(
      "COURSE_NOT_OFFERED",
      "Choose one of the courses on your profile.",
      422,
      { courseId: "Choose one of the courses on your profile." },
    );
  }

  const settings = await readPlatformSettings(client);
  const maxSeats = settings.cohortMaxSeats;
  if (input.capacity > maxSeats) {
    const message = `Offer at most ${maxSeats} seats for now.`;
    throw new ApiError("TOO_MANY_SEATS", message, 422, { capacity: message });
  }

  if (
    input.durationMinutes > COHORT_RULES.freeMeetGroupLimitMinutes &&
    !input.longMeetConfirmed
  ) {
    const message = `Free Google accounts end group calls after ${COHORT_RULES.freeMeetGroupLimitMinutes} minutes. Confirm your Meet account allows longer calls, or pick ${COHORT_RULES.freeMeetGroupLimitMinutes} minutes.`;
    throw new ApiError("MEET_LIMIT", message, 422, { durationMinutes: message });
  }

  const startAt = dhakaStart(input.date, input.startTime);
  if (!startAt) {
    throw new ApiError("INVALID_START", "That date didn't look right.", 400, {
      date: "That date didn't look right.",
    });
  }
  const endAt = new Date(startAt.getTime() + input.durationMinutes * 60_000);

  const window = cohortStartWindow(now);
  if (startAt < window.earliest || startAt > window.latest) {
    const message = `Schedule the class between ${COHORT_RULES.minLeadHours} hours and ${COHORT_RULES.maxLeadDays} days from now, so students have time to join.`;
    throw new ApiError("START_OUT_OF_RANGE", message, 422, { date: message });
  }

  // The tutor can't be in two places: check paid/held 1-on-1 bookings and
  // their other scheduled classes.
  const created = await client.$transaction(
    async (tx) => {
  await lockTutorTime(tx, tutor.id);
  const [bookings, cohorts] = await Promise.all([
    tx.booking.findMany({
      where: { ...activeBookingWhere(tutor.id, now), cohortId: null },
      select: { startAt: true, endAt: true },
    }),
    tx.cohort.findMany({
      where: { tutorId: tutor.id, status: "OPEN", endAt: { gt: now } },
      select: { startAt: true, endAt: true, title: true },
    }),
  ]);

  if (bookings.some((b) => rangesOverlap(startAt, endAt, b.startAt, b.endAt))) {
    const message =
      "You already have a one-on-one session booked during that time. Please pick another time.";
    throw new ApiError("TIME_CONFLICT", message, 409, { startTime: message });
  }

  const clash = cohorts.find((c) =>
    rangesOverlap(startAt, endAt, c.startAt, c.endAt),
  );
  if (clash) {
    const message = `That overlaps your class “${clash.title}”. Please pick another time.`;
    throw new ApiError("TIME_CONFLICT", message, 409, { startTime: message });
  }

  return tx.cohort.create({
    data: {
      code: generateCohortCode(),
      tutorId: tutor.id,
      courseId: course.id,
      courseName: course.courseName,
      university: tutor.user.university,
      title: input.title,
      description: input.description ?? null,
      startAt,
      endAt,
      durationMinutes: input.durationMinutes,
      seatPrice: input.seatPrice,
      seatPriceStep: seatPriceStepFor(input.seatPrice),
      capacity: input.capacity,
      minSeats: COHORT_RULES.baseSeats,
      // Snapshot the live rate (D059); later changes don't touch this class.
      commissionPercent: settings.commissionCohortPercent,
    },
    select: { id: true, code: true, startAt: true, endAt: true },
  });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  return created;
}

const cohortCardSelect = {
  id: true,
  code: true,
  title: true,
  description: true,
  courseName: true,
  university: true,
  startAt: true,
  endAt: true,
  durationMinutes: true,
  seatPrice: true,
  seatPriceStep: true,
  capacity: true,
  minSeats: true,
  commissionPercent: true,
  status: true,
  cancellationNote: true,
  bookings: { where: activeSeatWhere, select: seatBookingSelect },
} satisfies Prisma.CohortSelect;

type CohortCardRow = Prisma.CohortGetPayload<{ select: typeof cohortCardSelect }>;

export type CohortCard = Omit<CohortCardRow, "bookings"> & {
  seats: CohortSeats;
  fill: FillState;
  /** What the next student would pay; fixed once they take the seat. */
  nextSeatPrice: number;
  /** Gross if every seat sells, before commission. */
  fullClassGross: number;
};

function toCard(row: CohortCardRow, now: Date): CohortCard {
  const { bookings, ...rest } = row;
  const seats = seatSummary(row.capacity, bookings, now);
  const ladder = {
    basePrice: row.seatPrice,
    step: row.seatPriceStep,
    baseSeats: row.minSeats,
  };
  return {
    ...rest,
    seats,
    nextSeatPrice: seatPriceAt({ ...ladder, seatNumber: seats.taken + 1 }),
    fullClassGross: fullClassGross({ ...ladder, capacity: row.capacity }),
    fill: cohortFillState({
      startAt: row.startAt,
      minSeats: row.minSeats,
      paid: seats.paid,
      now,
    }),
  };
}

export async function listTutorCohorts(
  tutorUserId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<CohortCard[]> {
  const now = options.now ?? new Date();
  const rows = await client.cohort.findMany({
    where: { tutor: { userId: tutorUserId } },
    select: cohortCardSelect,
    orderBy: [{ startAt: "desc" }],
    take: 50,
  });
  return rows.map((row) => toCard(row, now));
}

// ---------------------------------------------------------------------------
// Public: browse and view
// ---------------------------------------------------------------------------

export type PublicCohort = CohortCard & {
  tutor: {
    slug: string;
    name: string;
    photoUrl: string | null;
    university: string | null;
  };
};

const publicCohortSelect = {
  ...cohortCardSelect,
  tutor: {
    select: {
      slug: true,
      user: { select: { name: true, avatarKey: true, university: true } },
    },
  },
} satisfies Prisma.CohortSelect;

type PublicCohortRow = Prisma.CohortGetPayload<{
  select: typeof publicCohortSelect;
}>;

function toPublic(row: PublicCohortRow, now: Date): PublicCohort {
  const { tutor, ...rest } = row;
  return {
    ...toCard(rest, now),
    tutor: {
      slug: tutor.slug,
      name: tutor.user.name,
      photoUrl: getMediaUrl(tutor.user.avatarKey),
      university: tutor.user.university,
    },
  };
}

/** The last moment a seat can be bought: same lead as a 1-on-1 slot. */
export function seatSalesCloseAt(startAt: Date): Date {
  return new Date(startAt.getTime() - MIN_LEAD_MINUTES * 60_000);
}

export async function listOpenCohorts(
  options: { now?: Date; tutorId?: string; take?: number } = {},
  client: DbClient = prisma,
): Promise<PublicCohort[]> {
  if (await isSampleContentOn()) return sampleOpenCohorts(options);
  const now = options.now ?? new Date();
  const rows = await client.cohort.findMany({
    where: {
      status: "OPEN",
      startAt: { gt: new Date(now.getTime() + MIN_LEAD_MINUTES * 60_000) },
      ...(options.tutorId ? { tutorId: options.tutorId } : {}),
      tutor: eligibleTutorWhere(now),
    },
    select: publicCohortSelect,
    orderBy: [{ startAt: "asc" }],
    take: options.take ?? 50,
  });
  return rows.map((row) => toPublic(row, now));
}

export async function getPublicCohort(
  code: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<PublicCohort | null> {
  if (await isSampleContentOn()) return sampleCohortByCode(code);
  const now = options.now ?? new Date();
  const row = await client.cohort.findFirst({
    where: { code, tutor: eligibleTutorWhere(now) },
    select: publicCohortSelect,
  });
  return row ? toPublic(row, now) : null;
}

/** The student's active seat in this class, if any. */
export async function findStudentSeat(
  cohortId: string,
  studentId: string,
  now: Date = new Date(),
  client: DbClient = prisma,
): Promise<{ id: string; status: string } | null> {
  const rows = await client.booking.findMany({
    where: { cohortId, studentId, ...activeSeatWhere },
    select: { id: true, status: true, holdExpiresAt: true },
  });
  const live = rows.find((row) => seatsTaken([row], now) === 1);
  return live ? { id: live.id, status: live.status } : null;
}

// ---------------------------------------------------------------------------
// Student: claim a seat
// ---------------------------------------------------------------------------

/**
 * Claim one seat. The cohort row is locked with `SELECT … FOR UPDATE` for the
 * whole transaction, so two students racing for the last seat are serialized
 * and the second one sees the first one's hold. The partial unique index
 * `Booking_active_cohort_student_key` stops one student holding two seats.
 */
export async function joinCohort(
  studentId: string,
  cohortId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<CreatedBooking> {
  const now = options.now ?? new Date();

  await assertStudentCanBook(studentId, now, client);

  try {
    return await client.$transaction(
      async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "Cohort" WHERE "id" = ${cohortId} FOR UPDATE
        `;

        if (locked.length === 0) {
          throw new ApiError(
            "COHORT_NOT_FOUND",
            "We couldn't find that class. It may have been removed.",
            404,
          );
        }

        const cohort = await tx.cohort.findFirst({
          where: { id: cohortId, tutor: eligibleTutorWhere(now) },
          select: {
            id: true,
            status: true,
            tutorId: true,
            courseId: true,
            courseName: true,
            university: true,
            startAt: true,
            endAt: true,
            durationMinutes: true,
            seatPrice: true,
            seatPriceStep: true,
            minSeats: true,
            capacity: true,
            commissionPercent: true,
            tutor: { select: { userId: true, hourlyRate: true } },
            bookings: {
              where: activeSeatWhere,
              select: { ...seatBookingSelect, studentId: true },
            },
          },
        });

        if (!cohort || cohort.status !== "OPEN") {
          throw new ApiError(
            "COHORT_CLOSED",
            "This class isn't taking students any more. Nothing has been charged.",
            409,
          );
        }

        if (cohort.tutor.userId === studentId) {
          throw new ApiError(
            "SELF_BOOKING",
            "That's your own class — you can't take a seat in it.",
            422,
          );
        }

        if (now >= seatSalesCloseAt(cohort.startAt)) {
          throw new ApiError(
            "COHORT_CLOSED",
            "Seats for this class have closed because it starts soon. Nothing has been charged.",
            409,
          );
        }

        const mine = cohort.bookings.filter((b) => b.studentId === studentId);
        if (seatsTaken(mine, now) > 0) {
          throw new ApiError(
            "ALREADY_JOINED",
            "You already have a seat in this class. Check your dashboard to pay or join.",
            409,
          );
        }

        const taken = seatsTaken(cohort.bookings, now);
        if (taken >= cohort.capacity) {
          throw new ApiError(
            "COHORT_FULL",
            "This class just filled up. Nothing has been charged.",
            409,
          );
        }

        // Price is set by seat order and frozen on the booking (D049).
        const price = seatPriceAt({
          basePrice: cohort.seatPrice,
          step: cohort.seatPriceStep,
          baseSeats: cohort.minSeats,
          seatNumber: taken + 1,
        });

        // Retire this student's own lapsed hold so the unique index is free.
        const lapsed = {
          cohortId,
          studentId,
          status: "PENDING_PAYMENT" as const,
          holdExpiresAt: { lte: now },
        };
        await tx.payment.updateMany({
          where: { status: "PENDING", booking: lapsed },
          data: { status: "FAILED" },
        });
        await tx.booking.updateMany({
          where: lapsed,
          data: {
            status: "EXPIRED",
            cancelledAt: now,
            cancellationReason: "HOLD_EXPIRED",
          },
        });

        await assertOpenHoldLimit(tx, studentId, now);

        const booking = await tx.booking.create({
          data: {
            code: generateBookingCode(),
            studentId,
            tutorId: cohort.tutorId,
            cohortId: cohort.id,
            courseId: cohort.courseId,
            courseName: cohort.courseName,
            university: cohort.university,
            startAt: cohort.startAt,
            endAt: cohort.endAt,
            durationMinutes: cohort.durationMinutes,
            hourlyRate: cohort.tutor.hourlyRate,
            sessionFee: price,
            commissionPercent: cohort.commissionPercent,
            status: "PENDING_PAYMENT",
            holdExpiresAt: holdExpiryFrom(now),
          },
          select: {
            id: true,
            code: true,
            status: true,
            startAt: true,
            endAt: true,
            holdExpiresAt: true,
            sessionFee: true,
          },
        });

        // Referral discount (D070): itakitaa funds it, the seat price stays.
        const discount = await claimDiscount(tx, {
          studentId,
          bookingId: booking.id,
          fee: price,
          now,
        });
        if (discount) {
          await tx.booking.update({
            where: { id: booking.id },
            data: {
              discountAmount: discount.amount,
              discountSource: discount.source,
              referralId: discount.referralId,
            },
          });
        }

        await tx.payment.create({
          data: {
            bookingId: booking.id,
            provider: "MANUAL",
            status: "PENDING",
            amount: price,
            amountDue: price - (discount?.amount ?? 0),
            commission: 0,
            tutorPayout: price,
          },
        });

        return booking;
      },
      { maxWait: 5_000, timeout: 20_000 },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      if (uniqueTargetIncludes(error, "code")) {
        throw new ApiError(
          "BOOKING_CONFLICT",
          "We couldn't save your seat cleanly. Please try once more.",
          409,
        );
      }
      throw new ApiError(
        "ALREADY_JOINED",
        "You already have a seat in this class. Check your dashboard to pay or join.",
        409,
      );
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Admin: watch fill and cancel
// ---------------------------------------------------------------------------

export type AdminCohortRow = PublicCohort & {
  pendingReview: number;
};

export async function listCohortsForAdmin(
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<AdminCohortRow[]> {
  const now = options.now ?? new Date();
  const rows = await client.cohort.findMany({
    where: { endAt: { gt: new Date(now.getTime() - 7 * 24 * 3_600_000) } },
    select: {
      ...publicCohortSelect,
      _count: {
        select: { bookings: { where: { status: "PAYMENT_SUBMITTED" } } },
      },
    },
    orderBy: [{ startAt: "asc" }],
    take: 200,
  });

  return rows.map(({ _count, ...row }) => ({
    ...toPublic(row, now),
    pendingReview: _count.bookings,
  }));
}

const adminSeatSelect = {
  id: true,
  code: true,
  status: true,
  sessionFee: true,
  createdAt: true,
  paymentReviewExpiresAt: true,
  student: { select: { id: true, name: true, email: true, phone: true } },
  payment: { select: { id: true, status: true, amountDue: true, trxId: true, submittedAt: true } },
} satisfies Prisma.BookingSelect;

export type AdminCohortSeat = Prisma.BookingGetPayload<{ select: typeof adminSeatSelect }>;

/** One group class with every seat ever taken, for the admin class page (D061). */
export async function getCohortForAdmin(
  cohortId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ cohort: PublicCohort; seats: AdminCohortSeat[] } | null> {
  const now = options.now ?? new Date();
  const [row, seats] = await Promise.all([
    client.cohort.findUnique({ where: { id: cohortId }, select: publicCohortSelect }),
    client.booking.findMany({
      where: { cohortId },
      orderBy: { createdAt: "asc" },
      select: adminSeatSelect,
    }),
  ]);
  if (!row) return null;
  return { cohort: toPublic(row, now), seats };
}

export type CancelCohortResult = {
  cohortId: string;
  holdsReleased: number;
  bookingsCancelled: number;
  failed: string[];
};

/**
 * Cancel a class (normally because it didn't reach its minimum) and refund
 * every paid seat through the normal admin-cancel path: 100% refund, queued
 * in /admin/refunds. Safe to run again: a second run finishes any seat the
 * first run couldn't.
 */
export async function cancelCohort(
  adminId: string,
  cohortId: string,
  input: CancelCohortInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<CancelCohortResult> {
  const now = options.now ?? new Date();

  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });
  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "That action is only for the itakitaa team.", 403);
  }

  const cohort = await client.cohort.findUnique({
    where: { id: cohortId },
    select: {
      id: true,
      code: true,
      status: true,
      startAt: true,
      bookings: {
        where: activeSeatWhere,
        select: { id: true, status: true },
      },
    },
  });

  if (!cohort) {
    throw new ApiError("COHORT_NOT_FOUND", "We couldn't find that class.", 404);
  }

  if (cohort.status === "OPEN" && cohort.startAt <= now) {
    throw new ApiError(
      "COHORT_STARTED",
      "This class has already started. Handle each seat from its booking page (no-show or dispute) instead.",
      409,
    );
  }

  const submitted = cohort.bookings.filter(
    (b) => b.status === "PAYMENT_SUBMITTED",
  );
  if (submitted.length > 0) {
    throw new ApiError(
      "PAYMENTS_AWAITING_REVIEW",
      `${submitted.length} seat payment${submitted.length === 1 ? " is" : "s are"} still waiting for review. Confirm or reject ${submitted.length === 1 ? "it" : "them"} in the payment queue first, then cancel the class.`,
      409,
    );
  }

  const note = input.note.trim();

  const holdsReleased = await client.$transaction(
    async (tx) => {
      if (cohort.status === "OPEN") {
        const closed = await tx.cohort.updateMany({
          where: { id: cohortId, status: "OPEN" },
          data: {
            status: "CANCELLED",
            cancelledAt: now,
            cancelledById: adminId,
            cancellationNote: note,
          },
        });
        if (closed.count === 0) {
          throw new ApiError(
            "STATUS_CHANGED",
            "This class changed while you were cancelling it. Refresh and check.",
            409,
          );
        }
      }

      // Unpaid holds: no money moved, so just close them.
      const holds = await tx.booking.findMany({
        where: { cohortId, status: "PENDING_PAYMENT" },
        select: { id: true },
      });
      const holdIds = holds.map((h) => h.id);
      if (holdIds.length > 0) {
        await tx.booking.updateMany({
          where: { id: { in: holdIds }, status: "PENDING_PAYMENT" },
          data: {
            status: "CANCELLED",
            cancelledAt: now,
            cancellationReason: "ADMIN_CANCELLED",
            cancellationNote: note,
          },
        });
        await tx.payment.updateMany({
          where: { bookingId: { in: holdIds }, status: "PENDING" },
          data: { status: "FAILED" },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "COHORT_CANCELLED",
          entityType: "Cohort",
          entityId: cohortId,
          metadata: {
            cohortCode: cohort.code,
            note,
            holdsReleased: holdIds.length,
            confirmedSeats: cohort.bookings.filter(
              (b) => b.status === "CONFIRMED",
            ).length,
            rerun: cohort.status === "CANCELLED",
          },
        },
      });

      return holdIds.length;
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  // Paid seats go through the existing admin-cancel path one by one, so each
  // gets its own refund row, audit row, and emails.
  const confirmed = cohort.bookings.filter((b) => b.status === "CONFIRMED");
  let bookingsCancelled = 0;
  const failed: string[] = [];

  for (const booking of confirmed) {
    try {
      await cancelConfirmedBooking(
        adminId,
        booking.id,
        "ADMIN",
        { note: `Group class cancelled: ${note}`, now, countAgainstTutor: false },
        client,
      );
      bookingsCancelled += 1;
    } catch (error) {
      logger.error("Could not cancel a cohort seat", error, {
        cohortId,
        bookingId: booking.id,
      });
      failed.push(booking.id);
    }
  }

  return { cohortId, holdsReleased, bookingsCancelled, failed };
}
