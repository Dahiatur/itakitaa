import type { PrismaClient } from "@prisma/client";
import {
  DISPUTE_STATEMENTS_PER_PERSON,
  disputeOutcomeLabels,
  type DisputeOutcomeValue,
} from "@/config/completion";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import {
  defaultDisputeAmounts,
  validateDisputeSplit,
  type DisputeBookingStatus,
} from "@/lib/disputes";
import type { ResolveDisputeInput } from "@/lib/validation/admin";

export type DbClient = PrismaClient;

const disputeResolutionSelect = {
  id: true,
  status: true,
  bookingId: true,
  openedById: true,
  createdAt: true,
  booking: {
    select: {
      id: true,
      code: true,
      status: true,
      studentId: true,
      tutorId: true,
      disputedAt: true,
      payment: {
        select: {
          id: true,
          status: true,
          amountDue: true,
          tutorPayout: true,
          commission: true,
        },
      },
      payout: { select: { id: true, status: true } },
      refunds: { select: { id: true }, take: 1 },
    },
  },
} as const;

async function requireAdminActor(
  adminId: string,
  client: DbClient,
): Promise<void> {
  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });

  if (!admin || admin.role !== "ADMIN") {
    throw new ApiError(
      "FORBIDDEN",
      "That area is only for the itakitaa team.",
      403,
    );
  }
}

function conflict(code: string, message: string): ApiError {
  return new ApiError(code, message, 409);
}

export type ResolveDisputeResult = {
  disputeId: string;
  bookingId: string;
  bookingCode: string;
  bookingStatus: DisputeBookingStatus;
  outcome: DisputeOutcomeValue;
  refundAmount: number;
  payoutAmount: number;
  refundId: string | null;
  payoutId: string | null;
  message: string;
};

/**
 * Closes one open dispute and moves the held money exactly once. The guarded
 * booking and dispute updates make a double submit a safe conflict instead of
 * a second refund or payout.
 */
export async function resolveDispute(
  adminId: string,
  disputeId: string,
  input: ResolveDisputeInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<ResolveDisputeResult> {
  await requireAdminActor(adminId, client);
  const now = options.now ?? new Date();

  const dispute = await client.dispute.findUnique({
    where: { id: disputeId },
    select: disputeResolutionSelect,
  });

  if (!dispute) {
    throw new ApiError(
      "DISPUTE_NOT_FOUND",
      "We couldn't find that dispute. Refresh the queue and try again.",
      404,
    );
  }

  if (dispute.status !== "OPEN" || dispute.booking.status !== "DISPUTED") {
    throw conflict(
      "DISPUTE_ALREADY_RESOLVED",
      "This dispute has already been closed. Refresh the page to see the outcome.",
    );
  }

  const payment = dispute.booking.payment;

  if (!payment) {
    throw conflict(
      "PAYMENT_NOT_FOUND",
      "This booking has no payment row, so the money can't be resolved safely. Please contact support.",
    );
  }

  if (payment.status !== "HELD") {
    throw conflict(
      "PAYMENT_NOT_HELD",
      "The payment isn't held any more. Refresh the booking before resolving this dispute.",
    );
  }

  if (dispute.booking.payout) {
    throw conflict(
      "PAYOUT_ALREADY_EXISTS",
      "This booking already has a payout row. Please review it before resolving the dispute.",
    );
  }

  if (dispute.booking.refunds.length > 0) {
    throw conflict(
      "REFUND_ALREADY_EXISTS",
      "This booking already has a refund row. Please review it before resolving the dispute.",
    );
  }

  const defaults = defaultDisputeAmounts(
    input.outcome,
    payment.amountDue,
    payment.tutorPayout,
  );
  const refundAmount = input.refundAmount ?? defaults.refundAmount;
  const payoutAmount = input.payoutAmount ?? defaults.payoutAmount;
  const validation = validateDisputeSplit({
    outcome: input.outcome,
    refundAmount,
    payoutAmount,
    amountDue: payment.amountDue,
    tutorPayout: payment.tutorPayout,
  });

  if (!validation.ok) {
    throw new ApiError("INVALID_DISPUTE_AMOUNTS", validation.message, 422, {
      refundAmount: validation.message,
    });
  }

  const { split } = validation;
  const note = input.resolutionNote.trim();
  const outcomeLabel = disputeOutcomeLabels[input.outcome];

  const result = await client.$transaction(
    async (tx) => {
      const bookingUpdate = await tx.booking.updateMany({
        where: {
          id: dispute.booking.id,
          status: "DISPUTED",
          disputedAt: { not: null },
        },
        data:
          split.bookingStatus === "COMPLETED"
            ? {
                status: "COMPLETED",
                completedAt: now,
                cancellationReason: null,
                cancellationNote: null,
              }
            : {
                status: "CANCELLED",
                cancelledAt: now,
                cancellationReason: "DISPUTE_REFUND",
                cancellationNote: note,
              },
      });

      if (bookingUpdate.count === 0) {
        throw conflict(
          "BOOKING_CHANGED",
          "This booking changed while you were resolving it. Please refresh and try again.",
        );
      }

      const disputeUpdate = await tx.dispute.updateMany({
        where: { id: dispute.id, status: "OPEN" },
        data: {
          status: "RESOLVED",
          outcome: input.outcome,
          refundAmount: split.refundAmount,
          payoutAmount: split.payoutAmount,
          resolutionNote: note,
          resolvedById: adminId,
          resolvedAt: now,
        },
      });

      if (disputeUpdate.count === 0) {
        throw conflict(
          "DISPUTE_ALREADY_RESOLVED",
          "This dispute was closed by someone else. Refresh the queue.",
        );
      }

      let refundId: string | null = null;
      if (split.refundAmount > 0) {
        const refund = await tx.refund.create({
          data: {
            bookingId: dispute.booking.id,
            paymentId: payment.id,
            kind: "SESSION",
            amount: split.refundAmount,
            status: "PENDING",
            reason: `Dispute resolution: ${outcomeLabel}`,
          },
          select: { id: true },
        });
        refundId = refund.id;
      }

      let payoutId: string | null = null;
      if (split.payoutAmount > 0) {
        const payout = await tx.payout.create({
          data: {
            bookingId: dispute.booking.id,
            tutorId: dispute.booking.tutorId,
            amount: split.payoutAmount,
            status: "PENDING",
            notes: `Dispute resolution: ${outcomeLabel}`,
          },
          select: { id: true },
        });
        payoutId = payout.id;
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          commission: split.platformRetained,
          tutorPayout: split.payoutAmount,
          ...(split.refundAmount > 0 ? { status: "REFUND_PENDING" } : {}),
        },
      });

      await tx.tutorProfile.update({
        where: { id: dispute.booking.tutorId },
        data:
          split.bookingStatus === "COMPLETED"
            ? { sessionsCompleted: { increment: 1 } }
            : { sessionsCancelled: { increment: 1 } },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "DISPUTE_RESOLVED",
          entityType: "Dispute",
          entityId: dispute.id,
          metadata: {
            bookingId: dispute.booking.id,
            bookingCode: dispute.booking.code,
            outcome: input.outcome,
            bookingStatus: split.bookingStatus,
            refundAmount: split.refundAmount,
            payoutAmount: split.payoutAmount,
            platformRetained: split.platformRetained,
            refundId,
            payoutId,
            resolutionNote: note,
            templateKey: input.templateKey ?? null,
          },
        },
      });

      return { refundId, payoutId };
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  return {
    disputeId: dispute.id,
    bookingId: dispute.booking.id,
    bookingCode: dispute.booking.code,
    bookingStatus: split.bookingStatus,
    outcome: input.outcome,
    refundAmount: split.refundAmount,
    payoutAmount: split.payoutAmount,
    refundId: result.refundId,
    payoutId: result.payoutId,
    message:
      split.refundAmount > 0
        ? `Dispute closed. A ৳${split.refundAmount} refund is waiting in the refund queue.`
        : `Dispute closed. A ৳${split.payoutAmount} payout is waiting in the payout queue.`,
  };
}

export type DisputeStatementResult = {
  statementId: string;
  disputeId: string;
};

/**
 * A participant adds their side to an open dispute (D062). Either person on
 * the booking may write, up to a few statements each, until the team decides.
 */
export async function addDisputeStatement(
  userId: string,
  bookingId: string,
  input: { body: string },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<DisputeStatementResult> {
  const now = options.now ?? new Date();

  const booking = await client.booking.findFirst({
    where: {
      id: bookingId,
      OR: [{ studentId: userId }, { tutor: { userId } }],
    },
    select: {
      id: true,
      code: true,
      studentId: true,
      dispute: { select: { id: true, status: true } },
    },
  });

  if (!booking) {
    throw new ApiError(
      "BOOKING_NOT_FOUND",
      "We couldn't find that booking.",
      404,
    );
  }

  const dispute = booking.dispute;
  if (!dispute || dispute.status !== "OPEN") {
    throw conflict(
      "DISPUTE_NOT_OPEN",
      "There's no open concern on this booking any more. Refresh the page.",
    );
  }

  const written = await client.disputeStatement.count({
    where: { disputeId: dispute.id, authorId: userId },
  });
  if (written >= DISPUTE_STATEMENTS_PER_PERSON) {
    throw conflict(
      "DISPUTE_STATEMENT_LIMIT",
      "You've already sent the most we can take on this concern. Our team has everything and will be in touch.",
    );
  }

  const role = booking.studentId === userId ? "STUDENT" : "TUTOR";

  const statement = await client.$transaction(async (tx) => {
    const created = await tx.disputeStatement.create({
      data: {
        disputeId: dispute.id,
        authorId: userId,
        role,
        body: input.body.trim(),
        createdAt: now,
      },
      select: { id: true },
    });

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "DISPUTE_STATEMENT_ADDED",
        entityType: "Dispute",
        entityId: dispute.id,
        metadata: {
          bookingId: booking.id,
          bookingCode: booking.code,
          statementId: created.id,
          role,
        },
      },
    });

    return created;
  });

  return { statementId: statement.id, disputeId: dispute.id };
}
