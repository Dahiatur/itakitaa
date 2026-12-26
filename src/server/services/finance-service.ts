import type { PrismaClient } from "@prisma/client";
import { DateTime } from "luxon";
import { prisma } from "@/lib/db";
import { DHAKA } from "@/lib/payouts";

/**
 * The admin Finance page and its CSV downloads (D081). Every figure is whole
 * taka, built from the same rows the queues use, and Dhaka dates.
 *
 * Period figures count what happened inside the chosen dates. "Right now"
 * figures are balances today. The check line adds up every taka since launch
 * so a mistake shows at once: money received, minus what was sent back out,
 * should equal what is still owed plus what itakitaa has earned.
 */

type DbClient = PrismaClient;

/** Payment states that mean the team confirmed the money arrived. */
const RECEIVED = ["HELD", "RELEASED", "REFUND_PENDING", "PARTIALLY_REFUNDED", "REFUNDED"] as const;

export type FinanceGrouping = "week" | "month";

export type FinanceRange = { from: Date; to: Date; grouping: FinanceGrouping };

export type PeriodFigures = {
  received: number;
  receivedCount: number;
  paidToTutors: number;
  refundsPaid: number;
  referralDiscounts: number;
  commissionOnCompleted: number;
  completedClasses: number;
};

export type FinanceBucket = PeriodFigures & { start: Date; label: string };

export type FinanceSnapshot = {
  heldForUnfinished: number;
  owedToTutors: number;
  inOpenBatches: number;
  refundsToSend: number;
  /** received − paid to tutors − refunds paid, since launch. */
  shouldHold: number;
  /** What is left after everything still owed: itakitaa's own money. */
  itakitaaShare: number;
  balanced: boolean;
};

export type FinanceReport = {
  range: FinanceRange;
  totals: PeriodFigures;
  buckets: FinanceBucket[];
  now: FinanceSnapshot;
};

const empty = (): PeriodFigures => ({
  received: 0,
  receivedCount: 0,
  paidToTutors: 0,
  refundsPaid: 0,
  referralDiscounts: 0,
  commissionOnCompleted: 0,
  completedClasses: 0,
});

/** Start of the week (Sunday) or month containing `at`, in Dhaka. */
export function bucketStart(at: Date, grouping: FinanceGrouping): Date {
  const local = DateTime.fromJSDate(at, { zone: DHAKA }).startOf("day");
  if (grouping === "month") return local.startOf("month").toJSDate();
  return local.minus({ days: local.weekday % 7 }).toJSDate();
}

const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: DHAKA });
const dayLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: DHAKA });

export function bucketLabel(start: Date, grouping: FinanceGrouping): string {
  if (grouping === "month") return monthLabel.format(start);
  const end = DateTime.fromJSDate(start, { zone: DHAKA }).plus({ days: 6 }).toJSDate();
  return `${dayLabel.format(start)} – ${dayLabel.format(end)}`;
}

/**
 * Parse the page's ?from=YYYY-MM-DD&to=YYYY-MM-DD&group= into a range. `to`
 * is inclusive for people and exclusive here. Defaults to the last 8 weeks.
 */
export function parseFinanceRange(
  params: { from?: string; to?: string; group?: string },
  now: Date = new Date(),
): FinanceRange {
  const grouping: FinanceGrouping = params.group === "month" ? "month" : "week";
  const parse = (value?: string) => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const d = DateTime.fromISO(value, { zone: DHAKA });
    return d.isValid ? d : null;
  };
  const today = DateTime.fromJSDate(now, { zone: DHAKA }).startOf("day");
  let to = parse(params.to)?.plus({ days: 1 }) ?? today.plus({ days: 1 });
  let from =
    parse(params.from) ??
    (grouping === "month"
      ? today.startOf("month").minus({ months: 5 })
      : DateTime.fromJSDate(bucketStart(now, "week"), { zone: DHAKA }).minus({ weeks: 7 }));
  if (from >= to) [from, to] = [to.minus({ days: 1 }), from.plus({ days: 1 })];
  // Two years at most, so one page load stays quick.
  if (to.diff(from, "days").days > 731) from = to.minus({ days: 731 });
  return { from: from.toJSDate(), to: to.toJSDate(), grouping };
}

export function formatRangeParam(date: Date): string {
  return DateTime.fromJSDate(date, { zone: DHAKA }).toISODate() ?? "";
}

/** The last day inside the range, for the "to" field. */
export function rangeLastDay(range: FinanceRange): Date {
  return DateTime.fromJSDate(range.to, { zone: DHAKA }).minus({ days: 1 }).toJSDate();
}

export async function getFinanceReport(
  range: FinanceRange,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<FinanceReport> {
  const between = { gte: range.from, lt: range.to };
  const [payments, payouts, refunds, completed, snapshot] = await Promise.all([
    client.payment.findMany({
      where: { status: { in: [...RECEIVED] }, confirmedAt: between },
      select: { amountDue: true, confirmedAt: true, booking: { select: { discountAmount: true } } },
    }),
    client.payout.findMany({
      where: { status: "PAID", paidAt: between },
      select: { amount: true, paidAt: true },
    }),
    client.refund.findMany({
      where: { status: "PAID", processedAt: between },
      select: { amount: true, processedAt: true },
    }),
    client.booking.findMany({
      where: { status: "COMPLETED", completedAt: between, payment: { isNot: null } },
      select: { completedAt: true, discountAmount: true, payment: { select: { commission: true } } },
    }),
    getFinanceSnapshot(client),
  ]);

  const totals = empty();
  const buckets = new Map<number, FinanceBucket>();
  const bucket = (at: Date) => {
    const start = bucketStart(at, range.grouping);
    const key = start.getTime();
    let row = buckets.get(key);
    if (!row) {
      row = { ...empty(), start, label: bucketLabel(start, range.grouping) };
      buckets.set(key, row);
    }
    return row;
  };

  // Every bucket in the range shows, even an empty week.
  for (
    let at = bucketStart(range.from, range.grouping);
    at < range.to;
    at = DateTime.fromJSDate(at, { zone: DHAKA })
      .plus(range.grouping === "month" ? { months: 1 } : { weeks: 1 })
      .toJSDate()
  ) {
    bucket(at);
  }

  for (const p of payments) {
    for (const row of [totals, bucket(p.confirmedAt!)]) {
      row.received += p.amountDue;
      row.receivedCount += 1;
      row.referralDiscounts += p.booking.discountAmount;
    }
  }
  for (const p of payouts) {
    for (const row of [totals, bucket(p.paidAt!)]) row.paidToTutors += p.amount;
  }
  for (const r of refunds) {
    for (const row of [totals, bucket(r.processedAt!)]) row.refundsPaid += r.amount;
  }
  for (const b of completed) {
    const commission = (b.payment?.commission ?? 0) - b.discountAmount;
    for (const row of [totals, bucket(b.completedAt!)]) {
      row.commissionOnCompleted += commission;
      row.completedClasses += 1;
    }
  }

  return {
    range,
    totals,
    buckets: [...buckets.values()].sort((a, b) => b.start.getTime() - a.start.getTime()),
    now: snapshot,
  };
}

/** Balances today, and the check that every taka since launch adds up. */
export async function getFinanceSnapshot(client: DbClient = prisma): Promise<FinanceSnapshot> {
  const [receivedAll, paidOutAll, refundsPaidAll, owed, inBatches, toSend, open] = await Promise.all([
    client.payment.aggregate({
      where: { status: { in: [...RECEIVED] }, confirmedAt: { not: null } },
      _sum: { amountDue: true },
    }),
    client.payout.aggregate({ where: { status: "PAID" }, _sum: { amount: true } }),
    client.refund.aggregate({ where: { status: "PAID" }, _sum: { amount: true } }),
    client.payout.aggregate({ where: { status: "PENDING" }, _sum: { amount: true } }),
    client.payout.aggregate({
      where: { status: "PENDING", transfer: { status: "PENDING" } },
      _sum: { amount: true },
    }),
    client.refund.aggregate({ where: { status: "PENDING" }, _sum: { amount: true } }),
    // Money for classes that haven't produced a payout yet: the student's
    // payment less any session refund already decided.
    client.payment.findMany({
      where: {
        // An unconfirmed payment awaiting refund is not held class money.
        OR: [{ status: "HELD" }, { status: "REFUND_PENDING", confirmedAt: { not: null } }],
        booking: { OR: [{ payout: null }, { payout: { status: "CANCELLED" } }] },
      },
      select: {
        amountDue: true,
        refunds: { where: { kind: "SESSION", status: { not: "FAILED" } }, select: { amount: true } },
      },
    }),
  ]);

  const heldForUnfinished = open.reduce(
    (sum, p) => sum + Math.max(0, p.amountDue - p.refunds.reduce((s, r) => s + r.amount, 0)),
    0,
  );
  const shouldHold =
    (receivedAll._sum.amountDue ?? 0) - (paidOutAll._sum.amount ?? 0) - (refundsPaidAll._sum.amount ?? 0);
  const owedToTutors = owed._sum.amount ?? 0;
  const refundsToSend = toSend._sum.amount ?? 0;
  const itakitaaShare = shouldHold - heldForUnfinished - owedToTutors - refundsToSend;

  return {
    heldForUnfinished,
    owedToTutors,
    inOpenBatches: inBatches._sum.amount ?? 0,
    refundsToSend,
    shouldHold,
    itakitaaShare,
    balanced: itakitaaShare >= 0,
  };
}

/* -------------------------------------------------------------------------- */
/* CSV rows                                                                    */
/* -------------------------------------------------------------------------- */

const csvDateTime = (at: Date) =>
  DateTime.fromJSDate(at, { zone: DHAKA }).toFormat("yyyy-LL-dd HH:mm");

export const LEDGER_HEADER = [
  "Date (Dhaka)",
  "Type",
  "Booking",
  "Person",
  "bKash number",
  "TrxID",
  "Money in (BDT)",
  "Money out (BDT)",
  "Note",
] as const;

/** One line for every taka that moved in the range, oldest first. */
export async function ledgerRows(
  range: { from: Date; to: Date },
  client: DbClient = prisma,
): Promise<(string | number | null)[][]> {
  const between = { gte: range.from, lt: range.to };
  const [payments, refunds, payouts] = await Promise.all([
    client.payment.findMany({
      where: { status: { in: [...RECEIVED] }, confirmedAt: between },
      select: {
        amountDue: true,
        confirmedAt: true,
        senderPhone: true,
        trxId: true,
        booking: { select: { code: true, discountAmount: true, student: { select: { name: true } } } },
      },
    }),
    client.refund.findMany({
      where: { status: "PAID", processedAt: between },
      select: {
        amount: true,
        kind: true,
        processedAt: true,
        trxId: true,
        reason: true,
        payment: { select: { senderPhone: true } },
        booking: { select: { code: true, student: { select: { name: true } } } },
      },
    }),
    client.payout.findMany({
      where: { status: "PAID", paidAt: between },
      select: {
        amount: true,
        paidAt: true,
        trxId: true,
        notes: true,
        transfer: { select: { toNumber: true } },
        booking: { select: { code: true } },
        tutor: { select: { payoutNumber: true, user: { select: { name: true } } } },
      },
    }),
  ]);

  const rows: { at: Date; row: (string | number | null)[] }[] = [
    ...payments.map((p) => ({
      at: p.confirmedAt!,
      row: [
        csvDateTime(p.confirmedAt!),
        "Student payment",
        p.booking.code,
        p.booking.student.name,
        p.senderPhone,
        p.trxId,
        p.amountDue,
        null,
        p.booking.discountAmount ? `Referral discount ${p.booking.discountAmount}` : null,
      ],
    })),
    ...refunds.map((r) => ({
      at: r.processedAt!,
      row: [
        csvDateTime(r.processedAt!),
        r.kind === "GOODWILL" ? "Goodwill payment" : "Refund",
        r.booking.code,
        r.booking.student.name,
        r.payment.senderPhone,
        r.trxId,
        null,
        r.amount,
        r.reason,
      ],
    })),
    ...payouts.map((p) => ({
      at: p.paidAt!,
      row: [
        csvDateTime(p.paidAt!),
        p.transfer ? "Tutor payout (weekly)" : "Tutor payout",
        p.booking.code,
        p.tutor.user.name,
        p.transfer?.toNumber ?? p.tutor.payoutNumber,
        p.trxId,
        null,
        p.amount,
        p.notes,
      ],
    })),
  ];
  return rows.sort((a, b) => a.at.getTime() - b.at.getTime()).map((r) => r.row);
}

export const BATCH_HEADER = [
  "Tutor",
  "bKash number",
  "Name on bKash",
  "Classes",
  "Amount (BDT)",
  "Status",
  "TrxID",
  "Sent at (Dhaka)",
  "Failure reason",
] as const;

export async function batchRows(batchId: string, client: DbClient = prisma) {
  const transfers = await client.payoutTransfer.findMany({
    where: { batchId },
    orderBy: { amount: "desc" },
    select: {
      amount: true,
      payoutCount: true,
      toNumber: true,
      accountName: true,
      status: true,
      trxId: true,
      sentAt: true,
      failureReason: true,
      tutor: { select: { user: { select: { name: true } } } },
    },
  });
  return transfers.map((t) => [
    t.tutor.user.name,
    t.toNumber,
    t.accountName,
    t.payoutCount,
    t.amount,
    t.status.toLowerCase(),
    t.trxId,
    t.sentAt ? csvDateTime(t.sentAt) : null,
    t.failureReason,
  ]);
}

export const TUTOR_STATEMENT_HEADER = [
  "Class date (Dhaka)",
  "Booking",
  "Class",
  "Student",
  "Earned (BDT)",
  "Status",
  "Paid at (Dhaka)",
  "TrxID",
  "Note",
] as const;

/** Everything one tutor earned in the range (by class date) and its state. */
export async function tutorStatementRows(
  tutorId: string,
  range: { from: Date; to: Date },
  client: DbClient = prisma,
) {
  const payouts = await client.payout.findMany({
    where: { tutorId, booking: { startAt: { gte: range.from, lt: range.to } } },
    orderBy: { booking: { startAt: "asc" } },
    select: {
      amount: true,
      status: true,
      paidAt: true,
      trxId: true,
      notes: true,
      booking: {
        select: {
          code: true,
          courseName: true,
          startAt: true,
          cohort: { select: { title: true } },
          student: { select: { name: true } },
        },
      },
    },
  });
  return payouts.map((p) => [
    csvDateTime(p.booking.startAt),
    p.booking.code,
    p.booking.cohort?.title ?? p.booking.courseName,
    p.booking.student.name,
    p.amount,
    p.status === "PENDING" ? "waiting" : p.status.toLowerCase(),
    p.paidAt ? csvDateTime(p.paidAt) : null,
    p.trxId,
    p.notes,
  ]);
}
