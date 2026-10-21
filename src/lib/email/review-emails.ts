import { getAppUrl } from "@/lib/env";
import { sendTrackedEmail, type DbClient } from "@/lib/email/tracked";
import {
  reviewRequestEmail,
  tutorWarningEmail,
} from "@/lib/email/templates";

export async function sendReviewRequestEmail(input: {
  bookingId: string;
  bookingCode: string;
  courseName: string;
  student: { id: string; name: string; email: string };
  tutorName: string;
  client?: DbClient;
}) {
  const template = reviewRequestEmail({
    name: input.student.name,
    tutorName: input.tutorName,
    courseName: input.courseName,
    url: `${getAppUrl()}/bookings/${input.bookingId}`,
  });

  return sendTrackedEmail({
    dedupeKey: `booking:${input.bookingId}:review_request_student`,
    type: "REVIEW_REQUEST",
    to: input.student.email,
    userId: input.student.id,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

export async function sendTutorWarningEmail(input: {
  strikeId: string;
  tutor: { id: string; name: string; email: string };
  reason: string;
  client?: DbClient;
}) {
  const template = tutorWarningEmail({
    name: input.tutor.name,
    reason: input.reason,
    url: `${getAppUrl()}/dashboard`,
  });

  return sendTrackedEmail({
    dedupeKey: `strike:${input.strikeId}:tutor_warning`,
    type: "TUTOR_WARNING",
    to: input.tutor.email,
    userId: input.tutor.id,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}
