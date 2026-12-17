import type { Prisma, PrismaClient } from "@prisma/client";
import { reminderWindow } from "@/lib/completion";
import { getAppUrl } from "@/lib/env";
import {
  reminderKeyPart,
  sendReminderEmail,
  type ReminderWindowType,
} from "@/lib/email/completion-emails";
import { prisma } from "@/lib/db";
import { dhakaTimeLabel } from "@/lib/slots";
import { sendTrackedSms } from "@/lib/sms/tracked";
import { readPlatformSettings } from "@/server/services/settings-service";

type DbClient = PrismaClient;

const reminderBookingSelect = {
  id: true,
  courseName: true,
  startAt: true,
  meetLink: true,
  student: { select: { id: true, name: true, email: true, phone: true } },
  tutor: {
    select: { user: { select: { id: true, name: true, email: true, phone: true } } },
  },
  cohort: { select: { id: true, title: true } },
} satisfies Prisma.BookingSelect;

type ReminderBooking = Prisma.BookingGetPayload<{ select: typeof reminderBookingSelect }>;

export type ReminderResult = {
  /** Emails sent this run. */
  reminders: number;
  sent24h: number;
  sent2h: number;
  /** Texts sent this run (only with SMS reminders on). */
  sms: number;
};

/**
 * Short enough for one SMS segment in most cases. Plain ASCII so it isn't
 * billed as Unicode. Links to the booking page, never to a meeting room, so
 * it works whatever the class runs on.
 */
export function reminderSmsText(input: {
  courseName: string;
  otherName: string;
  startAt: Date;
  url: string;
}): string {
  const ascii = (value: string) =>
    value
      .normalize("NFKD")
      .replace(/[^\x20-\x7e]/g, " ")
      .replace(/ {2,}/g, " ")
      .trim();
  const time = dhakaTimeLabel(input.startAt);
  const fullCourse = ascii(input.courseName) || "Your class";
  const course = fullCourse.length > 40 ? `${fullCourse.slice(0, 38)}..` : fullCourse;
  const withWhom = ascii(input.otherName);
  return `itakitaa: ${course}${withWhom ? ` with ${withWhom}` : ""} starts at ${ascii(time)} today. Details: ${input.url}`;
}

function firstName(name: string): string {
  return name.split(" ")[0] || name;
}

/**
 * Cron task (D071): reminders about 24 hours and 2 hours before every
 * confirmed 1-on-1 session and group-class seat.
 *
 * - Students get one email per booking.
 * - A 1-on-1 tutor gets one email per booking; a group-class tutor gets one
 *   per class, not one per seat.
 * - With the "SMS class reminders" setting on, the same people also get one
 *   text at the 2-hour reminder.
 *
 * Idempotency lives in `EmailLog.dedupeKey` and `SmsLog.dedupeKey`, so the
 * task is safe to run as often as the scheduler likes.
 */
export async function sendDueReminders(
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<ReminderResult> {
  const now = options.now ?? new Date();
  const windowEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const due = await client.booking.findMany({
    where: {
      status: "CONFIRMED",
      startAt: { gt: now, lte: windowEnd },
      disputedAt: null,
    },
    select: reminderBookingSelect,
    orderBy: { startAt: "asc" },
    take: 300,
  });

  const settings = due.length > 0 ? await readPlatformSettings(client) : null;
  const smsOn = settings?.smsReminders ?? false;
  const appUrl = getAppUrl();

  const result: ReminderResult = { reminders: 0, sent24h: 0, sent2h: 0, sms: 0 };
  const countEmail = (window: ReminderWindowType, outcome: string) => {
    if (outcome !== "sent") return;
    result.reminders += 1;
    if (window === "REMINDER_24H") result.sent24h += 1;
    else result.sent2h += 1;
  };

  for (const booking of due) {
    const window = reminderWindow(booking.startAt, now);
    if (!window) continue;
    const keyPart = reminderKeyPart(window, booking.startAt);
    const courseName = booking.cohort?.title ?? booking.courseName;
    const tutor = booking.tutor.user;
    const bookingUrl = `${appUrl}/bookings/${booking.id}`;

    countEmail(
      window,
      await sendReminderEmail({
        window,
        dedupeKey: `booking:${booking.id}:${keyPart}_student`,
        recipient: booking.student,
        otherName: tutor.name,
        courseName,
        startAt: booking.startAt,
        meetLink: booking.meetLink,
        bookingId: booking.id,
        client,
      }),
    );

    // Group class: one tutor reminder per class. The first seat found sends
    // it; the dedupe key stops every other seat from sending it again.
    const tutorKey = booking.cohort
      ? `cohort:${booking.cohort.id}:${keyPart}_tutor`
      : `booking:${booking.id}:${keyPart}_tutor`;
    const tutorUrl = booking.cohort ? `${appUrl}/tutor/classes` : bookingUrl;
    const tutorOtherName = booking.cohort
      ? await groupLabel(booking, client)
      : booking.student.name;

    countEmail(
      window,
      await sendReminderEmail({
        window,
        dedupeKey: tutorKey,
        recipient: tutor,
        otherName: tutorOtherName,
        courseName,
        startAt: booking.startAt,
        meetLink: booking.meetLink,
        bookingId: booking.id,
        url: tutorUrl,
        groupTutor: Boolean(booking.cohort),
        client,
      }),
    );

    if (smsOn && window === "REMINDER_2H") {
      const studentSms = await sendTrackedSms({
        dedupeKey: `booking:${booking.id}:${keyPart}_student`,
        kind: window,
        phone: booking.student.phone,
        userId: booking.student.id,
        bookingId: booking.id,
        text: reminderSmsText({
          courseName,
          otherName: firstName(tutor.name),
          startAt: booking.startAt,
          url: bookingUrl,
        }),
        client,
      });
      if (studentSms === "sent") result.sms += 1;

      const tutorSms = await sendTrackedSms({
        dedupeKey: tutorKey,
        kind: window,
        phone: tutor.phone,
        userId: tutor.id,
        bookingId: booking.id,
        text: reminderSmsText({
          courseName,
          otherName: booking.cohort ? "your group" : firstName(booking.student.name),
          startAt: booking.startAt,
          url: tutorUrl,
        }),
        client,
      });
      if (tutorSms === "sent") result.sms += 1;
    }
  }

  return result;
}

async function groupLabel(booking: ReminderBooking, client: DbClient): Promise<string> {
  if (!booking.cohort) return booking.student.name;
  const seats = await client.booking.count({
    where: { cohortId: booking.cohort.id, status: "CONFIRMED" },
  });
  return seats === 1 ? "your group (1 student)" : `your group (${seats} students)`;
}
