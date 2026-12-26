import type { PaymentStatus, PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import {
  groupPayoutsByTutor,
  latestWeeklyCutoff,
  normalizeTrxId,
  PAYOUT_HOLD_LABELS,
  payoutHoldReason,
  type PayoutHoldReason,
} from "@/lib/payouts";
import { sendPayoutBatchSentEmail } from "@/lib/email/payout-emails";
import { assertPayoutTrxIdUnused } from "@/server/services/payment-service";

/**
 * Weekly payout batches (D081). After Saturday ends in Dhaka the scheduler
 * gathers every waiting payout into one send per tutor. The admin sends each
 * tutor one bKash Send Money and records its TrxID; a failed send puts that
 * tutor's payouts back to wait for next week.
 */

type DbClient = PrismaClient;

const BATCH_LOCK = "payout-batch";
const SCHEDULED_WINDOW_MS = 24 * 3_600_000;

const candidateSelect = {
  id: true,
  tutorId: true,
  amount: true,
  booking: { select: { dispute: { select: { status: true } } } },
  tutor: {
    select: {
      status: true,
      payoutNumber: true,
      payoutAccountName: true,
      payoutConfirmedAt: true,
      payoutChangedAt: true,
      payoutCheckedAt: true,
      user: { select: { isBanned: true, suspendedUntil: true, fraudWatchAt: true } },
    },
  },
} as const;

type Candidate = {
  id: string;
  tutorId: string;
  amount: number;
  booking: { dispute: { status: string } | null };
  tutor: {
    status: string;
    payoutNumber: string | null;
    payoutAccountName: string | null;
    payoutConfirmedAt: Date | null;
    payoutChangedAt: Date | null;
    payoutCheckedAt: Date | null;
    user: { isBanned: boolean; suspendedUntil: Date | null; fraudWatchAt: Date | null };
  };
};

function holdFor(candidate: Candidate, now: Date): PayoutHoldReason | null {
  return payoutHoldReason(
    {
      tutor: candidate.tutor,
      user: candidate.tutor.user,
      disputeOpen: candidate.booking.dispute?.status === "OPEN",
    },
    now,
  );
}

export type BuildBatchResult =
  | { built: true; batchId: string; transfers: number; payouts: number; total: number; held: number }
  | { built: false; reason: "ALREADY_BUILT" | "NOTHING_TO_PAY" | "OUTSIDE_WINDOW"; held: number };

/**
 * Build a batch from every waiting payout created before the cut-off. The
 * scheduler passes nothing and gets the latest Sunday cut-off, built once.
 * An admin can build early with `cutoffAt: now`. Safe to run twice.
 */
export async function buildPayoutBatch(
  options: { now?: Date; cutoffAt?: Date; createdById?: string | null } = {},
  client: DbClient = prisma,
): Promise<BuildBatchResult> {
  const now = options.now ?? new Date();
  const scheduled = !options.cutoffAt;
  const cutoffAt = options.cutoffAt ?? latestWeeklyCutoff(now);
  // The scheduler only builds on Sunday itself. Later in the week a batch
  // for that Sunday would surprise the team; they can build one by hand.
  if (scheduled && now.getTime() - cutoffAt.getTime() >= SCHEDULED_WINDOW_MS) {
    return { built: false, reason: "OUTSIDE_WINDOW", held: 0 };
  }

  return client.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${BATCH_LOCK}))`;

      if (scheduled) {
        const existing = await tx.payoutBatch.findFirst({
          where: { cutoffAt: { gte: cutoffAt } },
          select: { id: true },
        });
        if (existing) return { built: false, reason: "ALREADY_BUILT", held: 0 } as const;
      }

      const candidates: Candidate[] = await tx.payout.findMany({
        where: { status: "PENDING", transferId: null, createdAt: { lt: cutoffAt } },
        select: candidateSelect,
        orderBy: { createdAt: "asc" },
      });

      const ready = candidates.filter((c) => holdFor(c, now) === null);
      const held = candidates.length - ready.length;
      if (ready.length === 0) {
        return { built: false, reason: "NOTHING_TO_PAY", held } as const;
      }

      const tutorById = new Map(ready.map((c) => [c.tutorId, c.tutor]));
      const drafts = groupPayoutsByTutor(ready);

      const batch = await tx.payoutBatch.create({
        data: { cutoffAt, createdById: options.createdById ?? null },
        select: { id: true },
      });

      for (const draft of drafts) {
        const tutor = tutorById.get(draft.tutorId)!;
        const transfer = await tx.payoutTransfer.create({
          data: {
            batchId: batch.id,
            tutorId: draft.tutorId,
            amount: draft.amount,
            payoutCount: draft.payoutIds.length,
            toNumber: tutor.payoutNumber!,
            accountName: tutor.payoutAccountName ?? "",
            needsNameCheck: !tutor.payoutCheckedAt,
          },
          select: { id: true },
        });
        const linked = await tx.payout.updateMany({
          where: { id: { in: draft.payoutIds }, status: "PENDING", transferId: null },
          data: { transferId: transfer.id },
        });
        if (linked.count !== draft.payoutIds.length) {
          throw new ApiError(
            "PAYOUTS_CHANGED",
            "Some payouts changed while the batch was being built. Try again.",
            409,
          );
        }
      }

      const total = drafts.reduce((sum, d) => sum + d.amount, 0);
      await tx.auditLog.create({
        data: {
          actorId: options.createdById ?? null,
          action: "PAYOUT_BATCH_BUILT",
          entityType: "PayoutBatch",
          entityId: batch.id,
          metadata: {
            cutoffAt: cutoffAt.toISOString(),
            scheduled,
            transfers: drafts.length,
            payouts: ready.length,
            total,
            held,
          },
        },
      });

      return {
        built: true,
        batchId: batch.id,
        transfers: drafts.length,
        payouts: ready.length,
        total,
        held,
      } as const;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}

/** The cron tick's entry point. A failure is reported by the tick's own step (D094). */
export async function buildDueWeeklyBatch(
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ built: boolean; transfers: number; held: number }> {
  const result = await buildPayoutBatch({ now: options.now }, client);
  return result.built
    ? { built: true, transfers: result.transfers, held: result.held }
    : { built: false, transfers: 0, held: result.held };
}

async function requireAdmin(adminId: string, client: DbClient) {
  const actor = await client.user.findUnique({ where: { id: adminId }, select: { role: true } });
  if (actor?.role !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "That action is only for the itakitaa team.", 403);
  }
}

async function finishBatchIfDone(tx: Pick<DbClient, "payoutTransfer" | "payoutBatch">, batchId: string, now: Date) {
  const open = await tx.payoutTransfer.count({ where: { batchId, status: "PENDING" } });
  if (open === 0) {
    await tx.payoutBatch.updateMany({
      where: { id: batchId, completedAt: null },
      data: { completedAt: now },
    });
  }
}

export type TransferSentResult = { transferId: string; amount: number; payouts: number };

/**
 * The admin sent one tutor's weekly total by bKash. Every payout still in the
 * send becomes PAID with the same TrxID, and each booking's held payment is
 * released, as a single payout would be (D011).
 */
export async function markTransferSent(
  adminId: string,
  transferId: string,
  input: {
    trxId: string;
    amount: number;
    nameChecked?: boolean;
    /** The account name the admin was shown; defaults to the batch's. */
    accountName?: string;
    /** The admin saw a hold placed since the batch was built and records the send anyway. */
    overrideHold?: boolean;
    seenHold?: string;
  },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<TransferSentResult> {
  await requireAdmin(adminId, client);
  const now = options.now ?? new Date();
  const trxId = normalizeTrxId(input.trxId);

  const transfer = await client.payoutTransfer.findUnique({
    where: { id: transferId },
    select: {
      id: true,
      batchId: true,
      tutorId: true,
      status: true,
      toNumber: true,
      accountName: true,
      needsNameCheck: true,
      tutor: { select: { user: { select: { id: true, name: true, email: true } } } },
    },
  });
  if (!transfer) {
    throw new ApiError("TRANSFER_NOT_FOUND", "We couldn't find that payout. Refresh the batch.", 404);
  }
  if (transfer.status !== "PENDING") {
    throw new ApiError(
      "TRANSFER_ALREADY_PROCESSED",
      "This tutor's payout is already marked. Refresh the batch to see its state.",
      409,
    );
  }
  const classes = await client.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trx:${trxId}`}))`;
      await assertPayoutTrxIdUnused(trxId, transfer.tutorId, tx);
      const sameTransferTrx = await tx.payoutTransfer.findFirst({
        where: { trxId, id: { not: transfer.id } },
        select: { id: true },
      });
      if (sameTransferTrx) {
        throw new ApiError(
          "TRX_ID_ALREADY_USED",
          "That transaction ID is already recorded for another weekly payout. Check the bKash app for the ID of this send.",
          409,
        );
      }

      const payouts = await tx.payout.findMany({
        where: { transferId: transfer.id, status: "PENDING" },
        select: {
          id: true,
          amount: true,
          bookingId: true,
          booking: {
            select: {
              code: true,
              courseName: true,
              cohort: { select: { title: true } },
              payment: { select: { id: true } },
              dispute: { select: { status: true } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      });
      const amount = payouts.reduce((sum, p) => sum + p.amount, 0);
      if (payouts.length === 0 || amount !== input.amount) {
        throw new ApiError(
          "TRANSFER_AMOUNT_CHANGED",
          payouts.length === 0
            ? "Every payout in this row was cancelled since the batch was built. Mark it as failed instead."
            : `This tutor's total is now ৳${amount}, not ৳${input.amount}, because a class changed. Refresh and send the new total.`,
          409,
        );
      }

      // The tutor may have changed since the batch was built.
      const tutor = await tx.tutorProfile.findUniqueOrThrow({
        where: { id: transfer.tutorId },
        select: candidateSelect.tutor.select,
      });
      if (tutor.payoutNumber !== transfer.toNumber) {
        throw new ApiError(
          "PAYOUT_NUMBER_CHANGED",
          "This tutor changed their payout number after the batch was built. Don't send to the old number: mark this row as failed and it will go out next week to the new one.",
          409,
        );
      }
      const accountName = tutor.payoutAccountName ?? "";
      const needsNameCheck =
        transfer.needsNameCheck || !tutor.payoutCheckedAt || accountName !== transfer.accountName;
      const nameChecked =
        Boolean(input.nameChecked) && (input.accountName ?? transfer.accountName) === accountName;
      if (needsNameCheck && !nameChecked) {
        throw new ApiError(
          "NAME_CHECK_NEEDED",
          `This number or account name is new. Tick that the name bKash showed matches ${accountName} before marking it sent.`,
          422,
        );
      }
      const hold = payoutHoldReason(
        {
          tutor,
          user: tutor.user,
          disputeOpen: payouts.some((p) => p.booking.dispute?.status === "OPEN"),
        },
        now,
      );
      const seen = input.seenHold === undefined || (hold !== null && input.seenHold === PAYOUT_HOLD_LABELS[hold]);
      if (hold && !(input.overrideHold && seen)) {
        throw new ApiError(
          "PAYOUT_ON_HOLD",
          `On hold since the batch was built: ${PAYOUT_HOLD_LABELS[hold].toLowerCase()}. If you haven't sent it, mark it as not sent. If you already have, tick the box to record it.`,
          409,
        );
      }

      const claimed = await tx.payoutTransfer.updateMany({
        where: { id: transfer.id, status: "PENDING" },
        data: { status: "SENT", trxId, sentAt: now, sentById: adminId, amount, payoutCount: payouts.length },
      });
      if (claimed.count === 0) {
        throw new ApiError(
          "TRANSFER_ALREADY_PROCESSED",
          "Someone else just marked this payout. Refresh the batch.",
          409,
        );
      }

      const paid = await tx.payout.updateMany({
        where: { id: { in: payouts.map((p) => p.id) }, status: "PENDING" },
        data: { status: "PAID", trxId, paidAt: now, markedPaidById: adminId },
      });
      if (paid.count !== payouts.length) {
        throw new ApiError("PAYOUTS_CHANGED", "A payout changed while saving. Refresh the batch.", 409);
      }

      const bookingIds = payouts.map((p) => p.bookingId);
      const refunded = await tx.refund.groupBy({
        by: ["bookingId"],
        where: { bookingId: { in: bookingIds }, kind: "SESSION" },
      });
      const withRefund = new Set(refunded.map((r) => r.bookingId));
      const release = (status: PaymentStatus, ids: string[]) =>
        ids.length
          ? tx.payment.updateMany({ where: { bookingId: { in: ids } }, data: { status } })
          : null;
      await release(
        "RELEASED",
        bookingIds.filter((id) => !withRefund.has(id)),
      );
      await release(
        "PARTIALLY_REFUNDED",
        bookingIds.filter((id) => withRefund.has(id)),
      );

      await tx.tutorProfile.updateMany({
        where: { id: transfer.tutorId, payoutNumber: transfer.toNumber, payoutCheckedAt: null },
        data: { payoutCheckedAt: now },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "PAYOUT_TRANSFER_SENT",
          entityType: "PayoutTransfer",
          entityId: transfer.id,
          metadata: {
            batchId: transfer.batchId,
            tutorId: transfer.tutorId,
            toNumber: transfer.toNumber,
            amount,
            trxId,
            nameChecked,
            ...(hold ? { holdOverridden: hold } : {}),
            payoutIds: payouts.map((p) => p.id),
            bookingCodes: payouts.map((p) => p.booking.code),
          },
        },
      });

      await finishBatchIfDone(tx, transfer.batchId, now);

      return payouts.map((p) => ({
        code: p.booking.code,
        label: p.booking.cohort?.title ?? p.booking.courseName,
        amount: p.amount,
      }));
    },
    { maxWait: 5_000, timeout: 20_000 },
  );

  const amount = classes.reduce((sum, c) => sum + c.amount, 0);
  await sendPayoutBatchSentEmail({
    transferId: transfer.id,
    user: transfer.tutor.user,
    amount,
    trxId,
    toNumber: transfer.toNumber,
    classes,
    client,
  });

  return { transferId: transfer.id, amount, payouts: classes.length };
}

/**
 * The send didn't go through (wrong number, wallet limit). The tutor's
 * payouts leave the batch and wait for next week; nothing is marked paid.
 */
export async function markTransferFailed(
  adminId: string,
  transferId: string,
  input: { reason: string },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ transferId: string; returned: number }> {
  await requireAdmin(adminId, client);
  const now = options.now ?? new Date();

  return client.$transaction(async (tx) => {
    const transfer = await tx.payoutTransfer.findUnique({
      where: { id: transferId },
      select: { id: true, batchId: true, tutorId: true, amount: true, toNumber: true },
    });
    if (!transfer) {
      throw new ApiError("TRANSFER_NOT_FOUND", "We couldn't find that payout. Refresh the batch.", 404);
    }
    const claimed = await tx.payoutTransfer.updateMany({
      where: { id: transferId, status: "PENDING" },
      data: { status: "FAILED", failureReason: input.reason.trim(), failedAt: now },
    });
    if (claimed.count === 0) {
      throw new ApiError(
        "TRANSFER_ALREADY_PROCESSED",
        "This tutor's payout is already marked. Refresh the batch to see its state.",
        409,
      );
    }
    const linked = await tx.payout.findMany({
      where: { transferId },
      select: { id: true },
    });
    const returned = await tx.payout.updateMany({
      where: { transferId, status: "PENDING" },
      data: { transferId: null },
    });
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "PAYOUT_TRANSFER_FAILED",
        entityType: "PayoutTransfer",
        entityId: transferId,
        metadata: {
          batchId: transfer.batchId,
          tutorId: transfer.tutorId,
          toNumber: transfer.toNumber,
          amount: transfer.amount,
          reason: input.reason.trim(),
          payoutIds: linked.map((p) => p.id),
        },
      },
    });
    await finishBatchIfDone(tx, transfer.batchId, now);
    return { transferId, returned: returned.count };
  });
}
