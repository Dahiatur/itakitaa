import type {
  PaymentStatus,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { findOtherTrxIdUses } from "@/server/services/trx-id-queries";
import { getAttendanceEvidence } from "@/server/services/attendance-queries";
import {
  NO_SHOW_OVERRIDE_NOTE_MIN_LENGTH,
  noShowNeedsReason,
  type NoShowVerdict,
} from "@/lib/no-show";
import { logger } from "@/lib/logger";
import {
  ADMIN_CANCELLED_TERMS,
  PAYMENT_REVIEW_HOURS,
  STUDENT_NO_SHOW_TERMS,
  TUTOR_CANCELLED_TERMS,
  TUTOR_NO_SHOW_TERMS,
  CANCELLATION_TERMS_LABEL,
  type CancellationTerms,
} from "@/config/payments";
import { TIMEZONE } from "@/config/booking";
import { isHoldExpired, tutorRestriction } from "@/lib/booking";
import { PAYOUT_HOLD_LABELS, normalizeTrxId, payoutHoldReason } from "@/lib/payouts";
import {
  addSessionRefund,
  cancellationRuleLabel,
  computeCancellationAmounts,
  completionSplit,
  hoursBeforeStart,
  studentCancellationTerms,
  type CancellationAmounts,
} from "@/lib/money";
import {
  canTransitionPayout,
  canTransitionPayment,
  canTransitionRefund,
  paymentStatusAfterRefund,
} from "@/lib/payment-transitions";
import type {
  RejectPaymentInput,
  SubmitPaymentInput,
} from "@/lib/validation/payment";
import {
  sendBookingCancelledEmail,
  sendPaymentConfirmedEmails,
  sendPaymentRejectedEmail,
  sendPaymentReviewExpiredAdminEmail,
  sendPaymentSubmittedAdminEmail,
  sendPayoutSentEmail,
  sendRefundIssuedEmail,
} from "@/lib/email/payment-emails";

export type DbClient = PrismaClient;

const dhakaDateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: TIMEZONE,
});

function reviewExpiryFrom(now: Date): Date {
  return new Date(now.getTime() + PAYMENT_REVIEW_HOURS * 3_600_000);
}

async function requireAdminActor(
  adminId: string,
  client: DbClient,
): Promise<void> {
  const actor = await client.user.findUnique({
    where: { id: adminId },
    select: { id: true, role: true },
  });

  if (!actor || actor.role !== "ADMIN") {
    throw new ApiError(
      "FORBIDDEN",
      "That action is only for the itakitaa team.",
      403,
    );
  }
}

const paymentContextInclude = {
  booking: {
    select: {
      id: true,
      code: true,
      status: true,
      courseName: true,
      startAt: true,
      endAt: true,
      sessionFee: true,
      commissionPercent: true,
      holdExpiresAt: true,
      paymentReviewExpiresAt: true,
      cancellationReason: true,
      cohort: { select: { id: true, status: true } },
      student: { select: { id: true, name: true, email: true } },
      tutor: {
        select: {
          id: true,
          userId: true,
          status: true,
          meetLink: true,
          user: {
            select: { id: true, name: true, email: true, phone: true, isBanned: true, suspendedUntil: true },
          },
        },
      },
    },
  },
  refunds: {
    select: { id: true, kind: true, amount: true, status: true },
  },
} satisfies Prisma.PaymentInclude;

type PaymentContext = Prisma.PaymentGetPayload<{
  include: typeof paymentContextInclude;
}>;

async function getPaymentContext(
  client: DbClient,
  paymentId: string,
): Promise<PaymentContext | null> {
  return client.payment.findUnique({
    where: { id: paymentId },
    include: paymentContextInclude,
  });
}

export type SubmitPaymentResult = {
  bookingId: string;
  bookingCode: string;
  status: "PAYMENT_SUBMITTED";
  reviewExpiresAt: Date;
};

/**
 * Student submits manual bKash evidence. The booking and payment transitions
 * are guarded together; a duplicate click or a lapsed hold cannot reserve two
 * slots or create two submissions (D008).
 */
export async function submitPayment(
  bookingId: string,
  studentId: string,
  input: SubmitPaymentInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<SubmitPaymentResult> {
  const now = options.now ?? new Date();
  const reviewExpiresAt = reviewExpiryFrom(now);
  const senderPhone = input.senderPhone.trim().replace(/[\s-]/g, "");
  const trxId = input.trxId.trim().replace(/\s+/g, "").toUpperCase();

  const result = await client.$transaction(
    async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { id: bookingId, studentId },
        select: {
          id: true,
          code: true,
          status: true,
          holdExpiresAt: true,
          sessionFee: true,
          student: { select: { name: true } },
          tutor: { select: { user: { select: { name: true } } } },
          payment: { select: { id: true, status: true, amountDue: true } },
        },
      });

      if (!booking) {
        throw new ApiError(
          "BOOKING_NOT_FOUND",
          "We couldn't find that booking. It may belong to another account.",
          404,
        );
      }

      if (booking.status === "PAYMENT_SUBMITTED") {
        throw new ApiError(
          "PAYMENT_ALREADY_SUBMITTED",
          "We already have your payment details. A human is checking them now.",
          409,
        );
      }

      if (booking.status !== "PENDING_PAYMENT") {
        throw new ApiError(
          "CANNOT_SUBMIT_PAYMENT",
          "This booking isn't waiting for payment any more. Please refresh the page.",
          409,
        );
      }

      if (isHoldExpired(booking.holdExpiresAt, now)) {
        throw new ApiError(
          "HOLD_EXPIRED",
          "This hold has ended, so the time was released. Nothing has been charged.",
          409,
        );
      }

      if (!booking.payment || booking.payment.status !== "PENDING") {
        throw new ApiError(
          "PAYMENT_ALREADY_SUBMITTED",
          "We already have payment details for this booking.",
          409,
        );
      }

      const bookingUpdate = await tx.booking.updateMany({
        where: {
          id: booking.id,
          studentId,
          status: "PENDING_PAYMENT",
          holdExpiresAt: { gt: now },
        },
        data: {
          status: "PAYMENT_SUBMITTED",
          paymentReviewExpiresAt: reviewExpiresAt,
        },
      });

      if (bookingUpdate.count === 0) {
        throw new ApiError(
          "STATUS_CHANGED",
          "This booking changed while you were submitting. Please refresh and check the page.",
          409,
        );
      }

      const paymentUpdate = await tx.payment.updateMany({
        where: { id: booking.payment.id, status: "PENDING" },
        data: {
          status: "SUBMITTED",
          senderPhone,
          trxId,
          claimedAmount: input.claimedAmount,
          studentNote: input.studentNote ?? null,
          submittedAt: now,
        },
      });

      if (paymentUpdate.count === 0) {
        throw new ApiError(
          "PAYMENT_ALREADY_SUBMITTED",
          "We already have your payment details. A human is checking them now.",
          409,
        );
      }

      await tx.auditLog.create({
        data: {
          actorId: studentId,
          action: "PAYMENT_SUBMITTED",
          entityType: "Payment",
          entityId: booking.payment.id,
          metadata: {
            bookingId: booking.id,
            bookingCode: booking.code,
            amountDue: booking.payment.amountDue,
            claimedAmount: input.claimedAmount,
            trxId,
          },
        },
      });

      return {
        bookingId: booking.id,
        bookingCode: booking.code,
        studentName: booking.student.name,
        tutorName: booking.tutor.user.name,
        amountDue: booking.payment.amountDue,
      };
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  await sendPaymentSubmittedAdminEmail({
    bookingId: result.bookingId,
    bookingCode: result.bookingCode,
    studentName: result.studentName,
    tutorName: result.tutorName,
    amount: result.amountDue,
    trxId,
    senderPhone,
    client,
  });

  return {
    bookingId: result.bookingId,
    bookingCode: result.bookingCode,
    status: "PAYMENT_SUBMITTED",
    reviewExpiresAt,
  };
}

export type ConfirmPaymentResult = {
  paymentId: string;
  bookingId: string;
  alreadyConfirmed: boolean;
  commission: number;
  tutorPayout: number;
  meetLink: string | null;
};

/**
 * Admin confirms money. Commission is recomputed from the gross amount and the
 * Meet link is snapshotted. A second, sequential call is idempotent and sends
 * no duplicate emails; a concurrent call loses the guarded transition.
 */
export type StatementEvidence = {
  /** Short fingerprint of the uploaded statement file. */
  statement: string;
  line: number;
  amountPaisa: number;
  sender: string | null;
  time: string | null;
};

export async function confirmPayment(
  adminId: string,
  paymentId: string,
  options: {
    now?: Date;
    /** The admin saw the "TrxID used elsewhere" warning and confirms anyway (D061). */
    allowDuplicateTrxId?: boolean;
    /** The admin saw that the tutor is banned, suspended or paused and confirms anyway. */
    allowRestrictedTutor?: boolean;
    /** Set when the confirm came from a bKash statement match (D061). */
    statement?: StatementEvidence;
  } = {},
  client: DbClient = prisma,
): Promise<ConfirmPaymentResult> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();

  const payment = await getPaymentContext(client, paymentId);
  if (!payment) {
    throw new ApiError(
      "PAYMENT_NOT_FOUND",
      "We couldn't find that payment. Refresh the queue and try again.",
      404,
    );
  }

  if (payment.status === "HELD" && payment.booking.status === "CONFIRMED") {
    return {
      paymentId,
      bookingId: payment.booking.id,
      alreadyConfirmed: true,
      commission: payment.commission,
      tutorPayout: payment.tutorPayout,
      meetLink: payment.booking.tutor.meetLink,
    };
  }

  if (payment.status !== "SUBMITTED") {
    throw new ApiError(
      "PAYMENT_NOT_SUBMITTED",
      "This payment isn't waiting for confirmation any more. Refresh the queue.",
      409,
    );
  }

  if (!canTransitionPayment(payment.status, "HELD")) {
    throw new ApiError(
      "ILLEGAL_PAYMENT_TRANSITION",
      "That payment can't move to confirmed from its current state.",
      409,
    );
  }

  if (payment.booking.startAt <= now) {
    throw new ApiError(
      "SESSION_ALREADY_STARTED",
      "This session's start time has passed, so it can't be confirmed. Reject the payment and mark the money as received so the student is refunded.",
      409,
    );
  }

  if (payment.booking.cohort?.status === "CANCELLED") {
    throw new ApiError(
      "COHORT_CANCELLED",
      "This group class was cancelled, so the seat can't be confirmed. Reject the payment and mark the money as received so the student is refunded.",
      409,
    );
  }

  const restriction = tutorRestriction(payment.booking.tutor, now);
  if (restriction && !options.allowRestrictedTutor) {
    throw new ApiError(
      "TUTOR_RESTRICTED",
      `${restriction}. Open the payment and tick the box to confirm anyway, or reject it.`,
      409,
    );
  }

  // The rate was snapshotted on the booking when the seat or slot was taken.
  const split = completionSplit(
    payment.amount,
    payment.booking.commissionPercent,
  );
  let meetLink = payment.booking.tutor.meetLink;

  let otherUses: { label: string }[] = [];

  await client.$transaction(
    async (tx) => {
      // One bKash transfer pays for one booking (D061). Checked under the same
      // lock as refunds and payouts.
      if (payment.trxId) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trx:${normalizeTrxId(payment.trxId)}`}))`;
      }
      otherUses =
        (await findOtherTrxIdUses([{ id: paymentId, trxId: payment.trxId }], tx)).get(paymentId) ?? [];
      if (otherUses.length > 0 && !options.allowDuplicateTrxId) {
        throw new ApiError(
          "TRX_ID_USED_ELSEWHERE",
          `This TrxID is already on another record: ${otherUses.map((u) => u.label).join("; ")}. Check the bKash statement, then tick the box to confirm anyway or reject the payment.`,
          409,
        );
      }

      // Locked, so a link change approved at the same moment (D084) can't leave
      // this booking on the old room.
      const [tutor] = await tx.$queryRaw<{ meetLink: string | null }[]>`
        SELECT "meetLink" FROM "TutorProfile" WHERE "id" = ${payment.booking.tutor.id} FOR SHARE
      `;
      meetLink = tutor?.meetLink ?? null;

      const paymentUpdate = await tx.payment.updateMany({
        where: { id: paymentId, status: "SUBMITTED" },
        data: {
          status: "HELD",
          confirmedAt: now,
          confirmedById: adminId,
          commission: split.commission,
          tutorPayout: split.tutorPayout,
          providerRef: payment.trxId,
        },
      });

      if (paymentUpdate.count === 0) {
        throw new ApiError(
          "STATUS_CHANGED",
          "Someone else just reviewed this payment. Refresh the queue to see its current state.",
          409,
        );
      }

      const bookingUpdate = await tx.booking.updateMany({
        where: { id: payment.booking.id, status: "PAYMENT_SUBMITTED" },
        data: {
          status: "CONFIRMED",
          meetLink,
          holdExpiresAt: null,
          paymentReviewExpiresAt: null,
        },
      });

      if (bookingUpdate.count === 0) {
        throw new ApiError(
          "STATUS_CHANGED",
          "Someone else just reviewed this payment. Refresh the queue to see its current state.",
          409,
        );
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "PAYMENT_CONFIRMED",
          entityType: "Payment",
          entityId: paymentId,
          metadata: {
            bookingId: payment.booking.id,
            bookingCode: payment.booking.code,
            amount: payment.amount,
            amountDue: payment.amountDue,
            claimedAmount: payment.claimedAmount,
            commission: split.commission,
            commissionPercent: payment.booking.commissionPercent,
            tutorPayout: split.tutorPayout,
            trxId: payment.trxId,
            provider: payment.provider,
            ...(otherUses.length > 0
              ? { trxIdAlsoOn: otherUses.map((u) => u.label) }
              : {}),
            ...(restriction ? { tutorRestriction: restriction } : {}),
            ...(options.statement ? { via: "bkash-statement", statement: options.statement } : {}),
          },
        },
      });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  await sendPaymentConfirmedEmails({
    bookingId: payment.booking.id,
    bookingCode: payment.booking.code,
    student: payment.booking.student,
    tutor: {
      id: payment.booking.tutor.user.id,
      name: payment.booking.tutor.user.name,
      email: payment.booking.tutor.user.email,
    },
    courseName: payment.booking.courseName,
    startAtLabel: dhakaDateTime.format(payment.booking.startAt),
    amount: payment.amount,
    tutorPayout: split.tutorPayout,
    meetLink,
    client,
  }).catch((error: unknown) => {
    logger.error("Could not send payment confirmation emails", error, {
      paymentId,
      bookingId: payment.booking.id,
    });
  });

  return {
    paymentId,
    bookingId: payment.booking.id,
    alreadyConfirmed: false,
    commission: split.commission,
    tutorPayout: split.tutorPayout,
    meetLink,
  };
}

export type RejectPaymentResult = {
  paymentId: string;
  bookingId: string;
  status: "FAILED" | "REFUND_PENDING";
  refundAmount: number;
};

export async function rejectPayment(
  adminId: string,
  paymentId: string,
  input: RejectPaymentInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<RejectPaymentResult> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();
  const reason = input.reason.trim();

  const payment = await getPaymentContext(client, paymentId);
  if (!payment) {
    throw new ApiError(
      "PAYMENT_NOT_FOUND",
      "We couldn't find that payment. Refresh the queue and try again.",
      404,
    );
  }

  if (payment.status !== "SUBMITTED") {
    throw new ApiError(
      "PAYMENT_NOT_SUBMITTED",
      "This payment isn't waiting for a decision any more. Refresh the queue.",
      409,
    );
  }

  const nextStatus = input.moneyReceived ? "REFUND_PENDING" : "FAILED";
  if (!canTransitionPayment(payment.status, nextStatus)) {
    throw new ApiError(
      "ILLEGAL_PAYMENT_TRANSITION",
      "That payment can't be rejected from its current state.",
      409,
    );
  }

  const received = input.receivedAmount ?? payment.amountDue;
  if (input.moneyReceived && received > payment.amountDue) {
    throw new ApiError(
      "INVALID_RECEIVED_AMOUNT",
      `The amount received can't be more than ৳${payment.amountDue}.`,
      400,
    );
  }
  const refundAmount = input.moneyReceived ? received : 0;
  let refundId: string | null = null;

  await client.$transaction(
    async (tx) => {
      const bookingUpdate = await tx.booking.updateMany({
        where: { id: payment.booking.id, status: "PAYMENT_SUBMITTED" },
        data: {
          status: "EXPIRED",
          cancelledAt: now,
          cancellationReason: "PAYMENT_REJECTED",
          holdExpiresAt: null,
          paymentReviewExpiresAt: null,
        },
      });

      if (bookingUpdate.count === 0) {
        throw new ApiError(
          "STATUS_CHANGED",
          "Someone else just reviewed this payment. Refresh the queue to see its current state.",
          409,
        );
      }

      const paymentUpdate = await tx.payment.updateMany({
        where: { id: paymentId, status: "SUBMITTED" },
        data: {
          status: nextStatus,
          rejectionReason: reason,
        },
      });

      if (paymentUpdate.count === 0) {
        throw new ApiError(
          "STATUS_CHANGED",
          "Someone else just reviewed this payment. Refresh the queue to see its current state.",
          409,
        );
      }

      if (input.moneyReceived && refundAmount > 0) {
        const refund = await tx.refund.create({
          data: {
            bookingId: payment.booking.id,
            paymentId,
            kind: "SESSION",
            amount: refundAmount,
            status: "PENDING",
            reason: `Payment rejected: ${reason}`,
          },
          select: { id: true },
        });
        refundId = refund.id;
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "PAYMENT_REJECTED",
          entityType: "Payment",
          entityId: paymentId,
          metadata: {
            bookingId: payment.booking.id,
            bookingCode: payment.booking.code,
            amount: payment.amount,
            amountDue: payment.amountDue,
            moneyReceived: input.moneyReceived,
            refundId,
            refundAmount,
            reason,
          },
        },
      });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  await sendPaymentRejectedEmail({
    bookingId: payment.booking.id,
    bookingCode: payment.booking.code,
    student: payment.booking.student,
    reason,
    refundAmount,
    client,
  });

  return {
    paymentId,
    bookingId: payment.booking.id,
    status: nextStatus,
    refundAmount,
  };
}

export type CancellationResult = {
  bookingId: string;
  bookingCode: string;
  status: "CANCELLED";
  amounts: CancellationAmounts;
  refundIds: string[];
  payoutId: string | null;
};

function assertTermsTransition(terms: CancellationTerms): void {
  if (
    terms.refundPercent < 0 ||
    terms.refundPercent > 100 ||
    terms.tutorCompPercent < 0 ||
    terms.tutorCompPercent > 100
  ) {
    throw new Error("Cancellation percentages must stay between 0 and 100.");
  }
}

/**
 * Cancel a CONFIRMED booking and create the refund/payout rows in one
 * transaction. The student page shows the quote from the same pure functions,
 * and the server recomputes it so a boundary cannot be gamed.
 */
export async function cancelConfirmedBooking(
  actorId: string,
  bookingId: string,
  cancelledBy: "STUDENT" | "TUTOR" | "ADMIN",
  options: {
    note?: string;
    now?: Date;
    /**
     * False when the cancellation is not the tutor's doing, such as a group
     * class that didn't reach its minimum (D049). Keeps search ranking fair.
     */
    countAgainstTutor?: boolean;
    /**
     * The team cancelling for the student or tutor who asked. `cancelledBy`
     * still picks the refund rule; the actor must be an admin.
     */
    byAdmin?: boolean;
  } = {},
  client: DbClient = prisma,
): Promise<CancellationResult> {
  const now = options.now ?? new Date();

  const booking = await client.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      code: true,
      status: true,
      startAt: true,
      sessionFee: true,
      studentId: true,
      tutorId: true,
      cohortId: true,
      student: { select: { id: true, name: true, email: true } },
      tutor: {
        select: {
          userId: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
      payment: { select: { id: true, status: true, amountDue: true } },
    },
  });

  if (!booking) {
    throw new ApiError(
      "BOOKING_NOT_FOUND",
      "We couldn't find that booking. Refresh the page and try again.",
      404,
    );
  }

  const byAdmin = options.byAdmin === true || cancelledBy === "ADMIN";

  if (!byAdmin && cancelledBy === "STUDENT" && booking.studentId !== actorId) {
    throw new ApiError(
      "BOOKING_NOT_FOUND",
      "We couldn't find that booking. It may belong to another account.",
      404,
    );
  }

  if (!byAdmin && cancelledBy === "TUTOR" && booking.tutor.userId !== actorId) {
    throw new ApiError(
      "BOOKING_NOT_FOUND",
      "We couldn't find that booking. It may belong to another account.",
      404,
    );
  }

  if (byAdmin) {
    await requireAdminActor(actorId, client);
  }

  // A tutor who can't teach misses the whole class, not one seat.
  if (options.byAdmin && cancelledBy === "TUTOR" && booking.cohortId) {
    throw new ApiError(
      "CANCEL_WHOLE_CLASS",
      "This is one seat in a group class. If the tutor can't teach it, cancel the whole class from Group classes.",
      409,
    );
  }

  if (booking.status !== "CONFIRMED") {
    throw new ApiError(
      "CANNOT_CANCEL_CONFIRMED",
      "This session is no longer confirmed, so it can't be cancelled here. Refresh the page.",
      409,
    );
  }

  // Once a class has started, a missed or broken session is a no-show or a
  // dispute, not a cancellation with a refund. The team can still cancel.
  if (cancelledBy !== "ADMIN" && booking.startAt <= now) {
    throw new ApiError(
      "SESSION_STARTED",
      "This session has already started, so it can't be cancelled here. If something went wrong, report a problem from the booking page after it ends.",
      409,
    );
  }

  const terms =
    cancelledBy === "STUDENT"
      ? studentCancellationTerms(booking.startAt, now)
      : cancelledBy === "TUTOR"
        ? TUTOR_CANCELLED_TERMS
        : ADMIN_CANCELLED_TERMS;
  assertTermsTransition(terms);

  const amounts = computeCancellationAmounts({
    amountDue: booking.payment?.amountDue ?? booking.sessionFee,
    sessionFee: booking.sessionFee,
    terms,
  });
  const reasonLabel = cancellationRuleLabel(terms);

  const refundIds: string[] = [];
  let payoutId: string | null = null;

  await client.$transaction(
    async (tx) => {
      const bookingUpdate = await tx.booking.updateMany({
        where: {
          id: booking.id,
          status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
        },
        data: {
          status: "CANCELLED",
          cancelledAt: now,
          cancellationReason: terms.cancellationReason,
          cancellationNote: options.note?.trim() || null,
        },
      });

      if (bookingUpdate.count === 0) {
        throw new ApiError(
          "STATUS_CHANGED",
          "This booking changed while you were cancelling. Please refresh and check the page.",
          409,
        );
      }

      if (cancelledBy === "TUTOR" && options.countAgainstTutor !== false) {
        await tx.tutorProfile.update({
          where: { id: booking.tutorId },
          data: { sessionsCancelled: { increment: 1 } },
        });
      }

      if (amounts.refundAmount > 0 && booking.payment) {
        const refund = await tx.refund.create({
          data: {
            bookingId: booking.id,
            paymentId: booking.payment.id,
            kind: "SESSION",
            amount: amounts.refundAmount,
            status: "PENDING",
            reason: reasonLabel,
          },
          select: { id: true },
        });
        refundIds.push(refund.id);
      }

      if (amounts.goodwill > 0 && booking.payment) {
        const goodwill = await tx.refund.create({
          data: {
            bookingId: booking.id,
            paymentId: booking.payment.id,
            kind: "GOODWILL",
            amount: amounts.goodwill,
            status: "PENDING",
            reason: "Goodwill for the disruption",
          },
          select: { id: true },
        });
        refundIds.push(goodwill.id);
      }

      if (amounts.tutorCompensation > 0) {
        const payout = await tx.payout.create({
          data: {
            bookingId: booking.id,
            tutorId: booking.tutorId,
            amount: amounts.tutorCompensation,
            status: "PENDING",
            notes: `Tutor compensation: ${reasonLabel}`,
          },
          select: { id: true },
        });
        payoutId = payout.id;
      }

      if (amounts.refundAmount > 0 && booking.payment) {
        await tx.payment.updateMany({
          where: {
            id: booking.payment.id,
            status: { in: ["HELD", "PARTIALLY_REFUNDED"] },
          },
          data: { status: "REFUND_PENDING" },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          action: "BOOKING_CANCELLED",
          entityType: "Booking",
          entityId: booking.id,
          metadata: {
            bookingCode: booking.code,
            cancelledBy,
            byAdmin,
            rule: terms.key,
            amountDue: amounts.amountDue,
            sessionFee: amounts.sessionFee,
            refundAmount: amounts.refundAmount,
            goodwill: amounts.goodwill,
            tutorCompensation: amounts.tutorCompensation,
            platformRetained: amounts.platformRetained,
            refundIds,
            payoutId,
            note: options.note?.trim() || null,
          },
        },
      });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  const recipients: Array<{
    recipient: "student" | "tutor";
    user: { id: string; name: string; email: string };
  }> = [
    { recipient: "student", user: booking.student },
    { recipient: "tutor", user: booking.tutor.user },
  ];

  await Promise.all(
    recipients.map((entry) =>
      sendBookingCancelledEmail({
        bookingId: booking.id,
        bookingCode: booking.code,
        recipient: entry.recipient,
        user: entry.user,
        reason: reasonLabel,
        refundAmount: amounts.refundAmount,
        goodwill: amounts.goodwill,
        client,
      }).catch((error: unknown) => {
        logger.error("Could not send cancellation email", error, {
          bookingId: booking.id,
          recipient: entry.recipient,
        });
      }),
    ),
  );

  return {
    bookingId: booking.id,
    bookingCode: booking.code,
    status: "CANCELLED",
    amounts,
    refundIds,
    payoutId,
  };
}

export type RefundPaidResult = {
  refundId: string;
  paymentId: string;
  refundedAmount: number;
  paymentStatus: string;
};

/**
 * One bKash transfer pays one thing (D062). A refund TrxID may be shared by
 * the refunds of one booking (session refund and goodwill sent together), but
 * never with another booking's refund, any payout, or any student payment.
 */
async function assertRefundTrxIdUnused(
  trxId: string,
  bookingId: string,
  client: Prisma.TransactionClient | DbClient,
): Promise<void> {
  const [refund, payout, payment] = await Promise.all([
    client.refund.findFirst({
      where: { trxId, bookingId: { not: bookingId } },
      select: { booking: { select: { code: true } } },
    }),
    client.payout.findFirst({
      where: { trxId },
      select: { booking: { select: { code: true } } },
    }),
    client.payment.findFirst({
      where: { OR: [{ trxId }, { providerRef: trxId }] },
      select: { booking: { select: { code: true } } },
    }),
  ]);

  const clash = refund
    ? `a refund on ${refund.booking.code}`
    : payout
      ? `a tutor payout on ${payout.booking.code}`
      : payment
        ? `the student payment on ${payment.booking.code}`
        : null;

  if (clash) {
    throw new ApiError(
      "TRX_ID_ALREADY_USED",
      `That transaction ID is already recorded for ${clash}. Check the bKash app for the ID of this refund.`,
      409,
    );
  }
}

export async function markRefundPaid(
  adminId: string,
  refundId: string,
  input: { trxId: string; note?: string },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<RefundPaidResult> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();
  const trxId = input.trxId.trim().replace(/\s+/g, "").toUpperCase();

  const refund = await client.refund.findUnique({
    where: { id: refundId },
    select: {
      id: true,
      kind: true,
      amount: true,
      status: true,
      paymentId: true,
      bookingId: true,
      booking: { select: { code: true } },
      payment: {
        select: {
          id: true,
          status: true,
          amountDue: true,
          refundedAmount: true,
          booking: {
            select: {
              id: true,
              student: { select: { id: true, name: true, email: true } },
            },
          },
        },
      },
    },
  });

  if (!refund) {
    throw new ApiError(
      "REFUND_NOT_FOUND",
      "We couldn't find that refund. Refresh the queue and try again.",
      404,
    );
  }

  if (refund.status !== "PENDING") {
    throw new ApiError(
      "REFUND_ALREADY_PROCESSED",
      "This refund has already been marked paid or failed. Refresh the queue.",
      409,
    );
  }

  if (!canTransitionRefund(refund.status, "PAID")) {
    throw new ApiError(
      "ILLEGAL_REFUND_TRANSITION",
      "That refund can't move to paid from its current state.",
      409,
    );
  }

  let refundedAmount = refund.payment.refundedAmount;
  let paymentStatus: string = refund.payment.status;

  await client.$transaction(
    async (tx) => {
      // Same lock as payouts: two sends with one TrxID wait for each other.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trx:${trxId}`}))`;
      await assertRefundTrxIdUnused(trxId, refund.bookingId, tx);

      let nextTotal: number | null = null;

      if (refund.kind === "SESSION") {
        const paid = await tx.refund.aggregate({
          where: {
            paymentId: refund.paymentId,
            kind: "SESSION",
            status: "PAID",
          },
          _sum: { amount: true },
        });

        try {
          nextTotal = addSessionRefund(
            paid._sum.amount ?? 0,
            refund.amount,
            refund.payment.amountDue,
          );
        } catch {
          throw new ApiError(
            "REFUND_EXCEEDS_AMOUNT",
            "That refund would return more than the student paid. Check the amount before marking it paid.",
            409,
          );
        }
      }

      const update = await tx.refund.updateMany({
        where: { id: refundId, status: "PENDING" },
        data: {
          status: "PAID",
          trxId,
          processedById: adminId,
          processedAt: now,
          notes: input.note?.trim() || null,
        },
      });

      if (update.count === 0) {
        throw new ApiError(
          "REFUND_ALREADY_PROCESSED",
          "Someone else just processed this refund. Refresh the queue.",
          409,
        );
      }

      if (nextTotal !== null) {
        refundedAmount = nextTotal;
        paymentStatus = paymentStatusAfterRefund(
          nextTotal,
          refund.payment.amountDue,
        );

        await tx.payment.update({
          where: { id: refund.paymentId },
          data: {
            refundedAmount: nextTotal,
            status: paymentStatus as PaymentStatus,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "REFUND_PAID",
          entityType: "Refund",
          entityId: refundId,
          metadata: {
            bookingId: refund.bookingId,
            bookingCode: refund.booking.code,
            paymentId: refund.paymentId,
            kind: refund.kind,
            amount: refund.amount,
            trxId,
            refundedAmount,
            paymentStatus,
          },
        },
      });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  await sendRefundIssuedEmail({
    bookingId: refund.bookingId,
    bookingCode: refund.booking.code,
    refundId: refund.id,
    student: refund.payment.booking.student,
    amount: refund.amount,
    kind: refund.kind,
    trxId,
    client,
  });

  return {
    refundId,
    paymentId: refund.paymentId,
    refundedAmount,
    paymentStatus,
  };
}

export type PayoutPaidResult = {
  payoutId: string;
  bookingId: string;
  paymentStatus: string;
};

export type TrxClient = Pick<DbClient, "refund" | "payout" | "payment" | "payoutTransfer">;

/**
 * One bKash transfer pays one thing (D079, as D062 for refunds). A payout
 * TrxID may be shared by payouts to the same tutor (one transfer for several
 * classes, as in the weekly batch), but never with another tutor's payout,
 * any refund, or any student payment.
 */
export async function assertPayoutTrxIdUnused(
  trxId: string,
  tutorId: string,
  client: TrxClient,
): Promise<void> {
  const [payout, refund, payment, transfer] = await Promise.all([
    client.payout.findFirst({
      where: { trxId, tutorId: { not: tutorId } },
      select: { booking: { select: { code: true } } },
    }),
    client.refund.findFirst({
      where: { trxId },
      select: { booking: { select: { code: true } } },
    }),
    client.payment.findFirst({
      where: { OR: [{ trxId }, { providerRef: trxId }] },
      select: { booking: { select: { code: true } } },
    }),
    // A weekly batch send (D081) is one transfer for one tutor in one week.
    client.payoutTransfer.findFirst({
      where: { trxId, tutorId: { not: tutorId } },
      select: { tutor: { select: { user: { select: { name: true } } } } },
    }),
  ]);

  const clash = payout
    ? `another tutor's payout on ${payout.booking.code}`
    : transfer
      ? `the weekly payout to ${transfer.tutor.user.name}`
      : refund
      ? `a refund on ${refund.booking.code}`
      : payment
        ? `the student payment on ${payment.booking.code}`
        : null;

  if (clash) {
    throw new ApiError(
      "TRX_ID_ALREADY_USED",
      `That transaction ID is already recorded for ${clash}. Check the bKash app for the ID of this payout.`,
      409,
    );
  }
}

export async function markPayoutPaid(
  adminId: string,
  payoutId: string,
  input: {
    trxId: string;
    note?: string;
    /** The payout number the admin was shown. */
    toNumber: string | null;
    /** The admin saw the hold and pays anyway. */
    overrideHold?: boolean;
    seenHold?: string;
  },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<PayoutPaidResult> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();
  const trxId = input.trxId.trim().replace(/\s+/g, "").toUpperCase();

  const payout = await client.payout.findUnique({
    where: { id: payoutId },
    select: {
      id: true,
      amount: true,
      status: true,
      bookingId: true,
      tutorId: true,
      transfer: { select: { status: true } },
      booking: {
        select: {
          id: true,
          code: true,
          payment: { select: { id: true, status: true } },
        },
      },
      tutor: {
        select: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  if (!payout) {
    throw new ApiError(
      "PAYOUT_NOT_FOUND",
      "We couldn't find that payout. Refresh the queue and try again.",
      404,
    );
  }

  if (payout.status !== "PENDING") {
    throw new ApiError(
      "PAYOUT_ALREADY_PROCESSED",
      "This payout isn't pending any more. Refresh the queue to see its state.",
      409,
    );
  }

  if (!canTransitionPayout(payout.status, "PAID")) {
    throw new ApiError(
      "ILLEGAL_PAYOUT_TRANSITION",
      "That payout can't move to paid from its current state.",
      409,
    );
  }

  if (payout.transfer?.status === "PENDING") {
    throw new ApiError(
      "PAYOUT_IN_BATCH",
      "This payout is in this week's batch. Send it there with the tutor's other classes.",
      409,
    );
  }

  let paymentStatus = "HELD";

  await client.$transaction(
    async (tx) => {
      // Two admins entering the same TrxID at once wait for each other here,
      // so the second one sees the first one's payout.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trx:${trxId}`}))`;
      await assertPayoutTrxIdUnused(trxId, payout.tutorId, tx);

      const tutor = await tx.tutorProfile.findUniqueOrThrow({
        where: { id: payout.tutorId },
        select: {
          status: true,
          payoutNumber: true,
          payoutConfirmedAt: true,
          payoutChangedAt: true,
          user: { select: { isBanned: true, suspendedUntil: true, fraudWatchAt: true } },
        },
      });
      if (tutor.payoutNumber !== input.toNumber) {
        throw new ApiError(
          "PAYOUT_NUMBER_CHANGED",
          "This tutor's payout number changed since you opened the page. Refresh and check the new number.",
          409,
        );
      }
      const { dispute } = await tx.booking.findUniqueOrThrow({
        where: { id: payout.bookingId },
        select: { dispute: { select: { status: true } } },
      });
      const hold = payoutHoldReason(
        { tutor, user: tutor.user, disputeOpen: dispute?.status === "OPEN" },
        now,
      );
      const seen = input.seenHold === undefined || (hold !== null && input.seenHold === PAYOUT_HOLD_LABELS[hold]);
      if (hold && !(input.overrideHold && seen)) {
        throw new ApiError(
          "PAYOUT_ON_HOLD",
          `On hold: ${PAYOUT_HOLD_LABELS[hold].toLowerCase()}. Tick the box to pay anyway.`,
          409,
        );
      }

      const update = await tx.payout.updateMany({
        where: {
          id: payoutId,
          status: "PENDING",
          OR: [{ transferId: null }, { transfer: { status: { not: "PENDING" } } }],
        },
        data: {
          status: "PAID",
          trxId,
          markedPaidById: adminId,
          paidAt: now,
          notes: input.note?.trim() || null,
        },
      });

      if (update.count === 0) {
        throw new ApiError(
          "PAYOUT_ALREADY_PROCESSED",
          "Someone else just processed this payout. Refresh the queue.",
          409,
        );
      }

      const refundCount = await tx.refund.count({
        where: { bookingId: payout.bookingId, kind: "SESSION" },
      });

      paymentStatus = refundCount > 0 ? "PARTIALLY_REFUNDED" : "RELEASED";

      if (payout.booking.payment) {
        await tx.payment.update({
          where: { id: payout.booking.payment.id },
          data: { status: paymentStatus as PaymentStatus },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "PAYOUT_PAID",
          entityType: "Payout",
          entityId: payoutId,
          metadata: {
            bookingId: payout.bookingId,
            bookingCode: payout.booking.code,
            amount: payout.amount,
            trxId,
            toNumber: input.toNumber,
            ...(hold ? { holdOverridden: hold } : {}),
            refundsExist: refundCount > 0,
            paymentStatus,
          },
        },
      });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  await sendPayoutSentEmail({
    bookingId: payout.bookingId,
    bookingCode: payout.booking.code,
    payoutId: payout.id,
    tutor: payout.tutor.user,
    amount: payout.amount,
    trxId,
    client,
  });

  return {
    payoutId,
    bookingId: payout.bookingId,
    paymentStatus,
  };
}

export type NoShowResult = {
  bookingId: string;
  party: "STUDENT" | "TUTOR";
  amounts: CancellationAmounts;
  refundIds: string[];
  payoutId: string | null;
  strikeId: string | null;
};

/**
 * Admin declares a no-show (D014). Only CONFIRMED bookings are eligible. A
 * tutor no-show creates a NO_SHOW strike and the platform-funded goodwill;
 * a student no-show refunds nothing and pays the tutor as for a completed session (D049).
 */
export async function markNoShow(
  adminId: string,
  bookingId: string,
  input: { party: "STUDENT" | "TUTOR"; note?: string },
  options: {
    now?: Date;
    /**
     * Set false for every seat after the first when a whole group class is
     * refunded for one tutor absence, so the tutor gets one strike, not one
     * per student (D062).
     */
    recordStrike?: boolean;
  } = {},
  client: DbClient = prisma,
): Promise<NoShowResult> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();

  const booking = await client.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      code: true,
      status: true,
      startAt: true,
      sessionFee: true,
      commissionPercent: true,
      tutorId: true,
      studentId: true,
      student: { select: { id: true, name: true, email: true } },
      tutor: {
        select: {
          id: true,
          userId: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
      payment: { select: { id: true, status: true, amountDue: true } },
    },
  });

  if (!booking) {
    throw new ApiError(
      "BOOKING_NOT_FOUND",
      "We couldn't find that booking. Refresh the page and try again.",
      404,
    );
  }

  // After the session ends the cron moves it to COMPLETION_PENDING, which is
  // exactly when a no-show is usually reported (D062).
  if (booking.status !== "CONFIRMED" && booking.status !== "COMPLETION_PENDING") {
    throw new ApiError(
      "CANNOT_DECLARE_NO_SHOW",
      "No-shows can only be recorded on a confirmed booking. Refresh the page.",
      409,
    );
  }

  if (booking.startAt > now) {
    throw new ApiError(
      "SESSION_NOT_STARTED",
      "This session hasn't started yet, so nobody has missed it. Cancel the booking instead if it won't happen.",
      409,
    );
  }

  // Guided decision (D062): going against the join records, or deciding
  // without any, needs a written reason.
  const evidence = await getAttendanceEvidence(booking.id, now, client);
  const suggestedParty = evidence?.assessment.suggestedParty ?? null;
  const verdict: NoShowVerdict = evidence?.assessment.verdict ?? "NO_EVIDENCE";
  const note = input.note?.trim() ?? "";
  if (
    noShowNeedsReason({ suggestedParty }, input.party) &&
    note.length < NO_SHOW_OVERRIDE_NOTE_MIN_LENGTH
  ) {
    throw new ApiError(
      "NO_SHOW_REASON_REQUIRED",
      suggestedParty
        ? "The join records point the other way. Write a short reason (what the two people told you) before recording this."
        : "The join records don't show who missed the session. Write a short reason (what the two people told you) before recording this.",
      422,
    );
  }
  const recordStrike = options.recordStrike ?? true;

  const terms =
    input.party === "STUDENT" ? STUDENT_NO_SHOW_TERMS : TUTOR_NO_SHOW_TERMS;
  assertTermsTransition(terms);

  const baseAmounts = computeCancellationAmounts({
    amountDue: booking.payment?.amountDue ?? booking.sessionFee,
    sessionFee: booking.sessionFee,
    terms,
  });
  // Student no-show: the tutor turned up, so they get the normal completed
  // payout at this booking's own commission rate, floored the same way as a
  // completion (D049).
  const amounts =
    input.party === "STUDENT"
      ? (() => {
          // From the full fee, as a completed session is: itakitaa funds
          // any discount (D070), so what it keeps can be below zero.
          const split = completionSplit(
            booking.sessionFee,
            booking.commissionPercent,
          );
          return {
            ...baseAmounts,
            tutorCompPercent: 100 - booking.commissionPercent,
            tutorCompensation: split.tutorPayout,
            platformRetained: baseAmounts.amountDue - split.tutorPayout,
          };
        })()
      : baseAmounts;
  const reasonLabel = cancellationRuleLabel(terms);

  const refundIds: string[] = [];
  let payoutId: string | null = null;
  let strikeId: string | null = null;

  await client.$transaction(
    async (tx) => {
      const bookingUpdate = await tx.booking.updateMany({
        where: {
          id: booking.id,
          status: { in: ["CONFIRMED", "COMPLETION_PENDING"] },
        },
        data: {
          status: "CANCELLED",
          cancelledAt: now,
          cancellationReason: terms.cancellationReason,
          cancellationNote: input.note?.trim() || null,
        },
      });

      if (bookingUpdate.count === 0) {
        throw new ApiError(
          "STATUS_CHANGED",
          "This booking changed while you were recording the no-show. Refresh the page.",
          409,
        );
      }

      // A student no-show isn't the tutor's cancellation, and a whole group
      // class counts once.
      if (input.party === "TUTOR" && recordStrike) {
        await tx.tutorProfile.update({
          where: { id: booking.tutorId },
          data: { sessionsCancelled: { increment: 1 } },
        });
      }

      if (amounts.refundAmount > 0 && booking.payment) {
        const refund = await tx.refund.create({
          data: {
            bookingId: booking.id,
            paymentId: booking.payment.id,
            kind: "SESSION",
            amount: amounts.refundAmount,
            status: "PENDING",
            reason: reasonLabel,
          },
          select: { id: true },
        });
        refundIds.push(refund.id);
      }

      if (amounts.goodwill > 0 && booking.payment) {
        const goodwill = await tx.refund.create({
          data: {
            bookingId: booking.id,
            paymentId: booking.payment.id,
            kind: "GOODWILL",
            amount: amounts.goodwill,
            status: "PENDING",
            reason: "Goodwill for the disruption",
          },
          select: { id: true },
        });
        refundIds.push(goodwill.id);
      }

      if (amounts.tutorCompensation > 0) {
        const payout = await tx.payout.create({
          data: {
            bookingId: booking.id,
            tutorId: booking.tutorId,
            amount: amounts.tutorCompensation,
            status: "PENDING",
            notes: `Tutor compensation: ${reasonLabel}`,
          },
          select: { id: true },
        });
        payoutId = payout.id;
      } else {
        await tx.payout.updateMany({
          where: {
            bookingId: booking.id,
            status: { in: ["PENDING", "ON_HOLD"] },
          },
          data: { status: "CANCELLED" },
        });
      }

      if (amounts.refundAmount > 0 && booking.payment) {
        await tx.payment.updateMany({
          where: {
            id: booking.payment.id,
            status: { in: ["HELD", "PARTIALLY_REFUNDED"] },
          },
          data: { status: "REFUND_PENDING" },
        });
      }

      if (input.party === "TUTOR" && recordStrike) {
        const strike = await tx.strike.create({
          data: {
            userId: booking.tutor.userId,
            type: "NO_SHOW",
            reason:
              input.note?.trim() ||
              "Tutor did not join a confirmed session (admin-declared).",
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
          action:
            input.party === "STUDENT" ? "STUDENT_NO_SHOW" : "TUTOR_NO_SHOW",
          entityType: "Booking",
          entityId: booking.id,
          metadata: {
            bookingCode: booking.code,
            party: input.party,
            rule: terms.key,
            amountDue: amounts.amountDue,
            refundAmount: amounts.refundAmount,
            goodwill: amounts.goodwill,
            tutorCompensation: amounts.tutorCompensation,
            platformRetained: amounts.platformRetained,
            refundIds,
            payoutId,
            strikeId,
            note: input.note?.trim() || null,
            evidenceVerdict: verdict,
            suggestedParty,
            followedSuggestion: suggestedParty === input.party,
          },
        },
      });
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  await Promise.all([
    sendBookingCancelledEmail({
      bookingId: booking.id,
      bookingCode: booking.code,
      recipient: "student",
      user: booking.student,
      reason: reasonLabel,
      refundAmount: amounts.refundAmount,
      goodwill: amounts.goodwill,
      client,
    }).catch((error: unknown) => {
      logger.error("Could not send no-show email to student", error, {
        bookingId: booking.id,
      });
    }),
    sendBookingCancelledEmail({
      bookingId: booking.id,
      bookingCode: booking.code,
      recipient: "tutor",
      user: booking.tutor.user,
      reason: reasonLabel,
      refundAmount: amounts.refundAmount,
      goodwill: amounts.goodwill,
      client,
    }).catch((error: unknown) => {
      logger.error("Could not send no-show email to tutor", error, {
        bookingId: booking.id,
      });
    }),
  ]);

  return {
    bookingId: booking.id,
    party: input.party,
    amounts,
    refundIds,
    payoutId,
    strikeId,
  };
}

export type ExpirePaymentReviewsResult = { expired: number };

/**
 * Cron task: expire submitted payments whose 12-hour review window passed.
 * The guarded booking update means two runs create exactly one refund and one
 * admin alert per booking (D008, D020).
 */
export async function expirePaymentReviews(
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<ExpirePaymentReviewsResult> {
  const now = options.now ?? new Date();

  const due = await client.booking.findMany({
    where: {
      status: "PAYMENT_SUBMITTED",
      paymentReviewExpiresAt: { lte: now },
    },
    select: {
      id: true,
      code: true,
      student: { select: { name: true } },
      tutor: { select: { user: { select: { name: true } } } },
      payment: { select: { id: true, amountDue: true } },
    },
    take: 200,
  });

  let expired = 0;

  for (const booking of due) {
    if (!booking.payment) continue;

    let refundId: string | null = null;
    let didExpire = false;

    await client.$transaction(
      async (tx) => {
        const bookingUpdate = await tx.booking.updateMany({
          where: {
            id: booking.id,
            status: "PAYMENT_SUBMITTED",
            paymentReviewExpiresAt: { lte: now },
          },
          data: {
            status: "EXPIRED",
            cancelledAt: now,
            cancellationReason: "PAYMENT_REVIEW_EXPIRED",
            holdExpiresAt: null,
          },
        });

        if (bookingUpdate.count === 0) return;

        await tx.payment.updateMany({
          where: { id: booking.payment!.id, status: "SUBMITTED" },
          data: { status: "REFUND_PENDING" },
        });

        if (booking.payment!.amountDue > 0) {
          const refund = await tx.refund.create({
            data: {
              bookingId: booking.id,
              paymentId: booking.payment!.id,
              kind: "SESSION",
              amount: booking.payment!.amountDue,
              status: "PENDING",
              reason: `${CANCELLATION_TERMS_LABEL.PAYMENT_REVIEW_EXPIRED}: the payment was never verified. Check the bKash statement for the amount before sending.`,
            },
            select: { id: true },
          });
          refundId = refund.id;
        }

        await tx.auditLog.create({
          data: {
            actorId: null,
            action: "PAYMENT_REVIEW_EXPIRED",
            entityType: "Booking",
            entityId: booking.id,
            metadata: {
              bookingCode: booking.code,
              paymentId: booking.payment!.id,
              amountDue: booking.payment!.amountDue,
              refundId,
            },
          },
        });

        didExpire = true;
      },
      { maxWait: 5_000, timeout: 20_000 },
    );

    if (!didExpire) continue;
    expired += 1;

    await sendPaymentReviewExpiredAdminEmail({
      bookingId: booking.id,
      bookingCode: booking.code,
      studentName: booking.student.name,
      tutorName: booking.tutor.user.name,
      amountDue: booking.payment.amountDue,
      refundId,
      client,
    });
  }

  return { expired };
}

export type BookingRefundsPaidResult = {
  bookingId: string;
  refundIds: string[];
  total: number;
};

/**
 * Marks every pending refund on one booking as sent with a single bKash TrxID
 * (D062), for when the session refund and goodwill went out as one transfer.
 * Each row still goes through `markRefundPaid`, so its guards, payment totals,
 * audit row and email are unchanged.
 */
export async function markBookingRefundsPaid(
  adminId: string,
  bookingId: string,
  input: { trxId: string; refundIds: string[] },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<BookingRefundsPaidResult> {
  await requireAdminActor(adminId, client);

  const pending = await client.refund.findMany({
    where: { bookingId, status: "PENDING" },
    orderBy: { createdAt: "asc" },
    select: { id: true, amount: true },
  });

  const expected = [...input.refundIds].sort().join(",");
  const actual = pending.map((r) => r.id).sort().join(",");
  if (pending.length === 0 || expected !== actual) {
    throw new ApiError(
      "REFUNDS_CHANGED",
      "The refunds on this booking changed since you opened the queue. Refresh and check the total again.",
      409,
    );
  }

  for (const refund of pending) {
    await markRefundPaid(adminId, refund.id, { trxId: input.trxId }, options, client);
  }

  return {
    bookingId,
    refundIds: pending.map((r) => r.id),
    total: pending.reduce((sum, r) => sum + r.amount, 0),
  };
}
