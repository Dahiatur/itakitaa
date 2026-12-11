import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import {
  matchStatement,
  parseBkashStatement,
  type MatchProblem,
  type OtherTrxUse,
  type StatementColumns,
  type StatementRow,
} from "@/lib/bkash-statement";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { confirmPayment } from "@/server/services/payment-service";
import { findKnownTrxIds, findOtherTrxIdUses } from "@/server/services/trx-id-queries";

/**
 * bKash statement matching for the payment queue (D061). Matching only reads.
 * Confirming re-parses the same file and re-matches on the server, so the
 * browser can't confirm a payment the statement doesn't back.
 */

export type StatementOverride = { headerRow?: number; columns: StatementColumns };

export type MatchedPaymentView = {
  paymentId: string;
  bookingId: string;
  bookingCode: string;
  studentName: string;
  tutorName: string;
  classTitle: string | null;
  amountDue: number;
  trxId: string | null;
  senderPhone: string | null;
  submittedAt: string | null;
  reviewExpiresAt: string | null;
  outcome: "ready" | "check" | "missing";
  problems: MatchProblem[];
  otherUses: OtherTrxUse[];
  row: StatementRow | null;
};

export type StatementMatchView =
  | {
      ok: true;
      fingerprint: string;
      headerRow: number;
      headers: string[];
      columns: StatementColumns;
      rowCount: number;
      skipped: number;
      payments: MatchedPaymentView[];
      unclaimed: StatementRow[];
      unclaimedTotal: number;
    }
  | { ok: false; message: string; headerRow: number; headers: string[] };

const UNCLAIMED_SHOWN = 50;

export function statementFingerprint(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 12);
}

export async function matchStatementForAdmin(
  text: string,
  override?: StatementOverride,
  client: PrismaClient = prisma,
): Promise<StatementMatchView> {
  const parsed = parseBkashStatement(text, override);
  if (!parsed.ok) return parsed;

  const waiting = await client.payment.findMany({
    where: { status: "SUBMITTED" },
    orderBy: [{ submittedAt: "asc" }, { createdAt: "asc" }],
    take: 500,
    select: {
      id: true,
      trxId: true,
      amountDue: true,
      senderPhone: true,
      submittedAt: true,
      booking: {
        select: {
          id: true,
          code: true,
          paymentReviewExpiresAt: true,
          student: { select: { name: true } },
          tutor: { select: { user: { select: { name: true } } } },
          cohort: { select: { title: true } },
        },
      },
    },
  });

  const [usedElsewhere, knownTrxIds] = await Promise.all([
    findOtherTrxIdUses(waiting, client),
    findKnownTrxIds(
      parsed.rows.map((row) => row.trxId),
      client,
    ),
  ]);
  const matched = matchStatement({
    rows: parsed.rows,
    payments: waiting,
    usedElsewhere,
    knownTrxIds,
  });
  const byId = new Map(waiting.map((p) => [p.id, p]));

  const payments: MatchedPaymentView[] = matched.payments.map((m) => {
    const p = byId.get(m.paymentId)!;
    return {
      paymentId: p.id,
      bookingId: p.booking.id,
      bookingCode: p.booking.code,
      studentName: p.booking.student.name,
      tutorName: p.booking.tutor.user.name,
      classTitle: p.booking.cohort?.title ?? null,
      amountDue: p.amountDue,
      trxId: p.trxId,
      senderPhone: p.senderPhone,
      submittedAt: p.submittedAt?.toISOString() ?? null,
      reviewExpiresAt: p.booking.paymentReviewExpiresAt?.toISOString() ?? null,
      outcome: m.outcome,
      problems: m.outcome === "check" ? m.problems : [],
      otherUses: usedElsewhere.get(p.id) ?? [],
      row: m.outcome === "missing" ? null : m.row,
    };
  });

  return {
    ok: true,
    fingerprint: statementFingerprint(text),
    headerRow: parsed.headerRow,
    headers: parsed.headers,
    columns: parsed.columns,
    rowCount: parsed.rows.length,
    skipped: parsed.skipped,
    payments,
    unclaimed: matched.unclaimed.slice(0, UNCLAIMED_SHOWN),
    unclaimedTotal: matched.unclaimed.length,
  };
}

export type StatementConfirmResult = {
  confirmed: { paymentId: string; bookingCode: string }[];
  skipped: { paymentId: string; bookingCode: string | null; reason: string }[];
};

/** Confirms the chosen payments that the statement fully backs. */
export async function confirmStatementMatches(
  adminId: string,
  input: { text: string; override?: StatementOverride; paymentIds: string[] },
  client: PrismaClient = prisma,
): Promise<StatementConfirmResult> {
  const view = await matchStatementForAdmin(input.text, input.override, client);
  if (!view.ok) {
    throw new ApiError("STATEMENT_UNREADABLE", view.message, 400);
  }

  const byId = new Map(view.payments.map((p) => [p.paymentId, p]));
  const result: StatementConfirmResult = { confirmed: [], skipped: [] };

  for (const paymentId of [...new Set(input.paymentIds)]) {
    const match = byId.get(paymentId);
    if (!match) {
      result.skipped.push({
        paymentId,
        bookingCode: null,
        reason: "No longer waiting for review.",
      });
      continue;
    }
    if (match.outcome !== "ready" || !match.row) {
      result.skipped.push({
        paymentId,
        bookingCode: match.bookingCode,
        reason: "The statement doesn't fully back this payment. Review it by hand.",
      });
      continue;
    }
    try {
      await confirmPayment(
        adminId,
        paymentId,
        {
          statement: {
            statement: view.fingerprint,
            line: match.row.line,
            amountPaisa: match.row.amountPaisa,
            sender: match.row.sender,
            time: match.row.time,
          },
        },
        client,
      );
      result.confirmed.push({ paymentId, bookingCode: match.bookingCode });
    } catch (error) {
      const reason =
        error instanceof ApiError
          ? error.message
          : "Something went wrong confirming this one. Try it from its own page.";
      if (!(error instanceof ApiError)) {
        logger.error("Statement confirm failed", error, { paymentId });
      }
      result.skipped.push({ paymentId, bookingCode: match.bookingCode, reason });
    }
  }

  await client.auditLog.create({
    data: {
      actorId: adminId,
      action: "PAYMENT_STATEMENT_MATCHED",
      entityType: "PaymentStatement",
      entityId: view.fingerprint,
      metadata: {
        statementRows: view.rowCount,
        requested: input.paymentIds.length,
        confirmed: result.confirmed.map((c) => c.bookingCode),
        skipped: result.skipped.map((s) => ({ booking: s.bookingCode, reason: s.reason })),
      },
    },
  });

  return result;
}
