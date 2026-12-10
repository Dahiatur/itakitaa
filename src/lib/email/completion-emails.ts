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

function countResults(
  results: Awaited<ReturnType<typeof sendTrackedEmail>>[],
): TrackedEmailBatchResult {
  return {
    sent: results.filter((result) => result === "sent").length,
    duplicate: results.filter((result) => result === "duplicate").length,
    failed: results.filter((result) => result === "failed").length,
  };
}

export async function sendReminderEmails(input: {
  booking: CompletionEmailBooking;
  window: "REMINDER_24H" | "REMINDER_2H";
  client?: DbClient;
}): Promise<TrackedEmailBatchResult> {
  const { booking } = input;
  const url = bookingUrl(booking.id);
  const startAtLabel = fullDateTime.format(booking.startAt);
  const templateFor = input.window === "REMINDER_24H"
    ? reminder24hEmail
    : reminder2hEmail;
  // The start time is part of the key so a rescheduled session gets fresh
  // reminders for its new time (D049).
  const keyPart = `${
    input.window === "REMINDER_24H" ? "reminder_24h" : "reminder_2h"
  }@${booking.startAt.getTime()}`;

  const studentTemplate = templateFor({
    name: booking.student.name,
    otherName: booking.tutor.name,
    courseName: booking.courseName,
    startAtLabel,
    meetLink: booking.meetLink,
    url,
  });
  const tutorTemplate = templateFor({
    name: booking.tutor.name,
    otherName: booking.student.name,
    courseName: booking.courseName,
    startAtLabel,
    meetLink: booking.meetLink,
    url,
  });

  const results = await Promise.all([
    sendTrackedEmail({
      dedupeKey: `booking:${booking.id}:${keyPart}_student`,
      type: input.window,
      to: booking.student.email,
      userId: booking.student.id,
      bookingId: booking.id,
      subject: studentTemplate.subject,
      html: studentTemplate.html,
      text: studentTemplate.text,
      client: input.client,
    }),
    sendTrackedEmail({
      dedupeKey: `booking:${booking.id}:${keyPart}_tutor`,
      type: input.window,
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
