import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { sendSms, toBdInternational } from "@/lib/sms/provider";

export type DbClient = PrismaClient;

export type TrackedSmsResult = "sent" | "duplicate" | "failed" | "no_number";

/** A failed reminder is tried again on later cron runs, up to this many times. */
export const SMS_MAX_ATTEMPTS = 3;

/** The number in the form the gateway takes, or null when it isn't a BD mobile. */
export function smsNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  try {
    return toBdInternational(phone);
  } catch {
    return null;
  }
}

/**
 * Sends one SMS per dedupeKey (D066). `SmsLog.dedupeKey` is unique, so a cron
 * run twice never texts anyone twice. A failed send stays FAILED and is
 * claimed again by a later call with the same key, up to SMS_MAX_ATTEMPTS.
 * Never throws: an SMS problem must not stop the email or the cron run.
 */
export async function sendTrackedSms(input: {
  dedupeKey: string;
  kind: string;
  phone: string | null | undefined;
  text: string;
  userId?: string | null;
  bookingId?: string | null;
  client?: DbClient;
}): Promise<TrackedSmsResult> {
  const client = input.client ?? prisma;
  const to = smsNumber(input.phone);
  if (!to) return "no_number";

  let logId: string;
  try {
    const log = await client.smsLog.create({
      data: {
        dedupeKey: input.dedupeKey,
        kind: input.kind,
        status: "PENDING",
        to,
        userId: input.userId ?? null,
        bookingId: input.bookingId ?? null,
        text: input.text,
      },
      select: { id: true },
    });
    logId = log.id;
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      logger.error("Could not create SMS log", error, { dedupeKey: input.dedupeKey });
      return "failed";
    }
    // Already logged. Retry only a failed send that still has attempts left,
    // and claim it with a guarded update so two runs can't both send it.
    const claim = await client.smsLog.updateMany({
      where: {
        dedupeKey: input.dedupeKey,
        status: "FAILED",
        attempts: { lt: SMS_MAX_ATTEMPTS },
      },
      data: { status: "PENDING" },
    });
    if (claim.count === 0) return "duplicate";
    const existing = await client.smsLog.findUnique({
      where: { dedupeKey: input.dedupeKey },
      select: { id: true },
    });
    if (!existing) return "duplicate";
    logId = existing.id;
  }

  try {
    await sendSms({ to, text: input.text });
    await client.smsLog
      .update({
        where: { id: logId },
        data: { status: "SENT", sentAt: new Date(), attempts: { increment: 1 }, lastError: null },
      })
      .catch((error: unknown) => {
        logger.warn("Could not mark SMS as sent", { error: String(error) });
      });
    return "sent";
  } catch (error) {
    await client.smsLog
      .update({
        where: { id: logId },
        data: {
          status: "FAILED",
          attempts: { increment: 1 },
          lastError: String(error).slice(0, 500),
        },
      })
      .catch((updateError: unknown) => {
        logger.warn("Could not record SMS failure", { error: String(updateError) });
      });
    logger.error("Could not send SMS", error, { kind: input.kind, dedupeKey: input.dedupeKey });
    return "failed";
  }
}
