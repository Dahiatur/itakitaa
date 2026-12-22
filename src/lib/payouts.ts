import { DateTime } from "luxon";

/**
 * Pure rules for weekly payouts and the tutor's bKash payout number (D081).
 * The services in `src/server/services/payout-*.ts` apply them.
 */

export const DHAKA = "Asia/Dhaka";

/** A new payout number holds that tutor's payouts for this long. */
export const PAYOUT_CHANGE_HOLD_HOURS = 72;
/** How long the emailed confirm link works. */
export const PAYOUT_CONFIRM_LINK_HOURS = 24;
/** Change requests a tutor can start in a day (each one sends an email). */
export const PAYOUT_CHANGES_PER_DAY = 5;

/** Bangladeshi mobile number in the 01XXXXXXXXX shape, or null. */
export function normalizeBkashNumber(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  let local = digits;
  if (local.startsWith("+880")) local = `0${local.slice(4)}`;
  else if (local.startsWith("880")) local = `0${local.slice(3)}`;
  return /^01[3-9]\d{8}$/.test(local) ? local : null;
}

/** "01712345678" → "01712-345678", easier to read aloud and type. */
export function formatBkashNumber(number: string): string {
  return number.length === 11 ? `${number.slice(0, 5)}-${number.slice(5)}` : number;
}

/** "01712345678" → "017•••••678", for emails and tutor-facing history. */
export function maskBkashNumber(number: string): string {
  return number.length === 11 ? `${number.slice(0, 3)}•••••${number.slice(-3)}` : number;
}

export function normalizeTrxId(input: string): string {
  return input.trim().replace(/\s+/g, "").toUpperCase();
}

/**
 * The batch cut-off on or before `now`: the start of the latest Sunday in
 * Dhaka. The week runs Sunday to Saturday, so Saturday night closes it and
 * the team sends on Sunday, the first working day after the weekend.
 */
export function latestWeeklyCutoff(now: Date): Date {
  const local = DateTime.fromJSDate(now, { zone: DHAKA }).startOf("day");
  // Luxon weekday: Monday = 1 … Sunday = 7.
  const daysSinceSunday = local.weekday % 7;
  return local.minus({ days: daysSinceSunday }).toJSDate();
}

/** The next Sunday after `now` (Dhaka), when the next batch is sent. */
export function nextPayoutDay(now: Date): Date {
  return DateTime.fromJSDate(latestWeeklyCutoff(now), { zone: DHAKA })
    .plus({ days: 7 })
    .toJSDate();
}

/** When a payout number confirmed at `changedAt` stops holding payouts. */
export function changeHoldEndsAt(changedAt: Date): Date {
  return new Date(changedAt.getTime() + PAYOUT_CHANGE_HOLD_HOURS * 3_600_000);
}

export type PayoutHoldReason =
  | "NO_NUMBER"
  | "NUMBER_CHANGED"
  | "DISPUTE_OPEN"
  | "FRAUD_WATCH"
  | "TUTOR_PAUSED"
  | "ACCOUNT_RESTRICTED";

export const PAYOUT_HOLD_LABELS: Record<PayoutHoldReason, string> = {
  NO_NUMBER: "No confirmed bKash payout number yet",
  NUMBER_CHANGED: "Payout number changed in the last 72 hours",
  DISPUTE_OPEN: "Open dispute on this class",
  FRAUD_WATCH: "Tutor is on fraud watch",
  TUTOR_PAUSED: "Tutor profile is paused",
  ACCOUNT_RESTRICTED: "Tutor account is suspended or banned",
};

export type PayoutHoldInput = {
  tutor: {
    status: string;
    payoutNumber: string | null;
    payoutConfirmedAt: Date | null;
    payoutChangedAt: Date | null;
  };
  user: {
    isBanned: boolean;
    suspendedUntil: Date | null;
    fraudWatchAt: Date | null;
  };
  disputeOpen: boolean;
};

/**
 * Why a waiting payout can't go into this week's batch, or null when it can.
 * The first matching reason wins; the order is what the team should fix first.
 */
export function payoutHoldReason(input: PayoutHoldInput, now: Date): PayoutHoldReason | null {
  if (input.disputeOpen) return "DISPUTE_OPEN";
  if (input.user.isBanned || (input.user.suspendedUntil && input.user.suspendedUntil > now)) {
    return "ACCOUNT_RESTRICTED";
  }
  if (input.tutor.status === "SUSPENDED") return "TUTOR_PAUSED";
  if (input.user.fraudWatchAt) return "FRAUD_WATCH";
  if (!input.tutor.payoutNumber || !input.tutor.payoutConfirmedAt) return "NO_NUMBER";
  if (input.tutor.payoutChangedAt && changeHoldEndsAt(input.tutor.payoutChangedAt) > now) {
    return "NUMBER_CHANGED";
  }
  return null;
}

export type TransferDraft = {
  tutorId: string;
  amount: number;
  payoutIds: string[];
};

/** One send per tutor: their payouts' ids and the total, largest first. */
export function groupPayoutsByTutor(
  payouts: ReadonlyArray<{ id: string; tutorId: string; amount: number }>,
): TransferDraft[] {
  const byTutor = new Map<string, TransferDraft>();
  for (const payout of payouts) {
    const draft = byTutor.get(payout.tutorId) ?? {
      tutorId: payout.tutorId,
      amount: 0,
      payoutIds: [],
    };
    draft.amount += payout.amount;
    draft.payoutIds.push(payout.id);
    byTutor.set(payout.tutorId, draft);
  }
  return [...byTutor.values()].sort(
    (a, b) => b.amount - a.amount || a.tutorId.localeCompare(b.tutorId),
  );
}

/**
 * Personal bKash wallets have send limits. The batch page warns once a
 * batch's total passes this share of the daily limit, so the team can split
 * sends across days. Check https://www.bkash.com/en/help/limits for changes.
 */
export const BKASH_DAILY_SEND_LIMIT = 25_000;
export const BKASH_LIMIT_WARN_SHARE = 0.8;

export function nearsDailyLimit(total: number): boolean {
  return total >= BKASH_DAILY_SEND_LIMIT * BKASH_LIMIT_WARN_SHARE;
}
