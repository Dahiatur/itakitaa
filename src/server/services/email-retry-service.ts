import type { PrismaClient } from "@prisma/client";
import { sendEmail } from "@/lib/email/provider";
import { sentBodyUpdate } from "@/lib/email/tracked";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";

export type DbClient = PrismaClient;

export const EMAIL_MAX_ATTEMPTS = 3;

export type EmailRetryResult = {
  scanned: number;
  sent: number;
  failed: number;
  skipped: number;
};

/**
 * Cron task: retry failed emails whose rendered payload was stored at enqueue
 * time. The atomic claim on `status: FAILED` keeps two overlapping cron runs
 * from sending the same message twice. Verification and reset emails are
 * retryable too because their one-time URLs live in the stored payload.
 */
export async function retryFailedEmails(
  options: { now?: Date; limit?: number } = {},
  client: DbClient = prisma,
): Promise<EmailRetryResult> {
  const now = options.now ?? new Date();
  const limit = options.limit ?? 25;

  const due = await client.emailLog.findMany({
    where: {
      status: "FAILED",
      attempts: { lt: EMAIL_MAX_ATTEMPTS },
      subject: { not: null },
      html: { not: null },
      text: { not: null },
    },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const log of due) {
    const claimed = await client.emailLog.updateMany({
      where: {
        id: log.id,
        status: "FAILED",
        attempts: { lt: EMAIL_MAX_ATTEMPTS },
      },
      data: {
        status: "PENDING",
        attempts: { increment: 1 },
        lastError: null,
      },
    });

    if (claimed.count === 0) {
      skipped += 1;
      continue;
    }

    try {
      await sendEmail({
        to: log.to,
        subject: log.subject as string,
        html: log.html as string,
        text: log.text as string,
        dedupeKey: log.dedupeKey,
      });

      await client.emailLog.updateMany({
        where: { id: log.id, status: "PENDING" },
        data: {
          status: "SENT",
          sentAt: now,
          lastError: null,
          ...sentBodyUpdate(log.type),
        },
      });
      sent += 1;
    } catch (error) {
      failed += 1;
      logger.error("Email retry failed", error, {
        emailLogId: log.id,
        type: log.type,
        dedupeKey: log.dedupeKey,
        attempts: log.attempts + 1,
      });

      await client.emailLog
        .updateMany({
          where: { id: log.id, status: "PENDING" },
          data: {
            status: "FAILED",
            lastError: String(error).slice(0, 500),
          },
        })
        .catch((updateError: unknown) => {
          logger.warn("Could not record failed email retry", {
            error: String(updateError),
          });
        });
    }
  }

  return {
    scanned: due.length,
    sent,
    failed,
    skipped,
  };
}
