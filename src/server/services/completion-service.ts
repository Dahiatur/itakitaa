import type {
  BookingStatus,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import { AUTO_RELEASE_HOURS } from "@/config/completion";
import { ApiError } from "@/lib/api";
import {
  autoReleaseDecision,
  CLASS_CHECK_NOTE_MIN_LENGTH,
  classCheckSmsText,
  isHeldForCheck,
  tutorJoinedDuringClass,
} from "@/lib/class-check";
import { autoReleaseAt, canConfirmCompletion } from "@/lib/completion";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { sendTrackedSms } from "@/lib/sms/tracked";
import { readPlatformSettings } from "@/server/services/settings-service";
import {
  sendCompletionPromptEmails,
  type CompletionEmailBooking,
} from "@/lib/email/completion-emails";
import { logger } from "@/lib/logger";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import type { DisputeReason } from "@/config/completion";

export type DbClient = PrismaClient;

const completionBookingSelect = {
  id: true,
  code: true,
  status: true,
  courseName: true,
  startAt: true,
  endAt: true,
  meetLink: true,
  completedAt: true,
  disputedAt: true,
  studentId: true,
  tutorId: true,
  sessionFee: true,
  studentConfirmedAt: true,
  tutorConfirmedAt: true,
  cohortId: true,
  student: { select: { id: true, name: true, email: true, phone: true } },
  tutor: {
    select: {
      id: true,
      userId: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
  payment: {
    select: {
      id: true,
      status: true,
      amount: true,
      amountDue: true,
      tutorPayout: true,
    },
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
    },
  },
} satisfies Prisma.BookingSelect;

type CompletionBooking = Prisma.BookingGetPayload<{
  select: typeof completionBookingSelect;
}>;

function toEmailBooking(booking: CompletionBooking): CompletionEmailBooking {
  return {
    id: booking.id,
    code: booking.code,
    courseName: booking.courseName,
    startAt: booking.startAt,
    endAt: booking.endAt,
    meetLink: booking.meetLink,
    student: booking.student,
    tutor: {
      id: booking.tutor.user.id,
      name: booking.tutor.user.name,
      email: booking.tutor.user.email,
    },
  };
}

async function findForParticipant(
  bookingId: string,
  userId: string,
  client: DbClient,
): Promise<CompletionBooking | null> {
  return client.booking.findFirst({
    where: {
      id: bookingId,
      OR: [{ studentId: userId }, { tutor: { userId } }],
    },
    select: completionBookingSelect,
  });
}

async function findForCron(
  bookingId: string,
  client: Prisma.TransactionClient | DbClient,
): Promise<CompletionBooking | null> {
  return client.booking.findUnique({
    where: { id: bookingId },
    select: completionBookingSelect,
  });
}

function conflict(
  code: string,
  message: string,
): ApiError {
  return new ApiError(code, message, 409);
}

async function finaliseCompletion(
  tx: Prisma.TransactionClient,
  booking: CompletionBooking,
  now: Date,
  actor: { label: "STUDENT" | "TUTOR" | "SYSTEM" | "ADMIN"; id: string | null },
  options: { requireBothConfirmations: boolean; endAtLte: Date; note?: string },
): Promise<{ completed: boolean; payoutId: string | null }> {
  const completed = await tx.booking.updateMany({
    where: {
      id: booking.id,
      status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
      endAt: { lte: options.endAtLte },
      disputedAt: null,
      ...(options.requireBothConfirmations
        ? {
            studentConfirmedAt: { not: null },
            tutorConfirmedAt: { not: null },
          }
        : {}),
    },
    data: {
      status: "COMPLETED",
      completedAt: now,
    },
  });

  if (completed.count === 0) {
    return { completed: false, payoutId: booking.payout?.id ?? null };
  }

  if (!booking.payment || booking.payment.status !== "HELD") {
    throw conflict(
      "PAYMENT_NOT_READY",
      "This booking's payment isn't ready to release. Please contact support.",
    );
  }

  // The unique bookingId and the guarded status update above mean this upsert
  // can only ever create one payout for a completion.
  const payout = await tx.payout.upsert({
    where: { bookingId: booking.id },
    create: {
      bookingId: booking.id,
      tutorId: booking.tutorId,
      amount: booking.payment.tutorPayout,
      status: "PENDING",
    },
    update: {},
    select: { id: true },
  });

  // This transaction is the only place a booking becomes COMPLETED, so the
  // session counter moves exactly once with it.
  await tx.tutorProfile.update({
    where: { id: booking.tutorId },
    data: { sessionsCompleted: { increment: 1 } },
  });

  await tx.auditLog.create({
    data: {
      actorId: actor.id,
      action:
        actor.label === "SYSTEM"
          ? "BOOKING_AUTO_COMPLETED"
          : actor.label === "ADMIN"
            ? "BOOKING_RELEASED_AFTER_CHECK"
            : "BOOKING_COMPLETED",
      entityType: "Booking",
      entityId: booking.id,
      metadata: {
        bookingCode: booking.code,
        completedBy: actor.label,
        payoutId: payout.id,
        payoutAmount: booking.payment.tutorPayout,
        ...(options.note ? { note: options.note } : {}),
      },
    },
  });

  return { completed: true, payoutId: payout.id };
}

export type CompletionActionResult = {
  bookingId: string;
  status: BookingStatus;
  completed: boolean;
  alreadyConfirmed: boolean;
  payoutId: string | null;
  message: string;
};

/**
 * Either participant can confirm after the session ends. The first confirmation
 * moves the booking to COMPLETION_PENDING; the second completes it and creates
 * the unique payout. Repeating a confirmation is idempotent.
 */
export async function confirmBookingCompletion(
  actorId: string,
  bookingId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<CompletionActionResult> {
  const now = options.now ?? new Date();
  const booking = await findForParticipant(bookingId, actorId, client);

  if (!booking) {
    throw new ApiError(
      "BOOKING_NOT_FOUND",
      "We couldn't find that booking. Refresh the page and try again.",
      404,
    );
  }

  const isStudent = booking.studentId === actorId;
  const ownConfirmedAt = isStudent
    ? booking.studentConfirmedAt
    : booking.tutorConfirmedAt;
  const otherConfirmedAt = isStudent
    ? booking.tutorConfirmedAt
    : booking.studentConfirmedAt;

  if (booking.status === "COMPLETED") {
    return {
      bookingId: booking.id,
      status: booking.status,
      completed: true,
      alreadyConfirmed: Boolean(ownConfirmedAt),
      payoutId: booking.payout?.id ?? null,
      message: "This session is already complete.",
    };
  }

  if (booking.status === "DISPUTED" || booking.dispute) {
    throw conflict(
      "BOOKING_DISPUTED",
      "A concern is open on this booking. Payouts stay paused while our team reviews it.",
    );
  }

  if (!canConfirmCompletion(booking.status, booking.endAt, now)) {
    throw conflict(
      "COMPLETION_NOT_OPEN",
      "You can confirm once the session has ended.",
    );
  }

  // If both sides are already confirmed, a retry should finish the booking
  // rather than stopping at "already confirmed". This also repairs a rare
  // partial state left by an interrupted request.
  if (ownConfirmedAt && !otherConfirmedAt) {
    return {
      bookingId: booking.id,
      status: booking.status,
      completed: false,
      alreadyConfirmed: true,
      payoutId: booking.payout?.id ?? null,
      message: "You've already confirmed. We'll complete the booking as soon as the other person confirms.",
    };
  }

  let outcome: CompletionActionResult | null = null;

  await client.$transaction(
    async (tx) => {
      const current = await findForCron(booking.id, tx);

      if (!current) {
        throw new ApiError(
          "BOOKING_NOT_FOUND",
          "We couldn't find that booking. Refresh the page and try again.",
          404,
        );
      }

      if (current.status === "COMPLETED") {
        outcome = {
          bookingId: current.id,
          status: current.status,
          completed: true,
          alreadyConfirmed: Boolean(
            isStudent ? current.studentConfirmedAt : current.tutorConfirmedAt,
          ),
          payoutId: current.payout?.id ?? null,
          message: "This session is already complete.",
        };
        return;
      }

      if (current.status === "DISPUTED" || current.dispute) {
        throw conflict(
          "BOOKING_DISPUTED",
          "A concern is open on this booking. Payouts stay paused while our team reviews it.",
        );
      }

      if (!canConfirmCompletion(current.status, current.endAt, now)) {
        throw conflict(
          "COMPLETION_NOT_OPEN",
          "You can confirm once the session has ended.",
        );
      }

      const already =
        isStudent ? current.studentConfirmedAt : current.tutorConfirmedAt;

      if (!already) {
        const data = isStudent
          ? {
              studentConfirmedAt: now,
              ...(current.status === "CONFIRMED"
                ? { status: "COMPLETION_PENDING" as const }
                : {}),
            }
          : {
              tutorConfirmedAt: now,
              ...(current.status === "CONFIRMED"
                ? { status: "COMPLETION_PENDING" as const }
                : {}),
            };

        const updated = isStudent
          ? await tx.booking.updateMany({
              where: {
                id: current.id,
                status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
                endAt: { lte: now },
                disputedAt: null,
                studentConfirmedAt: null,
              },
              data,
            })
          : await tx.booking.updateMany({
              where: {
                id: current.id,
                status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
                endAt: { lte: now },
                disputedAt: null,
                tutorConfirmedAt: null,
              },
              data,
            });

        if (updated.count === 0) {
          const latest = await findForCron(current.id, tx);
          if (!latest) {
            throw new ApiError(
              "BOOKING_NOT_FOUND",
              "We couldn't find that booking. Refresh the page and try again.",
              404,
            );
          }

          if (latest.status === "COMPLETED") {
            outcome = {
              bookingId: latest.id,
              status: latest.status,
              completed: true,
              alreadyConfirmed: Boolean(
                isStudent
                  ? latest.studentConfirmedAt
                  : latest.tutorConfirmedAt,
              ),
              payoutId: latest.payout?.id ?? null,
              message: "This session is already complete.",
            };
            return;
          }

          const latestAlready = isStudent
            ? latest.studentConfirmedAt
            : latest.tutorConfirmedAt;
          if (latestAlready) {
            outcome = {
              bookingId: latest.id,
              status: latest.status,
              completed: false,
              alreadyConfirmed: true,
              payoutId: latest.payout?.id ?? null,
              message:
                "You've already confirmed. We'll complete the booking as soon as the other person confirms.",
            };
            return;
          }

          throw conflict(
            "CONFIRMATION_CONFLICT",
            "This booking just changed. Refresh the page and try again.",
          );
        }
      }

      const latest = await findForCron(current.id, tx);
      if (!latest) {
        throw new ApiError(
          "BOOKING_NOT_FOUND",
          "We couldn't find that booking. Refresh the page and try again.",
          404,
        );
      }

      if (latest.studentConfirmedAt && latest.tutorConfirmedAt) {
        const result = await finaliseCompletion(
          tx,
          latest,
          now,
          { label: isStudent ? "STUDENT" : "TUTOR", id: actorId },
          { requireBothConfirmations: true, endAtLte: now },
        );
        outcome = {
          bookingId: latest.id,
          status: result.completed ? "COMPLETED" : latest.status,
          completed: result.completed,
          alreadyConfirmed: false,
          payoutId: result.payoutId,
          message: result.completed
            ? "Session complete. The tutor's payout is now waiting for our team."
            : "Thanks — your confirmation is saved.",
        };
        return;
      }

      outcome = {
        bookingId: latest.id,
        status: latest.status,
        completed: false,
        alreadyConfirmed: false,
        payoutId: latest.payout?.id ?? null,
        message:
          "Thanks — your confirmation is saved. We'll complete the booking as soon as the other person confirms.",
      };
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  if (!outcome) {
    throw conflict(
      "CONFIRMATION_CONFLICT",
      "This booking just changed. Refresh the page and try again.",
    );
  }

  return outcome;
}

export type OpenDisputeInput = {
  reason: DisputeReason;
  details: string;
};

export type OpenDisputeResult = {
  bookingId: string;
  status: "DISPUTED";
  disputeId: string;
  message: string;
};

/**
 * A dispute pauses the booking before any payout exists. It is deliberately
 * participant-only and can only be opened while the booking is awaiting
 * completion, never after money has been released.
 */
export async function openBookingDispute(
  actorId: string,
  bookingId: string,
  input: OpenDisputeInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<OpenDisputeResult> {
  const now = options.now ?? new Date();
  const booking = await findForParticipant(bookingId, actorId, client);

  if (!booking) {
    throw new ApiError(
      "BOOKING_NOT_FOUND",
      "We couldn't find that booking. Refresh the page and try again.",
      404,
    );
  }

  if (booking.status === "DISPUTED" || booking.dispute) {
    throw conflict(
      "DISPUTE_ALREADY_OPEN",
      "A concern is already open on this booking. Our team has it and will follow up.",
    );
  }

  if (
    booking.status !== "CONFIRMED" &&
    booking.status !== "COMPLETION_PENDING"
  ) {
    throw conflict(
      "DISPUTE_NOT_OPEN",
      "This booking can't be disputed from its current state. Please contact support.",
    );
  }

  if (booking.startAt > now) {
    throw conflict(
      "CLASS_NOT_STARTED",
      "You can raise a concern once the class has started. If you can't make it, use the booking page to cancel or contact support.",
    );
  }

  const isStudent = booking.studentId === actorId;
  let outcome: OpenDisputeResult | null = null;

  await client.$transaction(
    async (tx) => {
      const updated = await tx.booking.updateMany({
        where: {
          id: booking.id,
          status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
          disputedAt: null,
          startAt: { lte: now },
        },
        data: {
          status: "DISPUTED",
          disputedAt: now,
        },
      });

      if (updated.count === 0) {
        throw conflict(
          "DISPUTE_ALREADY_OPEN",
          "A concern is already open on this booking. Our team has it and will follow up.",
        );
      }

      try {
        const dispute = await tx.dispute.create({
          data: {
            bookingId: booking.id,
            openedById: actorId,
            reason: input.reason,
            details: input.details,
            status: "OPEN",
          },
          select: { id: true },
        });

        await tx.auditLog.create({
          data: {
            actorId,
            action: "DISPUTE_OPENED",
            entityType: "Dispute",
            entityId: dispute.id,
            metadata: {
              bookingId: booking.id,
              bookingCode: booking.code,
              reason: input.reason,
              openedBy: isStudent ? "STUDENT" : "TUTOR",
            },
          },
        });

        outcome = {
          bookingId: booking.id,
          status: "DISPUTED",
          disputeId: dispute.id,
          message:
            "Thank you for telling us. Payouts are paused while a person reviews this booking. We'll be in touch if we need anything from you.",
        };
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw conflict(
            "DISPUTE_ALREADY_OPEN",
            "A concern is already open on this booking. Our team has it and will follow up.",
          );
        }
        throw error;
      }
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  if (!outcome) {
    throw conflict(
      "DISPUTE_ALREADY_OPEN",
      "A concern is already open on this booking. Our team has it and will follow up.",
    );
  }

  return outcome;
}

export type CompletionPendingResult = {
  moved: number;
  prompted: number;
  /** "Did the class happen?" texts sent this run. */
  texted: number;
};

/**
 * Cron task: move finished confirmed sessions to COMPLETION_PENDING and send
 * each side one prompt. Re-running is safe because the prompt dedupe keys are
 * unique and the status change is guarded.
 */
export async function markCompletionPending(
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<CompletionPendingResult> {
  const now = options.now ?? new Date();
  const due = await client.booking.findMany({
    where: {
      status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
      endAt: { lte: now },
      disputedAt: null,
      // Held classes (D074) stay pending past this window; they were asked
      // already and must not crowd newer classes out of the batch.
      OR: [
        { status: "CONFIRMED" },
        { endAt: { gt: new Date(now.getTime() - AUTO_RELEASE_HOURS * 3_600_000) } },
      ],
    },
    select: completionBookingSelect,
    orderBy: { endAt: "asc" },
    take: 200,
  });

  let moved = 0;
  let prompted = 0;
  let texted = 0;
  let smsOn: boolean | undefined;

  for (const booking of due) {
    let shouldPrompt = booking.status === "COMPLETION_PENDING";

    if (booking.status === "CONFIRMED") {
      const updated = await client.booking.updateMany({
        where: {
          id: booking.id,
          status: "CONFIRMED",
          endAt: { lte: now },
          disputedAt: null,
        },
        data: { status: "COMPLETION_PENDING" },
      });
      if (updated.count > 0) {
        moved += 1;
        shouldPrompt = true;
      }
    }

    if (!shouldPrompt) continue;

    // A concurrent auto-release may have completed the booking after our query.
    const fresh = await client.booking.findUnique({
      where: { id: booking.id },
      select: { status: true, disputedAt: true },
    });
    if (
      !fresh ||
      fresh.disputedAt ||
      (fresh.status !== "CONFIRMED" &&
        fresh.status !== "COMPLETION_PENDING")
    ) {
      continue;
    }

    const emails = await sendCompletionPromptEmails({
      booking: toEmailBooking(booking),
      client,
    });
    prompted += emails.sent;

    // "Did the class happen?" by SMS too, once per booking, only while the
    // SMS setting is on (D074). The dedupe key makes reruns send nothing.
    smsOn ??= (await readPlatformSettings(client)).smsReminders;
    if (smsOn) {
      const sms = await sendTrackedSms({
        dedupeKey: `booking:${booking.id}:class_check@${booking.endAt.getTime()}_student`,
        kind: "CLASS_CHECK",
        phone: booking.student.phone,
        text: classCheckSmsText({
          courseName: booking.courseName,
          tutorName: booking.tutor.user.name,
          url: `${getAppUrl()}/bookings/${booking.id}`,
        }),
        userId: booking.student.id,
        bookingId: booking.id,
        client,
      });
      if (sms === "sent") texted += 1;
    }
  }

  return { moved, prompted, texted };
}

export type AutoCompleteResult = {
  completed: number;
  payoutIds: string[];
  errors: number;
  /** Classes held for a check because the tutor never clicked Join (D074). */
  held: number;
};

/**
 * Cron task: auto-release a booking at end + 12 hours. The guarded update and
 * unique payout ensure running this twice changes nothing. DISPUTED bookings
 * and bookings with a disputedAt timestamp are never selected.
 */
export async function autoCompleteDueBookings(
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<AutoCompleteResult> {
  const now = options.now ?? new Date();
  const cutoff = new Date(
    now.getTime() - AUTO_RELEASE_HOURS * 60 * 60 * 1000,
  );

  const due = await client.booking.findMany({
    where: {
      status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
      endAt: { lte: cutoff },
      disputedAt: null,
      // Coarse pre-filter so held classes (D074) never crowd out the batch:
      // only bookings with a student "yes" or some tutor click can release.
      // The exact time window is checked below.
      OR: [
        { studentConfirmedAt: { not: null } },
        { joinLogs: { some: { role: "TUTOR" } } },
        { cohort: { bookings: { some: { joinLogs: { some: { role: "TUTOR" } } } } } },
      ],
    },
    select: completionBookingSelect,
    orderBy: { endAt: "asc" },
    take: 100,
  });

  let completed = 0;
  let errors = 0;
  const payoutIds: string[] = [];
  const tutorClicks = await tutorJoinClicks(due, client);

  for (const booking of due) {
    const decision = autoReleaseDecision({
      studentConfirmed: Boolean(booking.studentConfirmedAt),
      tutorJoined: tutorJoinedDuringClass(
        tutorClicks.get(booking.cohortId ?? booking.id) ?? [],
        booking.startAt,
        booking.endAt,
      ),
    });
    if (decision === "HOLD") continue;

    try {
      let didComplete = false;

      await client.$transaction(
        async (tx) => {
          const current = await tx.booking.findFirst({
            where: {
              id: booking.id,
              status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
              endAt: { lte: cutoff },
              disputedAt: null,
            },
            select: completionBookingSelect,
          });
          if (!current) return;

          const result = await finaliseCompletion(
            tx,
            current,
            now,
            { label: "SYSTEM", id: null },
            { requireBothConfirmations: false, endAtLte: cutoff },
          );
          if (result.completed) {
            didComplete = true;
            if (result.payoutId) payoutIds.push(result.payoutId);
          }
        },
        { maxWait: 5_000, timeout: 20_000 },
      );

      if (didComplete) completed += 1;
    } catch (error) {
      errors += 1;
      logger.error("Could not auto-complete booking", error, {
        bookingId: booking.id,
        bookingCode: booking.code,
      });
    }
  }

  // Everything still waiting past its release time is held for a check.
  const held = await client.booking.count({
    where: {
      status: "COMPLETION_PENDING",
      endAt: { lte: cutoff },
      disputedAt: null,
    },
  });

  return { completed, payoutIds, errors, held };
}

/**
 * The tutor's Join clicks, keyed by group class id (a click on any seat
 * counts for the whole class, as in D062) or by booking id for 1-on-1.
 */
async function tutorJoinClicks(
  bookings: readonly { id: string; cohortId: string | null }[],
  client: DbClient,
): Promise<Map<string, Date[]>> {
  const clicks = new Map<string, Date[]>();
  if (bookings.length === 0) return clicks;

  const cohortIds = [
    ...new Set(bookings.flatMap((b) => (b.cohortId ? [b.cohortId] : []))),
  ];
  const logs = await client.sessionJoinLog.findMany({
    where: {
      role: "TUTOR",
      OR: [
        { bookingId: { in: bookings.map((b) => b.id) } },
        ...(cohortIds.length > 0
          ? [{ booking: { cohortId: { in: cohortIds } } }]
          : []),
      ],
    },
    select: {
      clickedAt: true,
      bookingId: true,
      booking: { select: { cohortId: true } },
    },
  });

  for (const log of logs) {
    const key = log.booking.cohortId ?? log.bookingId;
    const list = clicks.get(key) ?? [];
    list.push(log.clickedAt);
    clicks.set(key, list);
  }
  return clicks;
}

/**
 * Admin action (D074): the team checked a class the rule held (the tutor
 * never clicked Join and the student stayed silent) and it did happen, so the
 * tutor is paid as for a completed session. Needs a written reason; the
 * completion transaction writes the audit row and the one payout.
 */
export async function releaseHeldBooking(
  adminId: string,
  bookingId: string,
  input: { note: string },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ completed: boolean; payoutId: string | null }> {
  const now = options.now ?? new Date();
  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });
  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "That action is only for the itakitaa team.", 403);
  }

  const note = input.note.trim();
  if (note.length < CLASS_CHECK_NOTE_MIN_LENGTH) {
    throw new ApiError(
      "VALIDATION_ERROR",
      `Write a short reason (at least ${CLASS_CHECK_NOTE_MIN_LENGTH} characters), for example how you checked the class happened.`,
      400,
    );
  }

  const booking = await findForCron(bookingId, client);
  if (!booking) {
    throw new ApiError("BOOKING_NOT_FOUND", "We couldn't find that booking.", 404);
  }
  if (booking.status === "COMPLETED") {
    return { completed: true, payoutId: booking.payout?.id ?? null };
  }
  if (!isHeldForCheck(booking, now)) {
    throw conflict(
      "NOT_HELD",
      "This class isn't waiting for a check. It may still be inside its 12 hours, or it has a dispute open.",
    );
  }

  let result: { completed: boolean; payoutId: string | null } = {
    completed: false,
    payoutId: null,
  };
  await client.$transaction(
    async (tx) => {
      const current = await findForCron(booking.id, tx);
      if (!current || !isHeldForCheck(current, now)) return;
      result = await finaliseCompletion(
        tx,
        current,
        now,
        { label: "ADMIN", id: adminId },
        { requireBothConfirmations: false, endAtLte: now, note },
      );
    },
    { maxWait: 5_000, timeout: 20_000 },
  );
  return result;
}

export function completionDeadline(endAt: Date): Date {
  return autoReleaseAt(endAt);
}
