import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

/**
 * Admin global search (D057): one box finds a person by name, email or
 * phone, a booking or class by its code, and a bKash payment by TrxID or
 * sender number.
 */

export const ADMIN_SEARCH_MIN_LENGTH = 2;
export const ADMIN_SEARCH_MAX_LENGTH = 80;
const TAKE = 8;

export type AdminSearchQuery = {
  text: string;
  /** Upper-cased, for codes and TrxIDs. */
  code: string;
  /** Local phone digits ("01…"), when the query looks like a phone number. */
  phoneDigits: string | null;
};

/** Pure: clean what the admin typed. Null when it's too short to search. */
export function parseAdminSearchQuery(raw: string | null | undefined): AdminSearchQuery | null {
  const text = (raw ?? "").trim().slice(0, ADMIN_SEARCH_MAX_LENGTH);
  if (text.length < ADMIN_SEARCH_MIN_LENGTH) return null;

  let phoneDigits: string | null = null;
  if (/^[+\d\s()-]+$/.test(text)) {
    let digits = text.replace(/\D/g, "");
    if (digits.startsWith("880")) digits = digits.slice(2);
    if (digits.length >= 4) phoneDigits = digits;
  }

  return { text, code: text.toUpperCase().replace(/\s+/g, ""), phoneDigits };
}

export type AdminSearchResults = {
  users: Array<{
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: string;
    isBanned: boolean;
    suspendedUntil: Date | null;
    /** Banned, or suspended right now. */
    restricted: boolean;
    tutorProfile: { id: string; status: string } | null;
  }>;
  bookings: Array<{
    id: string;
    code: string;
    status: string;
    courseName: string;
    startAt: Date;
    studentName: string;
    tutorName: string;
    isGroup: boolean;
  }>;
  payments: Array<{
    id: string;
    status: string;
    trxId: string | null;
    senderPhone: string | null;
    amountDue: number;
    bookingCode: string;
    studentName: string;
  }>;
  cohorts: Array<{
    id: string;
    code: string;
    title: string;
    status: string;
    startAt: Date;
    tutorName: string;
  }>;
};

export async function adminSearch(
  query: AdminSearchQuery,
  client: PrismaClient = prisma,
  now: Date = new Date(),
): Promise<AdminSearchResults> {
  const { text, code, phoneDigits } = query;

  const [users, bookings, payments, cohorts] = await Promise.all([
    client.user.findMany({
      where: {
        OR: [
          { name: { contains: text, mode: "insensitive" } },
          { email: { contains: text, mode: "insensitive" } },
          ...(phoneDigits ? [{ phone: { contains: phoneDigits } }] : []),
        ],
      },
      orderBy: { createdAt: "desc" },
      take: TAKE,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isBanned: true,
        suspendedUntil: true,
        tutorProfile: { select: { id: true, status: true } },
      },
    }),
    client.booking.findMany({
      where: { OR: [{ code }, { id: text }] },
      take: TAKE,
      select: {
        id: true,
        code: true,
        status: true,
        courseName: true,
        startAt: true,
        cohortId: true,
        student: { select: { name: true } },
        tutor: { select: { user: { select: { name: true } } } },
      },
    }),
    client.payment.findMany({
      where: {
        OR: [
          { trxId: { equals: text, mode: "insensitive" } },
          ...(phoneDigits ? [{ senderPhone: { contains: phoneDigits } }] : []),
        ],
      },
      orderBy: { createdAt: "desc" },
      take: TAKE,
      select: {
        id: true,
        status: true,
        trxId: true,
        senderPhone: true,
        amountDue: true,
        booking: { select: { code: true, student: { select: { name: true } } } },
      },
    }),
    client.cohort.findMany({
      where: {
        OR: [{ code }, { title: { contains: text, mode: "insensitive" } }],
      },
      orderBy: { startAt: "desc" },
      take: TAKE,
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        startAt: true,
        tutor: { select: { user: { select: { name: true } } } },
      },
    }),
  ]);

  return {
    users: users.map((row) => ({
      ...row,
      restricted:
        row.isBanned ||
        (row.suspendedUntil !== null && row.suspendedUntil.getTime() > now.getTime()),
    })),
    bookings: bookings.map((row) => ({
      id: row.id,
      code: row.code,
      status: row.status,
      courseName: row.courseName,
      startAt: row.startAt,
      studentName: row.student.name,
      tutorName: row.tutor.user.name,
      isGroup: row.cohortId !== null,
    })),
    payments: payments.map((row) => ({
      id: row.id,
      status: row.status,
      trxId: row.trxId,
      senderPhone: row.senderPhone,
      amountDue: row.amountDue,
      bookingCode: row.booking.code,
      studentName: row.booking.student.name,
    })),
    cohorts: cohorts.map((row) => ({
      id: row.id,
      code: row.code,
      title: row.title,
      status: row.status,
      startAt: row.startAt,
      tutorName: row.tutor.user.name,
    })),
  };
}

export function adminSearchTotal(results: AdminSearchResults): number {
  return (
    results.users.length +
    results.bookings.length +
    results.payments.length +
    results.cohorts.length
  );
}
