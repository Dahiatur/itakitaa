import { getAppUrl } from "@/lib/env";
import { sendTrackedEmail, type DbClient } from "@/lib/email/tracked";
import { materialsAddedEmail } from "@/lib/email/templates";

/**
 * One email per student per hour per session, so a tutor uploading five
 * slides in a row doesn't send five emails (D067).
 */
export async function sendMaterialsAddedEmail(input: {
  scopeId: string;
  bookingId: string;
  student: { id: string; name: string; email: string };
  tutorName: string;
  courseName: string;
  fileNames: string[];
  now: Date;
  client?: DbClient;
}) {
  const template = materialsAddedEmail({
    name: input.student.name,
    tutorName: input.tutorName,
    courseName: input.courseName,
    fileNames: input.fileNames,
    url: `${getAppUrl()}/bookings/${input.bookingId}#materials`,
  });
  const hour = input.now.toISOString().slice(0, 13);

  return sendTrackedEmail({
    dedupeKey: `materials:${input.scopeId}:${input.student.id}:${hour}`,
    type: "MATERIALS_ADDED",
    to: input.student.email,
    userId: input.student.id,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}
