import type { PayoutTransferStatus, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  changeHoldEndsAt,
  nextPayoutDay,
  payoutHoldReason,
  type PayoutHoldReason,
} from "@/lib/payouts";

/** Reads for the weekly payout pages, admin and tutor (D081). */

type DbClient = PrismaClient;

const payoutLineSelect = {
  id: true,
  amount: true,
  status: true,
  notes: true,
  createdAt: true,
  booking: {
    select: {
      id: true,
      code: true,
      courseName: true,
      startAt: true,
      cohort: { select: { title: true } },
      student: { select: { name: true } },
    },
  },
} as const;

export type PayoutLine = {
  id: string;
  amount: number;
  status: string;
  notes: string | null;
  createdAt: Date;
  booking: {
    id: string;
    code: string;
    courseName: string;
    startAt: Date;
    cohort: { title: string } | null;
    student: { name: string };
  };
};

export type TransferRow = {
  id: string;
  batchId: string;
  tutorId: string;
  status: PayoutTransferStatus;
  amount: number;
  payoutCount: number;
  toNumber: string;
  accountName: string;
  needsNameCheck: boolean;
  trxId: string | null;
  sentAt: Date | null;
  failureReason: string | null;
  failedAt: Date | null;
  tutor: {
    status: string;
    payoutNumber: string | null;
    payoutConfirmedAt: Date | null;
    payoutChangedAt: Date | null;
    payoutAccountName: string | null;
    payoutCheckedAt: Date | null;
    user: {
      id: string;
      name: string;
      email: string;
      isBanned: boolean;
      suspendedUntil: Date | null;
      fraudWatchAt: Date | null;
    };
  };
  /** Payouts still in this send (empty once it failed). */
  payouts: (PayoutLine & { booking: { dispute: { status: string } | null } })[];
  /** Today's total of the payouts still pending in it. */
  currentAmount: number;
  numberChangedSinceBuilt: boolean;
  /** The tutor was blocked, paused or put on fraud watch since the batch was built. */
  holdSinceBuilt: PayoutHoldReason | null;
};

export type BatchView = {
  id: string;
  cutoffAt: Date;
  createdAt: Date;
  completedAt: Date | null;
  scheduled: boolean;
  transfers: TransferRow[];
  totals: { all: number; sent: number; pending: number; failed: number; count: number };
};

const transferSelect = {
  id: true,
  batchId: true,
  tutorId: true,
  status: true,
  amount: true,
  payoutCount: true,
  toNumber: true,
  accountName: true,
  needsNameCheck: true,
  trxId: true,
  sentAt: true,
  failureReason: true,
  failedAt: true,
  tutor: {
    select: {
      status: true,
      payoutNumber: true,
      payoutConfirmedAt: true,
      payoutChangedAt: true,
      payoutAccountName: true,
      payoutCheckedAt: true,
      user: {
        select: { id: true, name: true, email: true, isBanned: true, suspendedUntil: true, fraudWatchAt: true },
      },
    },
  },
  payouts: {
    select: {
      ...payoutLineSelect,
      booking: { select: { ...payoutLineSelect.booking.select, dispute: { select: { status: true } } } },
    },
    orderBy: { createdAt: "asc" as const },
  },
} as const;

function toBatchView(batch: {
  id: string;
  cutoffAt: Date;
  createdAt: Date;
  completedAt: Date | null;
  createdById: string | null;
  transfers: Omit<TransferRow, "currentAmount" | "numberChangedSinceBuilt" | "holdSinceBuilt">[];
}): BatchView {
  const transfers: TransferRow[] = batch.transfers
    .map((t) => ({
      ...t,
      // A waiting send shows today's account name and asks for a check if it is new.
      ...(t.status === "PENDING"
        ? {
            accountName: t.tutor.payoutAccountName ?? "",
            needsNameCheck:
              t.needsNameCheck ||
              !t.tutor.payoutCheckedAt ||
              (t.tutor.payoutAccountName ?? "") !== t.accountName,
          }
        : {}),
      currentAmount:
        t.status === "PENDING"
          ? t.payouts.filter((p) => p.status === "PENDING").reduce((s, p) => s + p.amount, 0)
          : t.amount,
      numberChangedSinceBuilt: t.status === "PENDING" && t.tutor.payoutNumber !== t.toNumber,
      holdSinceBuilt:
        t.status === "PENDING"
          ? payoutHoldReason(
              {
                tutor: t.tutor,
                user: t.tutor.user,
                disputeOpen: t.payouts.some(
                  (p) => p.status === "PENDING" && p.booking.dispute?.status === "OPEN",
                ),
              },
              new Date(),
            )
          : null,
    }))
    .sort((a, b) => {
      const order = { PENDING: 0, FAILED: 1, SENT: 2 } as const;
      return order[a.status] - order[b.status] || b.amount - a.amount;
    });

  const sum = (status?: PayoutTransferStatus) =>
    transfers
      .filter((t) => !status || t.status === status)
      .reduce((s, t) => s + (t.status === "PENDING" ? t.currentAmount : t.amount), 0);

  return {
    id: batch.id,
    cutoffAt: batch.cutoffAt,
    createdAt: batch.createdAt,
    completedAt: batch.completedAt,
    scheduled: batch.createdById === null,
    transfers,
    totals: {
      all: sum(),
      sent: sum("SENT"),
      pending: sum("PENDING"),
      failed: sum("FAILED"),
      count: transfers.length,
    },
  };
}

const batchSelect = {
  id: true,
  cutoffAt: true,
  createdAt: true,
  completedAt: true,
  createdById: true,
  transfers: { select: transferSelect },
} as const;

export async function listOpenBatches(client: DbClient = prisma): Promise<BatchView[]> {
  const batches = await client.payoutBatch.findMany({
    where: { completedAt: null },
    orderBy: { cutoffAt: "asc" },
    select: batchSelect,
  });
  return batches.map(toBatchView);
}

export async function getBatch(id: string, client: DbClient = prisma): Promise<BatchView | null> {
  const batch = await client.payoutBatch.findUnique({ where: { id }, select: batchSelect });
  return batch ? toBatchView(batch) : null;
}

export type BatchSummary = {
  id: string;
  cutoffAt: Date;
  scheduled: boolean;
  completedAt: Date | null;
  transfers: number;
  total: number;
  sent: number;
  failed: number;
};

export async function listRecentBatches(
  limit = 12,
  client: DbClient = prisma,
): Promise<BatchSummary[]> {
  const batches = await client.payoutBatch.findMany({
    orderBy: { cutoffAt: "desc" },
    take: limit,
    select: {
      id: true,
      cutoffAt: true,
      completedAt: true,
      createdById: true,
      transfers: { select: { status: true, amount: true } },
    },
  });
  return batches.map((b) => ({
    id: b.id,
    cutoffAt: b.cutoffAt,
    scheduled: b.createdById === null,
    completedAt: b.completedAt,
    transfers: b.transfers.length,
    total: b.transfers.reduce((s, t) => s + t.amount, 0),
    sent: b.transfers.filter((t) => t.status === "SENT").reduce((s, t) => s + t.amount, 0),
    failed: b.transfers.filter((t) => t.status === "FAILED").length,
  }));
}

export type WaitingPayout = PayoutLine & {
  tutorId: string;
  tutor: { name: string; payoutNumber: string | null; holdEndsAt: Date | null };
  hold: PayoutHoldReason | null;
};

/** Payouts not in any open send: they go in the next batch unless held. */
export async function listWaitingPayouts(
  options: { now?: Date; q?: string } = {},
  client: DbClient = prisma,
): Promise<WaitingPayout[]> {
  const now = options.now ?? new Date();
  const q = options.q?.trim() ?? "";
  const rows = await client.payout.findMany({
    where: {
      status: "PENDING",
      transferId: null,
      ...(q
        ? {
            OR: [
              { notes: { contains: q, mode: "insensitive" as const } },
              { booking: { code: { contains: q, mode: "insensitive" as const } } },
              { tutor: { user: { name: { contains: q, mode: "insensitive" as const } } } },
              { tutor: { payoutNumber: { contains: q } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "asc" },
    take: 300,
    select: {
      ...payoutLineSelect,
      tutorId: true,
      booking: {
        select: {
          ...payoutLineSelect.booking.select,
          dispute: { select: { status: true } },
        },
      },
      tutor: {
        select: {
          status: true,
          payoutNumber: true,
          payoutConfirmedAt: true,
          payoutChangedAt: true,
          user: {
            select: { name: true, isBanned: true, suspendedUntil: true, fraudWatchAt: true },
          },
        },
      },
    },
  });

  return rows.map((row) => {
    const hold = payoutHoldReason(
      { tutor: row.tutor, user: row.tutor.user, disputeOpen: row.booking.dispute?.status === "OPEN" },
      now,
    );
    const holdEndsAt =
      hold === "NUMBER_CHANGED" && row.tutor.payoutChangedAt
        ? changeHoldEndsAt(row.tutor.payoutChangedAt)
        : null;
    return {
      ...row,
      tutor: { name: row.tutor.user.name, payoutNumber: row.tutor.payoutNumber, holdEndsAt },
      hold,
    };
  });
}

export type TutorPayoutSummary = {
  nextPayoutDay: Date;
  waiting: { amount: number; count: number };
  inBatch: { amount: number; count: number };
  hold: PayoutHoldReason | null;
  holdEndsAt: Date | null;
  hasNumber: boolean;
  history: {
    id: string;
    kind: "weekly" | "single";
    status: "SENT" | "FAILED";
    amount: number;
    classes: number;
    trxId: string | null;
    at: Date;
    toNumber: string | null;
    reason: string | null;
  }[];
};

/** The tutor's "Next payout" card and Payouts page. */
export async function getTutorPayoutSummary(
  tutorId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<TutorPayoutSummary> {
  const now = options.now ?? new Date();
  const [tutor, pending, transfers, singles] = await Promise.all([
    client.tutorProfile.findUniqueOrThrow({
      where: { id: tutorId },
      select: {
        status: true,
        payoutNumber: true,
        payoutConfirmedAt: true,
        payoutChangedAt: true,
        user: { select: { isBanned: true, suspendedUntil: true, fraudWatchAt: true } },
      },
    }),
    client.payout.findMany({
      where: { tutorId, status: "PENDING" },
      select: { amount: true, transfer: { select: { status: true } } },
    }),
    client.payoutTransfer.findMany({
      where: { tutorId, status: { in: ["SENT", "FAILED"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        status: true,
        amount: true,
        payoutCount: true,
        trxId: true,
        sentAt: true,
        failedAt: true,
        toNumber: true,
        failureReason: true,
      },
    }),
    client.payout.findMany({
      where: { tutorId, status: "PAID", transferId: null },
      orderBy: { paidAt: "desc" },
      take: 20,
      select: { id: true, amount: true, trxId: true, paidAt: true },
    }),
  ]);

  const inBatchRows = pending.filter((p) => p.transfer?.status === "PENDING");
  const waitingRows = pending.filter((p) => p.transfer?.status !== "PENDING");
  // Disputes are per class and shown on the booking; here we only ask
  // whether the tutor's own setup holds every payout.
  const hold = payoutHoldReason({ tutor, user: tutor.user, disputeOpen: false }, now);
  const holdEndsAt =
    hold === "NUMBER_CHANGED" && tutor.payoutChangedAt ? changeHoldEndsAt(tutor.payoutChangedAt) : null;

  const history: TutorPayoutSummary["history"] = [
    ...transfers.map((t) => ({
      id: t.id,
      kind: "weekly" as const,
      status: t.status as "SENT" | "FAILED",
      amount: t.amount,
      classes: t.payoutCount,
      trxId: t.trxId,
      at: (t.sentAt ?? t.failedAt)!,
      toNumber: t.toNumber,
      reason: t.failureReason,
    })),
    ...singles.map((p) => ({
      id: p.id,
      kind: "single" as const,
      status: "SENT" as const,
      amount: p.amount,
      classes: 1,
      trxId: p.trxId,
      at: p.paidAt!,
      toNumber: null,
      reason: null,
    })),
  ]
    .filter((row) => row.at)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 20);

  return {
    nextPayoutDay: nextPayoutDay(now),
    waiting: {
      amount: waitingRows.reduce((s, p) => s + p.amount, 0),
      count: waitingRows.length,
    },
    inBatch: {
      amount: inBatchRows.reduce((s, p) => s + p.amount, 0),
      count: inBatchRows.length,
    },
    hold,
    holdEndsAt,
    hasNumber: Boolean(tutor.payoutNumber && tutor.payoutConfirmedAt),
    history,
  };
}
