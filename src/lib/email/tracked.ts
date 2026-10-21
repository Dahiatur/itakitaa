import type { EmailType, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { sendEmail } from "@/lib/email/provider";

export type DbClient = PrismaClient;

export type TrackedEmailResult = "sent" | "duplicate" | "failed";

export type TrackedEmailInput = {
  dedupeKey: string;
  type: EmailType;
  to: string;
  userId?: string | null;
  bookingId?: string | null;
  subject: string;
  html: string;
  text: string;
  client?: DbClient;
};

/**
 * Sends an email once per dedupeKey. EmailLog.dedupeKey is unique, so a retry
 * (or a second admin click) can never send a duplicate. Failures are recorded
 * for the M7 retry task but never bubble up into a money transaction.
 */
export async function sendTrackedEmail(
  input: TrackedEmailInput,
): Promise<TrackedEmailResult> {
  const client = input.client ?? prisma;

  let logId: string;
  try {
    const log = await client.emailLog.create({
      data: {
        dedupeKey: input.dedupeKey,
        type: input.type,
        status: "PENDING",
        to: input.to,
        userId: input.userId ?? null,
        bookingId: input.bookingId ?? null,
        subject: input.subject,
        html: input.html,
        text: input.text,
      },
      select: { id: true },
    });
    logId = log.id;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return "duplicate";
    }
    logger.error("Could not create email log", error, {
      type: input.type,
      dedupeKey: input.dedupeKey,
    });
    return "failed";
  }

  try {
    await sendEmail({
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      dedupeKey: input.dedupeKey,
    });

    await client.emailLog
      .update({
        where: { id: logId },
        data: {
          status: "SENT",
          sentAt: new Date(),
          attempts: { increment: 1 },
          lastError: null,
        },
      })
      .catch((error: unknown) => {
        logger.warn("Could not mark email as sent", { error: String(error) });
      });

    return "sent";
  } catch (error) {
    await client.emailLog
      .update({
        where: { id: logId },
        data: {
          status: "FAILED",
          attempts: { increment: 1 },
          lastError: String(error).slice(0, 500),
        },
      })
      .catch((updateError: unknown) => {
        logger.warn("Could not record email failure", {
          error: String(updateError),
        });
      });

    logger.error("Could not send email", error, {
      type: input.type,
      dedupeKey: input.dedupeKey,
    });
    return "failed";
  }
}
