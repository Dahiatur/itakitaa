import type { BookingStatus, Prisma, PrismaClient } from "@prisma/client";
import {
  ACTIVE_BOOKING_STATUSES,
  BOOKING_HORIZON_DAYS,
  SESSION_MINUTES,
  TIMEZONE,
} from "@/config/booking";
import { readPlatformSettings } from "@/server/services/settings-service";
import { DateTime } from "luxon";
import { ApiError } from "@/lib/api";
import {
  generateSlots,
  type BookingSlot,
} from "@/lib/slots";
import {
  generateBookingCode,
  holdExpiryFrom,
  isHoldExpired,
  sessionFeeFor,
} from "@/lib/booking";
import { prisma } from "@/lib/db";
import {
  isUniqueConstraintError,
  uniqueTargetIncludes,
} from "@/lib/prisma-errors";
import type { CreateBookingInput } from "@/lib/validation/booking";
import { eligibleTutorWhere } from "@/server/services/search-service";
import { getMediaUrl } from "@/server/storage";
import { claimDiscount } from "@/server/services/referral-service";

export type DbClient = PrismaClient;

export type BookableTutor = {
  id: string;
  userId: string;
  slug: string;
  name: string;
  photoUrl: string | null;
  university: string | null;
  hourlyRate: number;
  courses: Array<{
    id: string;
    courseName: string;
    universityCode: string | null;
  }>;
};

export const bookingViewSelect = {
  id: true,
  code: true,
  status: true,
  discountAmount: true,
  discountSource: true,
  cohortId: true,
  startAt: true,
  endAt: true,
  durationMinutes: true,
  hourlyRate: true,
  sessionFee: true,
  holdExpiresAt: true,
  paymentReviewExpiresAt: true,
  meetLink: true,
  completedAt: true,
  cancelledAt: true,
  studentConfirmedAt: true,
  tutorConfirmedAt: true,
  disputedAt: true,
  cancellationReason: true,
  courseName: true,
  university: true,
  createdAt: true,
  cohort: { select: { code: true, title: true, status: true } },
  student: { select: { id: true, name: true, avatarKey: true } },
  tutor: {
    select: {
      slug: true,
      user: { select: { name: true, avatarKey: true } },
    },
  },
  payment: {
    select: {
      status: true,
      amount: true,
      amountDue: true,
      refundedAmount: true,
      trxId: true,
      claimedAmount: true,
      submittedAt: true,
    },
  },
  refunds: {
    select: { kind: true, amount: true, status: true },
    orderBy: { createdAt: "asc" },
  },
  payout: { select: { id: true, status: true, amount: true } },
  dispute: {
    select: {
      id: true,
      status: true,
      reason: true,
      details: true,
      openedById: true,
      createdAt: true,
      statements: {
        orderBy: { createdAt: "asc" },
        select: { id: true, authorId: true, body: true, createdAt: true },
      },
    },
  },
  review: {
    select: {
      id: true,
      rating: true,
      comment: true,
      isHidden: true,
      hiddenReason: true,
      createdAt: true,
    },
  },
} satisfies Prisma.BookingSelect;

export type BookingView = Prisma.BookingGetPayload<{
  select: typeof bookingViewSelect;
}>;

export const bookingListSelect = {
  id: true,
  code: true,
  status: true,
  startAt: true,
  endAt: true,
  courseName: true,
  sessionFee: true,
  holdExpiresAt: true,
  cohort: { select: { title: true } },
  tutor: { select: { user: { select: { name: true } } } },
} satisfies Prisma.BookingSelect;

export type BookingListRow = Prisma.BookingGetPayload<{
  select: typeof bookingListSelect;
}>;

export const tutorBookingListSelect = {
  id: true,
  code: true,
  status: true,
  startAt: true,
  endAt: true,
  courseName: true,
  sessionFee: true,
  holdExpiresAt: true,
  cohort: { select: { title: true } },
  student: { select: { name: true } },
} satisfies Prisma.BookingSelect;

export type TutorBookingListRow = Prisma.BookingGetPayload<{
  select: typeof tutorBookingListSelect;
}>;

function horizonEnd(now: Date): Date {
  return DateTime.fromJSDate(now, { zone: TIMEZONE })
    .plus({ days: BOOKING_HORIZON_DAYS })
    .toJSDate();
}

/**
 * Bookings that reserve this tutor's time. An unpaid hold whose timer has run
 * out is ignored here so the slot reappears immediately; creation also sweeps
 * expired holds before inserting so the partial unique index is free (D009).
 */
export function activeBookingWhere(
  tutorId: string,
  now: Date,
): Prisma.BookingWhereInput {
  const withoutPending = ACTIVE_BOOKING_STATUSES.filter(
    (status) => status !== "PENDING_PAYMENT",
  ) as BookingStatus[];

  return {
    tutorId,
    startAt: { gte: now, lte: horizonEnd(now) },
    OR: [
      { status: { in: withoutPending } },
      {
        status: "PENDING_PAYMENT",
        OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }],
      },
    ],
  };
}

export async function getBookableTutorBySlug(
  slug: string,
  now: Date = new Date(),
  client: DbClient = prisma,
): Promise<BookableTutor | null> {
  if (!slug) return null;

  const row = await client.tutorProfile.findFirst({
    where: { ...eligibleTutorWhere(now), slug },
    select: {
      id: true,
      userId: true,
      slug: true,
      hourlyRate: true,
      user: {
        select: { name: true, avatarKey: true, university: true },
      },
      courses: {
        select: { id: true, courseName: true, universityCode: true },
        orderBy: { courseName: "asc" },
      },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    userId: row.userId,
    slug: row.slug,
    name: row.user.name,
    photoUrl: getMediaUrl(row.user.avatarKey),
    university: row.user.university,
    hourlyRate: row.hourlyRate,
    courses: row.courses,
  };
}

export async function getTutorSlots(
  tutorId: string,
  now: Date = new Date(),
  client: DbClient = prisma,
): Promise<BookingSlot[]> {
  const [windows, bookings, cohorts] = await Promise.all([
    client.availabilityWindow.findMany({
      where: { tutorId },
      select: { dayOfWeek: true, startMinute: true, endMinute: true },
    }),
    client.booking.findMany({
      where: activeBookingWhere(tutorId, now),
      select: { startAt: true, endAt: true },
    }),
    // A scheduled group class blocks the tutor's time even before any seat
    // is sold (D049).
    client.cohort.findMany({
      where: {
        tutorId,
        status: "OPEN",
        endAt: { gt: now },
        startAt: { lte: horizonEnd(now) },
      },
      select: { startAt: true, endAt: true },
    }),
  ]);

  return generateSlots({ now, windows, busy: [...bookings, ...cohorts] });
}

export type TutorSlotSummary = {
  slots: BookingSlot[];
  nextSlot: BookingSlot | null;
};

export async function getTutorSlotSummary(
  tutorId: string,
  now: Date = new Date(),
  client: DbClient = prisma,
): Promise<TutorSlotSummary> {
  const slots = await getTutorSlots(tutorId, now, client);
  return { slots, nextSlot: slots[0] ?? null };
}

/**
 * Expires unpaid holds. The guarded updateMany makes repeated runs safe: the
 * second run finds nothing and returns `expired: 0` (D008, cron rules).
 */
export async function expireHolds(
  options: { now?: Date; tutorId?: string } = {},
  client: DbClient = prisma,
): Promise<{ expired: number }> {
  const now = options.now ?? new Date();

  const due = await client.booking.findMany({
    where: {
      ...(options.tutorId ? { tutorId: options.tutorId } : {}),
      status: "PENDING_PAYMENT",
      holdExpiresAt: { lte: now },
    },
    select: { id: true },
    take: 500,
  });

  if (due.length === 0) return { expired: 0 };

  const ids = due.map((booking) => booking.id);

  const expired = await client.booking.updateMany({
    where: {
      id: { in: ids },
      status: "PENDING_PAYMENT",
      holdExpiresAt: { lte: now },
    },
    data: {
      status: "EXPIRED",
      cancelledAt: now,
      cancellationReason: "HOLD_EXPIRED",
    },
  });

  if (expired.count > 0) {
    await client.payment.updateMany({
      where: { bookingId: { in: ids }, status: "PENDING" },
      data: { status: "FAILED" },
    });
  }

  return { expired: expired.count };
}

export type CreatedBooking = {
  id: string;
  code: string;
  status: BookingStatus;
  startAt: Date;
  endAt: Date;
  holdExpiresAt: Date | null;
  sessionFee: number;
};

/**
 * Shared gate for 1-on-1 bookings and group-class seats: a verified, active
 * student account.
 */
export async function assertStudentCanBook(
  studentId: string,
  now: Date,
  client: DbClient = prisma,
): Promise<void> {
  const student = await client.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      role: true,
      emailVerifiedAt: true,
      isBanned: true,
      suspendedUntil: true,
    },
  });

  if (!student) {
    throw new ApiError("UNAUTHENTICATED", "Please log in to continue.", 401);
  }

  if (student.role !== "STUDENT") {
    throw new ApiError(
      "STUDENT_ONLY",
      "Only student accounts can book sessions. Tutor accounts teach here.",
      403,
    );
  }

  if (!student.emailVerifiedAt) {
    throw new ApiError(
      "EMAIL_NOT_VERIFIED",
      "Please verify your email first — it keeps the marketplace safe for everyone.",
      403,
    );
  }

  if (
    student.isBanned ||
    (student.suspendedUntil && student.suspendedUntil.getTime() > now.getTime())
  ) {
    throw new ApiError(
      "ACCOUNT_RESTRICTED",
      "This account can't make bookings right now. Please contact support and we'll sort it out together.",
      403,
    );
  }
}

/**
 * Everything that takes a tutor's time (1-on-1 holds, group classes) locks the
 * tutor first and re-checks inside the same transaction, so two requests at
 * once can't both get an overlapping time.
 */
export async function lockTutorTime(
  tx: Prisma.TransactionClient,
  tutorId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`tutor-time:${tutorId}`}))`;
}

/** Unpaid or unchecked bookings one student may have at once (D096). */
export const MAX_OPEN_HOLDS = 5;

/**
 * A hold blocks a tutor's time, and a made-up TrxID keeps it blocked until an
 * admin looks, so one account only gets a few. Call inside the transaction
 * that creates the booking: the row lock makes parallel requests take turns.
 */
export async function assertOpenHoldLimit(
  tx: Prisma.TransactionClient,
  studentId: string,
  now: Date,
): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${studentId} FOR NO KEY UPDATE`;
  const open = await tx.booking.count({
    where: {
      studentId,
      OR: [
        { status: "PENDING_PAYMENT", holdExpiresAt: { gt: now } },
        { status: "PAYMENT_SUBMITTED" },
      ],
    },
  });
  if (open >= MAX_OPEN_HOLDS) {
    throw new ApiError(
      "TOO_MANY_HOLDS",
      `You already have ${MAX_OPEN_HOLDS} bookings waiting for payment. Pay or cancel one, then book the next.`,
      429,
    );
  }
}

export async function createBooking(
  studentId: string,
  input: CreateBookingInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<CreatedBooking> {
  const now = options.now ?? new Date();

  await assertStudentCanBook(studentId, now, client);

  const tutor = await getBookableTutorBySlug(input.tutorSlug, now, client);

  if (!tutor) {
    throw new ApiError(
      "TUTOR_UNAVAILABLE",
      "This tutor isn't taking bookings right now. Their profile may be under review.",
      404,
    );
  }

  if (tutor.userId === studentId) {
    throw new ApiError(
      "SELF_BOOKING",
      "That's your own profile — you can't book a session with yourself.",
      422,
    );
  }

  const course = tutor.courses.find((row) => row.id === input.courseId);
  if (!course) {
    throw new ApiError(
      "COURSE_NOT_OFFERED",
      "That course isn't on this tutor's profile. Please pick one of their courses.",
      422,
    );
  }

  const requested = new Date(input.startAt);
  if (Number.isNaN(requested.getTime())) {
    throw new ApiError(
      "INVALID_START",
      "That time didn't look right. Please pick a slot again.",
      400,
    );
  }

  // Release any hold that ran out but has not been swept by cron yet, so the
  // requested slot is genuinely bookable at request time.
  await expireHolds({ now, tutorId: tutor.id }, client);

  const slots = await getTutorSlots(tutor.id, now, client);
  const match = slots.find(
    (slot) => slot.startAt.getTime() === requested.getTime(),
  );

  if (!match) {
    throw new ApiError(
      "SLOT_UNAVAILABLE",
      "That time isn't open any more. Please pick another slot — nothing has been charged.",
      409,
    );
  }

  const durationMinutes = SESSION_MINUTES;
  const hourlyRate = tutor.hourlyRate;
  // The live 1-on-1 rate from the settings centre (D059), snapshotted on the
  // booking so a later change never alters it.
  const { commissionOneOnOnePercent } = await readPlatformSettings(client);
  const sessionFee = sessionFeeFor(hourlyRate, durationMinutes);
  const holdExpiresAt = holdExpiryFrom(now);
  const code = generateBookingCode();

  try {
    const created = await client.$transaction(
      async (tx) => {
        await lockTutorTime(tx, tutor.id);
        const overlapping = {
          startAt: { lt: match.endAt },
          endAt: { gt: match.startAt },
        };
        // The same start is left to the unique index below (D009).
        const [clashBooking, clashClass] = await Promise.all([
          tx.booking.findFirst({
            where: {
              AND: [
                activeBookingWhere(tutor.id, now),
                overlapping,
                { startAt: { not: match.startAt } },
              ],
            },
            select: { id: true },
          }),
          tx.cohort.findFirst({
            where: { tutorId: tutor.id, status: "OPEN", ...overlapping },
            select: { id: true },
          }),
        ]);
        if (clashBooking || clashClass) {
          throw new ApiError(
            "SLOT_TAKEN",
            "That slot was just taken. Please pick another time — nothing has been charged.",
            409,
          );
        }

        await assertOpenHoldLimit(tx, studentId, now);
        const booking = await tx.booking.create({
          data: {
            code,
            studentId,
            tutorId: tutor.id,
            courseId: course.id,
            courseName: course.courseName,
            university: tutor.university,
            startAt: match.startAt,
            endAt: match.endAt,
            durationMinutes,
            hourlyRate,
            sessionFee,
            commissionPercent: commissionOneOnOnePercent,
            status: "PENDING_PAYMENT",
            holdExpiresAt,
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

        // A referral discount (D070) lowers what the student sends; the
        // tutor's share is still worked out from the full session fee.
        const discount = await claimDiscount(tx, {
          studentId,
          bookingId: booking.id,
          fee: sessionFee,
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

        // Commission and tutor payout are provisional until M5 confirms the
        // payment; nothing is released before then.
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            provider: "MANUAL",
            status: "PENDING",
            amount: sessionFee,
            amountDue: sessionFee - (discount?.amount ?? 0),
            commission: 0,
            tutorPayout: sessionFee,
          },
        });

        return booking;
      },
      { maxWait: 5_000, timeout: 20_000 },
    );

    return created;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      if (uniqueTargetIncludes(error, "code")) {
        throw new ApiError(
          "BOOKING_CONFLICT",
          "We couldn't create that booking cleanly. Please try once more.",
          409,
        );
      }

      throw new ApiError(
        "SLOT_TAKEN",
        "That slot was just taken. Please pick another time — nothing has been charged.",
        409,
      );
    }

    throw error;
  }
}

export async function cancelUnpaidBooking(
  bookingId: string,
  studentId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ id: string; status: "CANCELLED" }> {
  const now = options.now ?? new Date();

  const result = await client.$transaction(
    async (tx) => {
      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          studentId,
          status: "PENDING_PAYMENT",
          holdExpiresAt: { gt: now },
        },
        data: {
          status: "CANCELLED",
          cancelledAt: now,
          // No money moved; the M5 cancellation table applies to confirmed
          // bookings only.
          cancellationReason: "STUDENT_EARLY",
        },
      });

      if (updated.count === 0) return { count: 0 };

      await tx.payment.updateMany({
        where: { bookingId, status: "PENDING" },
        data: { status: "FAILED" },
      });

      return { count: updated.count };
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  if (result.count === 0) {
    const booking = await client.booking.findFirst({
      where: { id: bookingId, studentId },
      select: { status: true, holdExpiresAt: true },
    });

    if (!booking) {
      throw new ApiError(
        "BOOKING_NOT_FOUND",
        "We couldn't find that booking. It may belong to another account.",
        404,
      );
    }

    if (
      booking.status === "PENDING_PAYMENT" &&
      isHoldExpired(booking.holdExpiresAt, now)
    ) {
      throw new ApiError(
        "HOLD_EXPIRED",
        "This hold has already ended, so the time was released. Nothing was charged.",
        409,
      );
    }

    throw new ApiError(
      "CANNOT_CANCEL",
      "This booking can't be cancelled here. Please contact support and we'll help.",
      409,
    );
  }

  return { id: bookingId, status: "CANCELLED" };
}

export async function getBookingForParticipant(
  bookingId: string,
  userId: string,
  client: DbClient = prisma,
): Promise<BookingView | null> {
  return client.booking.findFirst({
    where: {
      id: bookingId,
      OR: [{ studentId: userId }, { tutor: { userId } }],
    },
    select: bookingViewSelect,
  });
}

const dashboardBookingSelect = {
  id: true,
  status: true,
  startAt: true,
  endAt: true,
  holdExpiresAt: true,
  cohortId: true,
  studentConfirmedAt: true,
  tutorConfirmedAt: true,
  courseName: true,
  sessionFee: true,
  discountAmount: true,
  meetLink: true,
  cohort: { select: { title: true } },
  tutor: { select: { user: { select: { name: true, avatarKey: true } } } },
  student: { select: { name: true } },
  payment: { select: { amountDue: true } },
} satisfies Prisma.BookingSelect;

export type DashboardBookingRow = Prisma.BookingGetPayload<{
  select: typeof dashboardBookingSelect;
}>;

/**
 * One person's bookings for their dashboard: everything still open (soonest
 * first) and a short history. Open and finished are read separately so a busy
 * history can never push today's class off the page.
 */
export async function listDashboardBookings(
  userId: string,
  side: "student" | "tutor",
  client: DbClient = prisma,
): Promise<DashboardBookingRow[]> {
  const who: Prisma.BookingWhereInput =
    side === "student" ? { studentId: userId } : { tutor: { userId } };
  const [open, closed] = await Promise.all([
    client.booking.findMany({
      where: {
        ...who,
        status: {
          in: ["PENDING_PAYMENT", "PAYMENT_SUBMITTED", "CONFIRMED", "COMPLETION_PENDING", "DISPUTED"],
        },
      },
      select: dashboardBookingSelect,
      orderBy: { startAt: "asc" },
      take: 200,
    }),
    client.booking.findMany({
      where: { ...who, status: { in: ["COMPLETED", "CANCELLED", "EXPIRED"] } },
      select: dashboardBookingSelect,
      orderBy: { startAt: "desc" },
      take: side === "student" ? 8 : 30,
    }),
  ]);
  return [...open, ...closed];
}

export async function listTutorBookings(
  tutorUserId: string,
  client: DbClient = prisma,
  take = 50,
): Promise<TutorBookingListRow[]> {
  return client.booking.findMany({
    where: { tutor: { userId: tutorUserId } },
    select: tutorBookingListSelect,
    orderBy: [{ startAt: "desc" }],
    take,
  });
}


