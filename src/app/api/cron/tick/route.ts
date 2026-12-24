import { timingSafeEqual } from "crypto";
import * as Sentry from "@sentry/nextjs";
import { handleApiError, jsonError, jsonOk } from "@/lib/api";
import { logger } from "@/lib/logger";
import { checkBackupFreshness } from "@/server/services/backup-check-service";
import { expireHolds } from "@/server/services/booking-service";
import {
  autoCompleteDueBookings,
  markCompletionPending,
} from "@/server/services/completion-service";
import { sendDueReminders } from "@/server/services/reminder-service";
import { retryFailedEmails } from "@/server/services/email-retry-service";
import { sendDueReviewRequests } from "@/server/services/review-service";
import { expirePaymentReviews } from "@/server/services/payment-service";
import { qualifyReferrals } from "@/server/services/referral-service";
import { buildDueWeeklyBatch } from "@/server/services/payout-batch-service";
import { remindMissingPayoutNumbers } from "@/server/services/payout-account-service";

export const dynamic = "force-dynamic";

/**
 * The scheduler calls this about every 10 minutes. GitHub Actions schedules
 * can run late, so Sentry only alerts after an hour with no check-in.
 */
const CRON_MONITOR = {
  schedule: { type: "crontab" as const, value: "*/10 * * * *" },
  checkinMargin: 60,
  maxRuntime: 5,
  timezone: "UTC",
  failureIssueThreshold: 1,
  recoveryThreshold: 1,
};

/**
 * Single cron entry point (see docs/HANDOFF.md for the Vercel schedule).
 * Every task must be safe to run twice.
 *
 * Accepted credentials:
 *   Authorization: Bearer <CRON_SECRET>
 *   ?secret=<CRON_SECRET>
 */
function readSecret(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  if (header.toLowerCase().startsWith("bearer ")) {
    return header.slice(7).trim();
  }
  return new URL(request.url).searchParams.get("secret")?.trim() ?? "";
}

function secretsMatch(provided: string, expected: string): boolean {
  const providedBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  if (providedBytes.length !== expectedBytes.length) return false;
  return timingSafeEqual(providedBytes, expectedBytes);
}

export async function GET(request: Request) {
  try {
    const expected = process.env.CRON_SECRET?.trim() ?? "";

    if (!expected) {
      logger.error("CRON_SECRET is not configured; refusing to run cron");
      return jsonError(
        "CRON_NOT_CONFIGURED",
        "Cron isn't configured on this server yet.",
        503,
      );
    }

    const provided = readSecret(request);
    if (!provided || !secretsMatch(provided, expected)) {
      return jsonError(
        "UNAUTHORIZED",
        "That cron request wasn't authorised.",
        401,
      );
    }

    // Sentry Crons check-in (D072): a run that fails, or no run for over an
    // hour, sends an alert. A no-op until NEXT_PUBLIC_SENTRY_DSN is set.
    const tasks = await Sentry.withMonitor("cron-tick", runTasks, CRON_MONITOR);
    return jsonOk(tasks);
  } catch (error) {
    return handleApiError(error);
  }
}

async function runTasks() {
  const now = new Date();
  const failed: string[] = [];
  // One broken row in one task must not stop reminders, auto-release or the
  // Sunday payout batch. The run still fails at the end, so Sentry alerts.
  const step = async <T>(name: string, task: () => Promise<T>): Promise<T | null> => {
    try {
      return await task();
    } catch (error) {
      failed.push(name);
      logger.error(`Cron task failed: ${name}`, error);
      return null;
    }
  };

  const holds = await step("holds", () => expireHolds({ now }));
  const reviews = await step("paymentReviews", () => expirePaymentReviews({ now }));
  // Auto-release first so a very old booking completes without also sending
  // a "how did it go?" prompt in the same tick.
  const autoReleased = await step("autoRelease", () => autoCompleteDueBookings({ now }));
  const completionPrompts = await step("completionPrompts", () => markCompletionPending({ now }));
  const reminders = await step("reminders", () => sendDueReminders({ now }));
  const reviewRequests = await step("reviewRequests", () => sendDueReviewRequests({ now }));
  const referrals = await step("referrals", () => qualifyReferrals({ now }));
  // After auto-release, so classes that finished before Saturday midnight
  // are in this week's batch (D081).
  const payoutBatch = await step("payoutBatch", () => buildDueWeeklyBatch({ now }));
  const payoutNumberReminders = await step("payoutNumberReminders", () =>
    remindMissingPayoutNumbers({ now }),
  );
  const emailRetries = await step("emailRetries", () => retryFailedEmails({ now }));

  const backup = await step("backupCheck", () => checkBackupFreshness({ now }));

  if (failed.length > 0) {
    throw new Error(`Cron tasks failed: ${failed.join(", ")}`);
  }

  return {
    ranAt: now.toISOString(),
    tasks: {
      expiredHolds: holds!.expired,
      expiredPaymentReviews: reviews!.expired,
      autoCompletedBookings: autoReleased!.completed,
      autoCompleteErrors: autoReleased!.errors,
      heldForClassCheck: autoReleased!.held,
      completionPromptsSent: completionPrompts!.prompted,
      classCheckSms: completionPrompts!.texted,
      completionsMoved: completionPrompts!.moved,
      remindersSent: reminders!.reminders,
      reminders24h: reminders!.sent24h,
      reminders2h: reminders!.sent2h,
      reminderSms: reminders!.sms,
      reviewRequestsSent: reviewRequests!.sent,
      reviewRequestsDuplicate: reviewRequests!.duplicate,
      reviewRequestsFailed: reviewRequests!.failed,
      referralsQualified: referrals!.qualified,
      referralsHeld: referrals!.held,
      payoutBatchBuilt: payoutBatch!.built,
      payoutBatchTutors: payoutBatch!.transfers,
      payoutsHeld: payoutBatch!.held,
      payoutNumberReminders: payoutNumberReminders!.sent,
      emailsRetried: emailRetries!.sent,
      emailRetryErrors: emailRetries!.failed,
      databaseBackup: backup,
    },
  };
}
