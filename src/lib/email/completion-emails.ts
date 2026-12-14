import { AUTO_RELEASE_HOURS } from "@/config/completion";
import { TIMEZONE } from "@/config/booking";
import { getAppUrl } from "@/lib/env";
import { sendTrackedEmail, type DbClient } from "@/lib/email/tracked";
import {
  completionPromptEmail,
  reminder24hEmail,
  reminder2hEmail,
} from "@/lib/email/templates";

type Participant = {
  id: string;
  name: string;
  email: string;
};

export type CompletionEmailBooking = {
  id: string;
  code: string;
  courseName: string;
  startAt: Date;
  endAt: Date;
  meetLink: string | null;
  student: Participant;
  tutor: Participant;
};

const fullDateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: TIMEZONE,
});

function bookingUrl(bookingId: string): string {
  return `${getAppUrl()}/bookings/${bookingId}`;
}

export type TrackedEmailBatchResult = {
  sent: number;
  duplicate: number;
  failed: number;
};

export function countResults(
  results: Awaited<ReturnType<typeof sendTrackedEmail>>[],
): TrackedEmailBatchResult {
  return {
    sent: results.filter((result) => result === "sent").length,
    duplicate: results.filter((result) => result === "duplicate").length,
    failed: results.filter((result) => result === "failed").length,
  };
}

export type ReminderWindowType = "REMINDER_24H" | "REMINDER_2H";

/**
 * The start time is part of the key so a rescheduled session gets fresh
 * reminders for its new time (D049).
 */
export function reminderKeyPart(window: ReminderWindowType, startAt: Date): string {
  return `${window === "REMINDER_24H" ? "reminder_24h" : "reminder_2h"}@${startAt.getTime()}`;
}

/**
 * One reminder email to one person (D066). The caller owns the dedupe key:
 * a 1-on-1 tutor gets one per booking, a group-class tutor one per class.
 */
export async function sendReminderEmail(input: {
  window: ReminderWindowType;
  dedupeKey: string;
  recipient: Participant;
  otherName: string;
  courseName: string;
  startAt: Date;
  meetLink: string | null;
  bookingId: string;
  url?: string;
  groupTutor?: boolean;
  client?: DbClient;
}): Promise<Awaited<ReturnType<typeof sendTrackedEmail>>> {
  const templateFor = input.window === "REMINDER_24H"
    ? reminder24hEmail
    : reminder2hEmail;
  const template = templateFor({
    name: input.recipient.name,
    otherName: input.otherName,
    courseName: input.courseName,
    startAtLabel: fullDateTime.format(input.startAt),
    meetLink: input.meetLink,
    url: input.url ?? bookingUrl(input.bookingId),
    groupTutor: input.groupTutor,
  });

  return sendTrackedEmail({
    dedupeKey: input.dedupeKey,
    type: input.window,
    to: input.recipient.email,
    userId: input.recipient.id,
    bookingId: input.bookingId,
    subject: template.subject,
    html: template.html,
    text: template.text,
    client: input.client,
  });
}

export async function sendCompletionPromptEmails(input: {
  booking: CompletionEmailBooking;
  client?: DbClient;
}): Promise<TrackedEmailBatchResult> {
  const { booking } = input;
  const url = bookingUrl(booking.id);
  const endedAtLabel = fullDateTime.format(booking.endAt);
  const autoReleaseAtLabel = fullDateTime.format(
    new Date(booking.endAt.getTime() + AUTO_RELEASE_HOURS * 60 * 60 * 1000),
  );

  const studentTemplate = completionPromptEmail({
    name: booking.student.name,
    otherName: booking.tutor.name,
    courseName: booking.courseName,
    endedAtLabel,
    autoReleaseAtLabel,
    role: "STUDENT",
    url,
  });
  const tutorTemplate = completionPromptEmail({
    name: booking.tutor.name,
    otherName: booking.student.name,
    courseName: booking.courseName,
    endedAtLabel,
    autoReleaseAtLabel,
    role: "TUTOR",
    url,
  });

  const results = await Promise.all([
    sendTrackedEmail({
      dedupeKey: `booking:${booking.id}:completion_prompt@${booking.endAt.getTime()}_student`,
      type: "COMPLETION_PROMPT",
      to: booking.student.email,
      userId: booking.student.id,
      bookingId: booking.id,
      subject: studentTemplate.subject,
      html: studentTemplate.html,
      text: studentTemplate.text,
      client: input.client,
    }),
    sendTrackedEmail({
      dedupeKey: `booking:${booking.id}:completion_prompt@${booking.endAt.getTime()}_tutor`,
      type: "COMPLETION_PROMPT",
      to: booking.tutor.email,
      userId: booking.tutor.id,
      bookingId: booking.id,
      subject: tutorTemplate.subject,
      html: tutorTemplate.html,
      text: tutorTemplate.text,
      client: input.client,
    }),
  ]);

  return countResults(results);
}
