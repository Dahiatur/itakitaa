import type { Prisma, PrismaClient } from "@prisma/client";
import {
  NOTE_EDIT_DAYS,
  PARENT_CONFIRM_DAYS,
  PARENT_INVITES_PER_DAY,
} from "@/config/notes";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { sendTrackedEmail } from "@/lib/email/tracked";
import {
  parentConfirmEmail,
  sessionNotesEmail,
} from "@/lib/email/notes-referral-templates";
import { isSeatForClassNote, noteWindow } from "@/lib/session-notes";
import { createParentLinkToken, readParentLinkToken } from "@/lib/signed-link";
import type {
  ParentContactInput,
  SessionNoteInput,
} from "@/lib/validation/notes";
import { assertAccountActive } from "@/server/services/account-service";

/**
 * Session notes and parent updates (D069). The tutor writes a short note after
 * each session; the student sees it on the booking and gets it by email, and a
 * parent the student added gets it too once they have confirmed from their
 * own inbox (double opt-in, like any mailing list).
 */

export type DbClient = PrismaClient;

const sessionDate = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

const noteBookingSelect = {
  id: true,
  status: true,
  startAt: true,
  endAt: true,
  cohortId: true,
  courseName: true,
  tutorId: true,
  studentId: true,
  tutor: { select: { user: { select: { name: true } } } },
} satisfies Prisma.BookingSelect;

export type SessionNoteView = {
  id: string;
  topics: string;
  progress: string | null;
  homework: string | null;
  nextSteps: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const noteSelect = {
  id: true,
  topics: true,
  progress: true,
  homework: true,
  nextSteps: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SessionNoteSelect;

export async function getSessionNote(
  bookingId: string,
  client: DbClient = prisma,
): Promise<SessionNoteView | null> {
  return client.sessionNote.findUnique({ where: { bookingId }, select: noteSelect });
}

/** Notes on a student's sessions, newest first, for the dashboard. */
export async function listRecentNotesForStudent(
  studentId: string,
  limit = 3,
  client: DbClient = prisma,
) {
  return client.sessionNote.findMany({
    where: { studentId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      ...noteSelect,
      booking: {
        select: {
          id: true,
          courseName: true,
          startAt: true,
          tutor: { select: { user: { select: { name: true } } } },
        },
      },
    },
  });
}

export type SaveNoteResult = {
  bookingId: string;
  savedFor: number;
  created: boolean;
};

/**
 * Write or update the note. The booking must belong to this tutor, the
 * session must have ended, and the edit window must still be open. A group
 * class note can be copied to every seat in one go. Emails go out only the
 * first time a seat gets a note, so fixing a typo never sends a second email.
 */
export async function saveSessionNote(
  tutorUserId: string,
  bookingId: string,
  input: SessionNoteInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<SaveNoteResult> {
  const now = options.now ?? new Date();
  await assertAccountActive(tutorUserId, { now }, client);

  const booking = await client.booking.findFirst({
    where: { id: bookingId, tutor: { userId: tutorUserId } },
    select: noteBookingSelect,
  });
  if (!booking) {
    throw new ApiError("BOOKING_NOT_FOUND", "We couldn't find that session on your account.", 404);
  }

  const window = noteWindow({ status: booking.status, endAt: booking.endAt, now });
  if (!window.open) throw new ApiError("NOTE_WINDOW", window.message, 422);

  const targets =
    input.wholeClass && booking.cohortId
      ? (
          await client.booking.findMany({
            where: { cohortId: booking.cohortId, tutorId: booking.tutorId },
            select: { id: true, status: true, studentId: true },
          })
        ).filter((seat) => isSeatForClassNote(seat.status))
      : [{ id: booking.id, status: booking.status, studentId: booking.studentId }];

  const data = {
    topics: input.topics,
    progress: input.progress,
    homework: input.homework,
    nextSteps: input.nextSteps,
  };

  const createdIds = await client.$transaction(async (tx) => {
    const existing = await tx.sessionNote.findMany({
      where: { bookingId: { in: targets.map((t) => t.id) } },
      select: { bookingId: true },
    });
    const had = new Set(existing.map((row) => row.bookingId));
    for (const target of targets) {
      await tx.sessionNote.upsert({
        where: { bookingId: target.id },
        update: data,
        create: {
          ...data,
          bookingId: target.id,
          tutorId: booking.tutorId,
          studentId: target.studentId,
        },
      });
    }
    return targets.filter((t) => !had.has(t.id)).map((t) => t.id);
  });

  for (const id of createdIds) {
    await sendSessionNoteEmails(id, client);
  }

  return {
    bookingId: booking.id,
    savedFor: targets.length,
    created: createdIds.includes(booking.id),
  };
}

/** Email a new note to the student and, if confirmed, their parent. */
export async function sendSessionNoteEmails(
  bookingId: string,
  client: DbClient = prisma,
): Promise<void> {
  const row = await client.sessionNote.findUnique({
    where: { bookingId },
    select: {
      ...noteSelect,
      booking: {
        select: {
          id: true,
          courseName: true,
          startAt: true,
          tutor: { select: { user: { select: { name: true } } } },
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              parentName: true,
              parentEmail: true,
              parentConfirmedAt: true,
            },
          },
        },
      },
    },
  });
  if (!row) return;

  const { booking } = row;
  const student = booking.student;
  const firstName = student.name.split(/\s+/)[0] || student.name;
  const common = {
    studentFirstName: firstName,
    tutorName: booking.tutor.user.name,
    courseName: booking.courseName,
    sessionDate: sessionDate.format(booking.startAt),
    note: row,
    url: `${getAppUrl()}/bookings/${booking.id}#notes`,
  };

  const forStudent = sessionNotesEmail({ ...common, to: "student", greetingName: student.name });
  await sendTrackedEmail({
    dedupeKey: `booking:${booking.id}:session_notes_student`,
    type: "SESSION_NOTES",
    to: student.email,
    userId: student.id,
    bookingId: booking.id,
    ...forStudent,
    client,
  });

  if (student.parentEmail && student.parentConfirmedAt) {
    const stopUrl = `${getAppUrl()}/parent-updates?token=${encodeURIComponent(
      createParentLinkToken({
        action: "stop",
        userId: student.id,
        email: student.parentEmail,
        expiresAt: null,
      }),
    )}`;
    const forParent = sessionNotesEmail({
      ...common,
      to: "parent",
      greetingName: student.parentName ?? "there",
      stopUrl,
    });
    await sendTrackedEmail({
      dedupeKey: `booking:${booking.id}:session_notes_parent`,
      type: "SESSION_NOTES",
      to: student.parentEmail,
      userId: student.id,
      bookingId: booking.id,
      ...forParent,
      client,
    });
  }
}

// ---------------------------------------------------------------------------
// Parent contact
// ---------------------------------------------------------------------------

export type ParentContact = {
  name: string | null;
  email: string | null;
  invitedAt: Date | null;
  confirmedAt: Date | null;
};

export async function getParentContact(
  userId: string,
  client: DbClient = prisma,
): Promise<ParentContact> {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { parentName: true, parentEmail: true, parentInvitedAt: true, parentConfirmedAt: true },
  });
  return {
    name: user?.parentName ?? null,
    email: user?.parentEmail ?? null,
    invitedAt: user?.parentInvitedAt ?? null,
    confirmedAt: user?.parentConfirmedAt ?? null,
  };
}

/**
 * Add or change the parent. They get a confirmation email; nothing else is
 * sent until they click it. Re-sending is limited per day.
 */
export async function setParentContact(
  userId: string,
  input: ParentContactInput,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ status: "invited" | "already_confirmed" }> {
  const now = options.now ?? new Date();
  await assertAccountActive(userId, { now }, client);

  const user = await client.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      name: true,
      email: true,
      parentEmail: true,
      parentConfirmedAt: true,
    },
  });
  if (!user || user.role !== "STUDENT") {
    throw new ApiError("STUDENTS_ONLY", "Parent updates are for student accounts.", 403);
  }
  if (input.email === user.email.toLowerCase()) {
    throw new ApiError("PARENT_IS_SELF", "That's your own email. Add your parent's or guardian's instead.", 422, {
      email: "Use your parent's or guardian's email.",
    });
  }

  if (user.parentEmail === input.email && user.parentConfirmedAt) {
    await client.user.update({ where: { id: userId }, data: { parentName: input.name } });
    return { status: "already_confirmed" };
  }

  const since = new Date(now.getTime() - 86_400_000);
  const sentToday = await client.emailLog.count({
    where: { userId, type: "PARENT_CONFIRM", createdAt: { gte: since } },
  });
  if (sentToday >= PARENT_INVITES_PER_DAY) {
    throw new ApiError(
      "RATE_LIMITED",
      "We've sent a few invitations today already. Please try again tomorrow.",
      429,
    );
  }

  await client.user.update({
    where: { id: userId },
    data: {
      parentName: input.name,
      parentEmail: input.email,
      parentInvitedAt: now,
      parentConfirmedAt: null,
    },
  });

  const token = createParentLinkToken({
    action: "confirm",
    userId,
    email: input.email,
    expiresAt: new Date(now.getTime() + PARENT_CONFIRM_DAYS * 86_400_000),
  });
  const template = parentConfirmEmail({
    parentName: input.name,
    studentName: user.name,
    confirmUrl: `${getAppUrl()}/parent-updates?token=${encodeURIComponent(token)}`,
    days: PARENT_CONFIRM_DAYS,
  });
  await sendTrackedEmail({
    dedupeKey: `user:${userId}:parent_confirm:${now.getTime()}`,
    type: "PARENT_CONFIRM",
    to: input.email,
    userId,
    ...template,
    client,
  });

  return { status: "invited" };
}

export async function removeParentContact(
  userId: string,
  client: DbClient = prisma,
): Promise<void> {
  await client.user.update({
    where: { id: userId },
    data: { parentName: null, parentEmail: null, parentInvitedAt: null, parentConfirmedAt: null },
  });
}

export type ParentLinkPreview =
  | { valid: false }
  | {
      valid: true;
      action: "confirm" | "stop";
      studentFirstName: string;
      alreadyDone: boolean;
    };

/** What a parent link will do, for the page that asks them to press the button. */
export async function previewParentLink(
  token: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<ParentLinkPreview> {
  const parsed = readParentLinkToken(token, options.now);
  if (!parsed) return { valid: false };
  const user = await client.user.findUnique({
    where: { id: parsed.userId },
    select: { name: true, parentEmail: true, parentConfirmedAt: true },
  });
  if (!user || user.parentEmail?.toLowerCase() !== parsed.email) return { valid: false };
  return {
    valid: true,
    action: parsed.action,
    studentFirstName: user.name.split(/\s+/)[0] || user.name,
    alreadyDone:
      parsed.action === "confirm" ? Boolean(user.parentConfirmedAt) : !user.parentConfirmedAt,
  };
}

/** Confirm or stop parent emails. Safe to press twice. */
export async function applyParentLink(
  token: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<"confirmed" | "stopped"> {
  const now = options.now ?? new Date();
  const parsed = readParentLinkToken(token, now);
  if (!parsed) {
    throw new ApiError("LINK_INVALID", "This link has expired or isn't valid any more.", 400);
  }
  const result = await client.user.updateMany({
    where: { id: parsed.userId, parentEmail: { equals: parsed.email, mode: "insensitive" } },
    data: { parentConfirmedAt: parsed.action === "confirm" ? now : null },
  });
  if (result.count === 0) {
    throw new ApiError("LINK_INVALID", "This link has expired or isn't valid any more.", 400);
  }
  return parsed.action === "confirm" ? "confirmed" : "stopped";
}

/** Sessions this tutor can still write notes for, oldest deadline first. */
export async function listNotesDueForTutor(
  tutorUserId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
) {
  const now = options.now ?? new Date();
  const earliest = new Date(now.getTime() - NOTE_EDIT_DAYS * 86_400_000);
  return client.booking.findMany({
    where: {
      tutor: { userId: tutorUserId },
      status: { in: ["CONFIRMED", "COMPLETION_PENDING", "COMPLETED", "DISPUTED"] },
      endAt: { lte: now, gte: earliest },
      note: null,
    },
    orderBy: { endAt: "asc" },
    take: 50,
    select: {
      id: true,
      cohortId: true,
      courseName: true,
      endAt: true,
      cohort: { select: { title: true } },
      student: { select: { name: true } },
    },
  });
}
