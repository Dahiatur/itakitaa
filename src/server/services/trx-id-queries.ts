import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizeTrxId, type OtherTrxUse } from "@/lib/bkash-statement";

/**
 * Where else a bKash TrxID appears (D061): on another payment, or on a refund
 * or payout we sent. One real transfer can only pay for one booking, so any
 * other use is a warning on the queue and blocks a one-click confirm.
 */

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "not submitted",
  SUBMITTED: "waiting for review",
  HELD: "confirmed",
  RELEASED: "confirmed and paid out",
  REFUND_PENDING: "refund pending",
  PARTIALLY_REFUNDED: "partly refunded",
  REFUNDED: "refunded",
  FAILED: "rejected",
};

const CHUNK = 5_000;

function chunks<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += CHUNK) out.push(items.slice(i, i + CHUNK));
  return out;
}

/** For each payment, the other records that carry its TrxID. */
export async function findOtherTrxIdUses(
  payments: { id: string; trxId: string | null }[],
  client: Pick<PrismaClient, "payment" | "refund" | "payout"> = prisma,
): Promise<Map<string, OtherTrxUse[]>> {
  const result = new Map<string, OtherTrxUse[]>();
  const trxIds = [
    ...new Set(
      payments.flatMap((p) => (p.trxId ? [normalizeTrxId(p.trxId)] : [])),
    ),
  ];
  if (trxIds.length === 0) return result;

  const [otherPayments, refunds, payouts] = await Promise.all([
    client.payment.findMany({
      where: { OR: [{ trxId: { in: trxIds } }, { providerRef: { in: trxIds } }] },
      select: {
        id: true,
        trxId: true,
        providerRef: true,
        status: true,
        booking: { select: { code: true } },
      },
    }),
    client.refund.findMany({
      where: { trxId: { in: trxIds } },
      select: { trxId: true, booking: { select: { code: true } } },
    }),
    client.payout.findMany({
      where: { trxId: { in: trxIds } },
      select: { trxId: true, booking: { select: { code: true } } },
    }),
  ]);

  for (const payment of payments) {
    if (!payment.trxId) continue;
    const trx = normalizeTrxId(payment.trxId);
    const uses: OtherTrxUse[] = [];
    for (const other of otherPayments) {
      if (other.id === payment.id) continue;
      if (other.trxId !== trx && other.providerRef !== trx) continue;
      uses.push({
        kind: "payment",
        label: `Payment for ${other.booking.code} (${PAYMENT_STATUS_LABEL[other.status] ?? other.status.toLowerCase()})`,
      });
    }
    for (const refund of refunds) {
      if (refund.trxId === trx) {
        uses.push({ kind: "refund", label: `Refund we sent for ${refund.booking.code}` });
      }
    }
    for (const payout of payouts) {
      if (payout.trxId === trx) {
        uses.push({ kind: "payout", label: `Tutor payout we sent for ${payout.booking.code}` });
      }
    }
    if (uses.length > 0) result.set(payment.id, uses);
  }
  return result;
}

/** Which of these TrxIDs any payment, refund or payout already carries. */
export async function findKnownTrxIds(
  trxIds: string[],
  client: PrismaClient = prisma,
): Promise<Set<string>> {
  const known = new Set<string>();
  const unique = [...new Set(trxIds.map(normalizeTrxId))];
  for (const part of chunks(unique)) {
    const [payments, refunds, payouts] = await Promise.all([
      client.payment.findMany({
        where: { OR: [{ trxId: { in: part } }, { providerRef: { in: part } }] },
        select: { trxId: true, providerRef: true },
      }),
      client.refund.findMany({ where: { trxId: { in: part } }, select: { trxId: true } }),
      client.payout.findMany({ where: { trxId: { in: part } }, select: { trxId: true } }),
    ]);
    for (const row of [...payments, ...refunds, ...payouts]) {
      if (row.trxId) known.add(row.trxId);
    }
    for (const row of payments) {
      if (row.providerRef) known.add(row.providerRef);
    }
  }
  return known;
}
