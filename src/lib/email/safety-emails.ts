import { getAdminEmail, getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import { sendTrackedEmail, type DbClient } from "@/lib/email/tracked";
import {
  flagAlertAdminEmail,
  heldReviewAdminEmail,
  reportAlertAdminEmail,
} from "@/lib/email/templates";

export async function sendReportAdminAlert(input: {
  reportId: string;
  bookingId: string;
  bookingCode: string;
  categoryLabel: string;
  reporterName: string;
  reportedName: string;
  details: string;
  client?: DbClient;
}) {
  const adminEmail = getAdminEmail();
  if (!adminEmail) {
    logger.warn("ADMIN_EMAIL is not set; skipped safety-report alert", {
      reportId: input.reportId,
    });
    return "skipped" as const;
  }

  const template = reportAlertAdminEmail({
    bookingCode: input.bookingCode,
    categoryLabel: input.categoryLabel,
    reporterName: input.reporterName,
    reportedName: input.reportedName,
    details: input.details,
    url: `${getAppUrl()}/admin/reports`,
  });

  return sendTrackedEmail({
    dedupeKey: `report:${input.reportId}:admin_alert`,
    type: "REPORT_ALERT",
    to: adminEmail,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

/** At most one alert per booking and sender in each clock hour. */
export async function sendFlagAdminAlert(input: {
  messageId: string;
  senderId: string;
  now: Date;
  bookingId: string;
  bookingCode: string;
  senderName: string;
  flagSummary: string;
  client?: DbClient;
}) {
  const adminEmail = getAdminEmail();
  if (!adminEmail) {
    logger.warn("ADMIN_EMAIL is not set; skipped chat-flag alert", {
      messageId: input.messageId,
    });
    return "skipped" as const;
  }

  const template = flagAlertAdminEmail({
    bookingCode: input.bookingCode,
    senderName: input.senderName,
    flagSummary: input.flagSummary,
    url: `${getAppUrl()}/admin/flags`,
  });

  return sendTrackedEmail({
    dedupeKey: `booking:${input.bookingId}:sender:${input.senderId}:flag_alert:${input.now.toISOString().slice(0, 13)}`,
    type: "FLAG_ALERT",
    to: adminEmail,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

/** D097: tells the team a review was held for a phone number. */
export async function sendHeldReviewAdminAlert(input: {
  reviewId: string;
  bookingId: string;
  bookingCode: string;
  studentName: string;
  client?: DbClient;
}) {
  const adminEmail = getAdminEmail();
  if (!adminEmail) {
    logger.warn("ADMIN_EMAIL is not set; skipped held-review alert", {
      reviewId: input.reviewId,
    });
    return "skipped" as const;
  }

  const template = heldReviewAdminEmail({
    bookingCode: input.bookingCode,
    studentName: input.studentName,
    url: `${getAppUrl()}/admin/reviews`,
  });

  return sendTrackedEmail({
    dedupeKey: `review:${input.reviewId}:held_alert`,
    type: "FLAG_ALERT",
    to: adminEmail,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}
