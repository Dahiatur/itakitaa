import { getAdminEmail, getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import { sendTrackedEmail, type DbClient } from "@/lib/email/tracked";
import {
  bookingCancelledEmail,
  bookingRescheduledEmail,
  paymentConfirmedStudentEmail,
  paymentConfirmedTutorEmail,
  paymentRejectedEmail,
  paymentReviewExpiredAdminEmail,
  paymentSubmittedAdminEmail,
  payoutSentEmail,
  refundIssuedEmail,
} from "@/lib/email/templates";

function bookingUrl(bookingId: string): string {
  return `${getAppUrl()}/bookings/${bookingId}`;
}

export async function sendPaymentSubmittedAdminEmail(input: {
  bookingId: string;
  bookingCode: string;
  studentName: string;
  tutorName: string;
  amount: number;
  trxId: string;
  senderPhone: string;
  client?: DbClient;
}) {
  const adminEmail = getAdminEmail();
  if (!adminEmail) {
    logger.warn("ADMIN_EMAIL is not set; skipped payment-submitted alert", {
      bookingId: input.bookingId,
    });
    return "skipped" as const;
  }

  const template = paymentSubmittedAdminEmail({
    studentName: input.studentName,
    tutorName: input.tutorName,
    bookingCode: input.bookingCode,
    amount: input.amount,
    trxId: input.trxId,
    senderPhone: input.senderPhone,
    url: `${getAppUrl()}/admin/payments`,
  });

  return sendTrackedEmail({
    dedupeKey: `booking:${input.bookingId}:payment_submitted_admin`,
    type: "PAYMENT_SUBMITTED_ADMIN",
    to: adminEmail,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

export async function sendPaymentConfirmedEmails(input: {
  bookingId: string;
  bookingCode: string;
  student: { id: string; name: string; email: string };
  tutor: { id: string; name: string; email: string };
  courseName: string;
  startAtLabel: string;
  amount: number;
  tutorPayout: number;
  meetLink: string | null;
  client?: DbClient;
}) {
  const url = bookingUrl(input.bookingId);

  const studentTemplate = paymentConfirmedStudentEmail({
    name: input.student.name,
    tutorName: input.tutor.name,
    courseName: input.courseName,
    startAtLabel: input.startAtLabel,
    amount: input.amount,
    meetLink: input.meetLink,
    url,
  });

  const tutorTemplate = paymentConfirmedTutorEmail({
    name: input.tutor.name,
    studentName: input.student.name,
    courseName: input.courseName,
    startAtLabel: input.startAtLabel,
    amount: input.amount,
    tutorPayout: input.tutorPayout,
    meetLink: input.meetLink,
    url,
  });

  await Promise.all([
    sendTrackedEmail({
      dedupeKey: `booking:${input.bookingId}:payment_confirmed_student`,
      type: "PAYMENT_CONFIRMED",
      to: input.student.email,
      userId: input.student.id,
      bookingId: input.bookingId,
      subject: studentTemplate.subject,
      html: studentTemplate.html,
      text: studentTemplate.text,
      client: input.client,
    }),
    sendTrackedEmail({
      dedupeKey: `booking:${input.bookingId}:payment_confirmed_tutor`,
      type: "PAYMENT_CONFIRMED",
      to: input.tutor.email,
      userId: input.tutor.id,
      bookingId: input.bookingId,
      subject: tutorTemplate.subject,
      html: tutorTemplate.html,
      text: tutorTemplate.text,
      client: input.client,
    }),
  ]);
}

export async function sendPaymentReviewExpiredAdminEmail(input: {
  bookingId: string;
  bookingCode: string;
  studentName: string;
  tutorName: string;
  amountDue: number;
  refundId: string | null;
  client?: DbClient;
}) {
  const adminEmail = getAdminEmail();
  if (!adminEmail) {
    logger.error("ADMIN_EMAIL is not set; skipped review-expiry alert", {
      bookingId: input.bookingId,
    });
    return "skipped" as const;
  }

  const template = paymentReviewExpiredAdminEmail({
    bookingCode: input.bookingCode,
    studentName: input.studentName,
    tutorName: input.tutorName,
    amount: input.amountDue,
    url: `${getAppUrl()}/admin/refunds`,
  });

  return sendTrackedEmail({
    dedupeKey: `booking:${input.bookingId}:payment_review_expired_admin`,
    type: "PAYMENT_SUBMITTED_ADMIN",
    to: adminEmail,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

export async function sendPaymentRejectedEmail(input: {
  bookingId: string;
  bookingCode: string;
  student: { id: string; name: string; email: string };
  reason: string;
  refundAmount: number;
  client?: DbClient;
}) {
  const template = paymentRejectedEmail({
    name: input.student.name,
    bookingCode: input.bookingCode,
    reason: input.reason,
    refundAmount: input.refundAmount,
    url: `${getAppUrl()}/search`,
  });

  return sendTrackedEmail({
    dedupeKey: `booking:${input.bookingId}:payment_rejected_student`,
    type: "PAYMENT_REJECTED",
    to: input.student.email,
    userId: input.student.id,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

export async function sendBookingCancelledEmail(input: {
  bookingId: string;
  bookingCode: string;
  recipient: "student" | "tutor";
  user: { id: string; name: string; email: string };
  reason: string;
  refundAmount: number;
  goodwill: number;
  client?: DbClient;
}) {
  const template = bookingCancelledEmail({
    name: input.user.name,
    bookingCode: input.bookingCode,
    reason: input.reason,
    refundAmount: input.refundAmount,
    goodwill: input.goodwill,
    url: bookingUrl(input.bookingId),
    recipient: input.recipient,
  });

  return sendTrackedEmail({
    dedupeKey: `booking:${input.bookingId}:cancelled_${input.recipient}`,
    type: "BOOKING_CANCELLED",
    to: input.user.email,
    userId: input.user.id,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

export async function sendBookingRescheduledEmail(input: {
  bookingId: string;
  bookingCode: string;
  courseName: string;
  recipient: "student" | "tutor";
  user: { id: string; name: string; email: string };
  oldStartLabel: string;
  newStartAt: Date;
  newStartLabel: string;
  note: string;
  client?: DbClient;
}) {
  const template = bookingRescheduledEmail({
    name: input.user.name,
    bookingCode: input.bookingCode,
    courseName: input.courseName,
    oldStartLabel: input.oldStartLabel,
    newStartLabel: input.newStartLabel,
    note: input.note,
    recipient: input.recipient,
    url: bookingUrl(input.bookingId),
  });

  return sendTrackedEmail({
    dedupeKey: `booking:${input.bookingId}:rescheduled@${input.newStartAt.getTime()}_${input.recipient}`,
    type: "BOOKING_RESCHEDULED",
    to: input.user.email,
    userId: input.user.id,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

export async function sendRefundIssuedEmail(input: {
  bookingId: string;
  bookingCode: string;
  refundId: string;
  student: { id: string; name: string; email: string };
  amount: number;
  kind: "SESSION" | "GOODWILL";
  trxId: string;
  client?: DbClient;
}) {
  const template = refundIssuedEmail({
    name: input.student.name,
    bookingCode: input.bookingCode,
    amount: input.amount,
    kind: input.kind,
    trxId: input.trxId,
  });

  return sendTrackedEmail({
    dedupeKey: `refund:${input.refundId}:issued`,
    type: "REFUND_ISSUED",
    to: input.student.email,
    userId: input.student.id,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

export async function sendPayoutSentEmail(input: {
  bookingId: string;
  bookingCode: string;
  payoutId: string;
  tutor: { id: string; name: string; email: string };
  amount: number;
  trxId: string;
  client?: DbClient;
}) {
  const template = payoutSentEmail({
    name: input.tutor.name,
    bookingCode: input.bookingCode,
    amount: input.amount,
    trxId: input.trxId,
  });

  return sendTrackedEmail({
    dedupeKey: `payout:${input.payoutId}:sent`,
    type: "PAYOUT_SENT",
    to: input.tutor.email,
    userId: input.tutor.id,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}
