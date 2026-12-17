import { timingSafeEqual } from "crypto";
import { handleApiError, jsonError, jsonOk } from "@/lib/api";
import { logger } from "@/lib/logger";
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

export const dynamic = "force-dynamic";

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

    const now = new Date();
    const holds = await expireHolds({ now });
    const reviews = await expirePaymentReviews({ now });
    // Auto-release first so a very old booking completes without also sending
    // a "how did it go?" prompt in the same tick.
    const autoReleased = await autoCompleteDueBookings({ now });
    const completionPrompts = await markCompletionPending({ now });
    const reminders = await sendDueReminders({ now });
    const reviewRequests = await sendDueReviewRequests({ now });
    const referrals = await qualifyReferrals({ now });
    const emailRetries = await retryFailedEmails({ now });

    return jsonOk({
      ranAt: now.toISOString(),
      tasks: {
        expiredHolds: holds.expired,
        expiredPaymentReviews: reviews.expired,
        autoCompletedBookings: autoReleased.completed,
        autoCompleteErrors: autoReleased.errors,
        completionPromptsSent: completionPrompts.prompted,
        completionsMoved: completionPrompts.moved,
        remindersSent: reminders.reminders,
        reminders24h: reminders.sent24h,
        reminders2h: reminders.sent2h,
        reminderSms: reminders.sms,
        reviewRequestsSent: reviewRequests.sent,
        reviewRequestsDuplicate: reviewRequests.duplicate,
        reviewRequestsFailed: reviewRequests.failed,
        referralsQualified: referrals.qualified,
        referralsHeld: referrals.held,
        emailsRetried: emailRetries.sent,
        emailRetryErrors: emailRetries.failed,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
