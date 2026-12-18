import type { BookingStatus, Prisma, PrismaClient } from "@prisma/client";
import { DateTime } from "luxon";
import { TIMEZONE } from "@/config/booking";
import { AUTO_RELEASE_HOURS } from "@/config/completion";
import { prisma } from "@/lib/db";

/**
 * The admin bookings list (D061): every session, 1-on-1 and group seats, with
 * filters. Reads only; actions stay on the booking page.
 */

export const BOOKING_VIEWS = ["action", "upcoming", "past", "all"] as const;
export type BookingView = (typeof BOOKING_VIEWS)[number];

export const BOOKING_KINDS = ["all", "one", "group"] as const;
export type BookingKind = (typeof BOOKING_KINDS)[number];

export const ADMIN_BOOKINGS_PAGE_SIZE = 30;

/** Statuses where an admin has something to decide now. */
export const NEEDS_ACTION_STATUSES: BookingStatus[] = ["PAYMENT_SUBMITTED", "DISPUTED"];

/**
 * Needs a decision now: payments to check, disputes, and classes held by the
 * class check (D074): still waiting 12 hours after the end, which only
 * happens when the tutor never clicked Join and the student stayed silent.
 */
export function needsActionWhere(now: Date): Prisma.BookingWhereInput {
  return {
    OR: [
      { status: { in: NEEDS_ACTION_STATUSES } },
      {
        status: "COMPLETION_PENDING",
        disputedAt: null,
        endAt: { lte: new Date(now.getTime() - AUTO_RELEASE_HOURS * 3_600_000) },
      },
    ],
  };
}

const LIVE_STATUSES: BookingStatus[] = [
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "COMPLETION_PENDING",
  "DISPUTED",
];

export type AdminBookingFilters = {
  view: BookingView;
  kind: BookingKind;
  status: BookingStatus | null;
  q: string;
  /** Dhaka calendar dates, yyyy-mm-dd, on the session start. */
  from: string | null;
  to: string | null;
  page: number;
};

const BOOKING_STATUSES: BookingStatus[] = [
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "COMPLETION_PENDING",
  "COMPLETED",
  "DISPUTED",
  "CANCELLED",
  "EXPIRED",
];

function pick<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function isoDate(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return DateTime.fromISO(value, { zone: TIMEZONE }).isValid ? value : null;
}

/** Turns raw search params into safe filters; unknown values fall back. */
export function parseBookingFilters(params: Record<string, string | undefined>): AdminBookingFilters {
  const page = Number.parseInt(params.page ?? "1", 10);
  return {
    view: pick(params.view, BOOKING_VIEWS, "upcoming"),
    kind: pick(params.kind, BOOKING_KINDS, "all"),
    status: BOOKING_STATUSES.includes(params.status as BookingStatus)
      ? (params.status as BookingStatus)
      : null,
    q: (params.q ?? "").trim().slice(0, 100),
    from: isoDate(params.from),
    to: isoDate(params.to),
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
  };
}

export function bookingWhere(
  filters: AdminBookingFilters,
  now: Date = new Date(),
): Prisma.BookingWhereInput {
  const and: Prisma.BookingWhereInput[] = [];

  if (filters.view === "action") and.push(needsActionWhere(now));
  if (filters.view === "upcoming") {
    and.push({ startAt: { gte: now }, status: { in: LIVE_STATUSES } });
  }
  if (filters.view === "past") and.push({ startAt: { lt: now } });

  if (filters.kind === "one") and.push({ cohortId: null });
  if (filters.kind === "group") and.push({ cohortId: { not: null } });
  if (filters.status) and.push({ status: filters.status });

  if (filters.from) {
    and.push({ startAt: { gte: DateTime.fromISO(filters.from, { zone: TIMEZONE }).startOf("day").toJSDate() } });
  }
  if (filters.to) {
    and.push({ startAt: { lt: DateTime.fromISO(filters.to, { zone: TIMEZONE }).plus({ days: 1 }).startOf("day").toJSDate() } });
  }

  const q = filters.q;
  if (q) {
    const has = { contains: q, mode: "insensitive" as const };
    and.push({
      OR: [
        { code: has },
        { courseName: has },
        { student: { name: has } },
        { student: { email: has } },
        { student: { phone: has } },
        { tutor: { user: { name: has } } },
        { tutor: { user: { email: has } } },
        { cohort: { title: has } },
        { cohort: { code: has } },
        { payment: { trxId: has } },
      ],
    });
  }

  return and.length > 0 ? { AND: and } : {};
}

const adminBookingRowSelect = {
  id: true,
  code: true,
  status: true,
  courseName: true,
  startAt: true,
  durationMinutes: true,
  sessionFee: true,
  paymentReviewExpiresAt: true,
  student: { select: { name: true } },
  tutor: { select: { user: { select: { name: true } } } },
  cohort: { select: { id: true, code: true, title: true } },
  payment: { select: { id: true, status: true, amountDue: true, submittedAt: true } },
  dispute: { select: { id: true } },
} satisfies Prisma.BookingSelect;

export type AdminBookingRow = Prisma.BookingGetPayload<{ select: typeof adminBookingRowSelect }>;

export async function listBookingsForAdmin(
  filters: AdminBookingFilters,
  options: { now?: Date } = {},
  client: PrismaClient = prisma,
): Promise<{ rows: AdminBookingRow[]; total: number }> {
  const where = bookingWhere(filters, options.now);
  const orderBy: Prisma.BookingOrderByWithRelationInput[] =
    filters.view === "upcoming" || filters.view === "action"
      ? [{ startAt: "asc" }]
      : [{ startAt: "desc" }];

  const [rows, total] = await Promise.all([
    client.booking.findMany({
      where,
      orderBy,
      skip: (filters.page - 1) * ADMIN_BOOKINGS_PAGE_SIZE,
      take: ADMIN_BOOKINGS_PAGE_SIZE,
      select: adminBookingRowSelect,
    }),
    client.booking.count({ where }),
  ]);
  return { rows, total };
}
