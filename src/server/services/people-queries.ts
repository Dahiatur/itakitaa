import type { Prisma, PrismaClient } from "@prisma/client";
import { LOW_RATING_THRESHOLD } from "@/config/reviews";
import { prisma } from "@/lib/db";
import { repeatFlagWindowStart } from "@/lib/flags";
import {
  TUTOR_VIEWS,
  USER_LIST_PAGE_SIZE,
  buildUserTimeline,
  hasOpenSafetyWork,
  safetyCaseScore,
  safetyLowRatingSince,
  type SafetyCaseCounts,
  type TimelineEvent,
  type TutorView,
  type UserListFilters,
} from "@/lib/people";

/** Read side of admin panel step 4 (D065): accounts, tutors, safety inbox. */

export type DbClient = PrismaClient;

const DHAKA_OFFSET = "+06:00";

/* ------------------------------------------------------------------ */
/* Accounts list                                                       */
/* ------------------------------------------------------------------ */

const userRowSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  university: true,
  isBanned: true,
  suspendedUntil: true,
  phoneVerifiedAt: true,
  emailVerifiedAt: true,
  fraudWatchAt: true,
  createdAt: true,
  tutorProfile: { select: { id: true, status: true, ratingAvg: true, ratingCount: true } },
  _count: { select: { strikes: { where: { isActive: true } } } },
} satisfies Prisma.UserSelect;

export type AdminUserRow = Prisma.UserGetPayload<{ select: typeof userRowSelect }>;

export function userListWhere(f: UserListFilters, now: Date): Prisma.UserWhereInput {
  const and: Prisma.UserWhereInput[] = [];
  if (f.q) {
    and.push({
      OR: [
        { name: { contains: f.q, mode: "insensitive" } },
        { email: { contains: f.q, mode: "insensitive" } },
        { phone: { contains: f.q } },
      ],
    });
  }
  if (f.role) and.push({ role: f.role });
  if (f.university) and.push({ university: { contains: f.university, mode: "insensitive" } });
  if (f.phone === "verified") and.push({ phoneVerifiedAt: { not: null } });
  if (f.phone === "unverified") and.push({ phoneVerifiedAt: null });
  if (f.status === "banned") and.push({ isBanned: true });
  if (f.status === "suspended") and.push({ isBanned: false, suspendedUntil: { gt: now } });
  if (f.status === "active") {
    and.push({ isBanned: false, OR: [{ suspendedUntil: null }, { suspendedUntil: { lte: now } }] });
  }
  if (f.status === "fraud") and.push({ fraudWatchAt: { not: null } });
  if (f.from) and.push({ createdAt: { gte: new Date(`${f.from}T00:00:00${DHAKA_OFFSET}`) } });
  if (f.to) and.push({ createdAt: { lte: new Date(`${f.to}T23:59:59.999${DHAKA_OFFSET}`) } });
  return and.length > 0 ? { AND: and } : {};
}

export async function listUsersForAdmin(
  filters: UserListFilters,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ rows: AdminUserRow[]; total: number }> {
  const where = userListWhere(filters, options.now ?? new Date());
  const [rows, total] = await Promise.all([
    client.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (filters.page - 1) * USER_LIST_PAGE_SIZE,
      take: USER_LIST_PAGE_SIZE,
      select: userRowSelect,
    }),
    client.user.count({ where }),
  ]);
  return { rows, total };
}

/** Universities people signed up with, for the filter's suggestions. */
export async function listKnownUniversities(client: DbClient = prisma): Promise<string[]> {
  const rows = await client.user.findMany({
    where: { university: { not: null } },
    distinct: ["university"],
    select: { university: true },
    orderBy: { university: "asc" },
    take: 100,
  });
  return rows.map((r) => r.university).filter((u): u is string => Boolean(u));
}

/* ------------------------------------------------------------------ */
/* One account: notes and timeline                                     */
/* ------------------------------------------------------------------ */

export async function listAdminNotes(userId: string, client: DbClient = prisma) {
  return client.adminNote.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, body: true, createdAt: true, author: { select: { name: true } } },
  });
}

export type AdminNoteRow = Awaited<ReturnType<typeof listAdminNotes>>[number];

const timelineBookingSelect = {
  id: true,
  code: true,
  courseName: true,
  createdAt: true,
  payment: {
    select: { status: true, amountDue: true, submittedAt: true, confirmedAt: true },
  },
  refunds: { select: { amount: true, status: true, createdAt: true, processedAt: true } },
} satisfies Prisma.BookingSelect;

export async function getUserTimeline(
  userId: string,
  client: DbClient = prisma,
): Promise<TimelineEvent[]> {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: {
      createdAt: true,
      emailVerifiedAt: true,
      phoneVerifiedAt: true,
      tutorProfile: {
        select: {
          id: true,
          bookings: {
            orderBy: { createdAt: "desc" },
            take: 30,
            select: { ...timelineBookingSelect, student: { select: { name: true } } },
          },
        },
      },
      bookingsAsStudent: {
        orderBy: { createdAt: "desc" },
        take: 30,
        select: { ...timelineBookingSelect, tutor: { select: { user: { select: { name: true } } } } },
      },
      reportsMade: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, category: true, createdAt: true, bookingId: true, reportedUser: { select: { name: true } } },
      },
      reportsAgainst: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, category: true, createdAt: true, bookingId: true, reporter: { select: { name: true } } },
      },
      flags: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, type: true, createdAt: true, bookingId: true },
      },
      strikes: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, type: true, reason: true, createdAt: true },
      },
      reviewsGiven: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, rating: true, createdAt: true, tutor: { select: { user: { select: { name: true } } } } },
      },
    },
  });
  if (!user) return [];

  const tutorId = user.tutorProfile?.id;
  const [notes, audit] = await Promise.all([
    listAdminNotes(userId, client),
    client.auditLog.findMany({
      where: {
        OR: [
          { entityType: "User", entityId: userId },
          ...(tutorId ? [{ entityType: "TutorProfile", entityId: tutorId }] : []),
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: { id: true, action: true, createdAt: true, actor: { select: { name: true } } },
    }),
  ]);

  return buildUserTimeline({
    createdAt: user.createdAt,
    emailVerifiedAt: user.emailVerifiedAt,
    phoneVerifiedAt: user.phoneVerifiedAt,
    bookings: [
      ...user.bookingsAsStudent.map((b) => ({ ...b, withName: b.tutor.user.name, asTutor: false })),
      ...(user.tutorProfile?.bookings ?? []).map((b) => ({ ...b, withName: b.student.name, asTutor: true })),
    ],
    reportsMade: user.reportsMade.map((r) => ({ ...r, againstName: r.reportedUser.name })),
    reportsAgainst: user.reportsAgainst.map((r) => ({ ...r, byName: r.reporter.name })),
    flags: user.flags,
    strikes: user.strikes,
    reviews: user.reviewsGiven.map((r) => ({ ...r, aboutName: r.tutor.user.name })),
    notes: notes.map((n) => ({ ...n, authorName: n.author?.name ?? null })),
    audit: audit.map((a) => ({ ...a, actorName: a.actor?.name ?? null })),
  });
}

/* ------------------------------------------------------------------ */
/* Tutors                                                              */
/* ------------------------------------------------------------------ */

const tutorRowSelect = {
  id: true,
  status: true,
  hourlyRate: true,
  ratingAvg: true,
  ratingCount: true,
  sessionsCompleted: true,
  noShowCount: true,
  updatedAt: true,
  approvedAt: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      university: true,
      department: true,
      avatarKey: true,
      fraudWatchAt: true,
      _count: { select: { strikes: { where: { isActive: true } } } },
    },
  },
  _count: { select: { courses: true } },
  edits: { where: { status: "PENDING" }, select: { createdAt: true }, take: 1 },
  changeRequests: { where: { resolvedAt: null }, select: { createdAt: true }, take: 1 },
} satisfies Prisma.TutorProfileSelect;

export type AdminTutorRow = Prisma.TutorProfileGetPayload<{ select: typeof tutorRowSelect }>;

export async function listTutorsForAdmin(
  view: TutorView,
  q: string,
  client: DbClient = prisma,
): Promise<{ rows: AdminTutorRow[]; counts: Record<TutorView, number> }> {
  const search: Prisma.TutorProfileWhereInput = q
    ? {
        user: {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { university: { contains: q, mode: "insensitive" } },
          ],
        },
      }
    : {};
  const statuses = [...TUTOR_VIEWS[view].statuses];

  // A live tutor with a change waiting is also in the review queue (D084).
  const liveWithChange: Prisma.TutorProfileWhereInput = {
    status: "APPROVED",
    edits: { some: { status: "PENDING" } },
  };
  // A live tutor asked to change something, who hasn't sent it yet (D091).
  const liveAsked: Prisma.TutorProfileWhereInput = {
    status: "APPROVED",
    changeRequests: { some: { resolvedAt: null } },
    edits: { none: { status: "PENDING" } },
  };
  const extra = view === "waiting" ? liveWithChange : view === "changes" ? liveAsked : null;
  const inView: Prisma.TutorProfileWhereInput = extra
    ? { OR: [{ status: { in: statuses } }, extra] }
    : { status: { in: statuses } };

  const [rows, grouped, changeCount, askedCount] = await Promise.all([
    client.tutorProfile.findMany({
      where: { AND: [search, inView] },
      // The review queue is first come, first served; the rest newest first.
      orderBy: view === "waiting" ? [{ updatedAt: "asc" }] : [{ updatedAt: "desc" }],
      take: 100,
      select: tutorRowSelect,
    }),
    client.tutorProfile.groupBy({ by: ["status"], where: search, _count: { _all: true } }),
    client.tutorProfile.count({ where: { AND: [search, liveWithChange] } }),
    client.tutorProfile.count({ where: { AND: [search, liveAsked] } }),
  ]);

  const byStatus = new Map(grouped.map((g) => [g.status, g._count._all]));
  const counts = Object.fromEntries(
    (Object.keys(TUTOR_VIEWS) as TutorView[]).map((key) => [
      key,
      TUTOR_VIEWS[key].statuses.reduce((sum, s) => sum + (byStatus.get(s) ?? 0), 0),
    ]),
  ) as Record<TutorView, number>;
  counts.waiting += changeCount;
  counts.changes += askedCount;

  if (view === "waiting") {
    const since = (row: AdminTutorRow) => (row.edits[0]?.createdAt ?? row.updatedAt).getTime();
    rows.sort((a, b) => since(a) - since(b));
  }

  return { rows, counts };
}

/** What the admin tutor page shows beyond the profile itself. */
export async function getTutorRecord(tutorId: string, client: DbClient = prisma) {
  const tutor = await client.tutorProfile.findUnique({
    where: { id: tutorId },
    select: {
      id: true,
      userId: true,
      sessionsCompleted: true,
      sessionsCancelled: true,
      noShowCount: true,
      ratingAvg: true,
      ratingCount: true,
      availability: {
        orderBy: [{ dayOfWeek: "asc" }, { startMinute: "asc" }],
        select: { dayOfWeek: true, startMinute: true, endMinute: true },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, rating: true, comment: true, isHidden: true, createdAt: true, student: { select: { name: true } } },
      },
      user: {
        select: {
          fraudWatchAt: true,
          fraudWatchReason: true,
          strikes: {
            where: { isActive: true },
            orderBy: { createdAt: "desc" },
            take: 10,
            select: { id: true, type: true, reason: true, createdAt: true },
          },
          flags: {
            orderBy: { createdAt: "desc" },
            take: 10,
            select: { id: true, type: true, status: true, matchedText: true, createdAt: true, bookingId: true },
          },
        },
      },
    },
  });
  if (!tutor) return null;

  const [payouts, upcoming] = await Promise.all([
    client.payout.groupBy({
      by: ["status"],
      where: { tutorId },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    client.booking.count({
      where: { tutorId, status: { in: ["PENDING_PAYMENT", "PAYMENT_SUBMITTED", "CONFIRMED"] } },
    }),
  ]);

  const sum = (statuses: string[]) =>
    payouts.filter((p) => statuses.includes(p.status)).reduce((t, p) => t + (p._sum.amount ?? 0), 0);

  return {
    ...tutor,
    upcomingSessions: upcoming,
    earnings: {
      paid: sum(["PAID"]),
      waiting: sum(["PENDING"]),
      onHold: sum(["ON_HOLD"]),
    },
  };
}

export type TutorRecord = NonNullable<Awaited<ReturnType<typeof getTutorRecord>>>;

/* ------------------------------------------------------------------ */
/* Safety inbox                                                        */
/* ------------------------------------------------------------------ */

export type SafetyCaseRow = {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    isBanned: boolean;
    suspendedUntil: Date | null;
    fraudWatchAt: Date | null;
    fraudWatchReason: string | null;
  };
  counts: SafetyCaseCounts;
  score: number;
  lastActivityAt: Date;
};

/**
 * Everyone with something open: flagged messages they sent, reports against
 * them, recent low ratings on their tutoring, plus anyone on fraud watch.
 * One row per person, most urgent first.
 */
export async function listSafetyCases(
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<SafetyCaseRow[]> {
  const now = options.now ?? new Date();

  const [openFlags, openReports, lowRatings, watched] = await Promise.all([
    client.fraudFlag.groupBy({
      by: ["senderId"],
      where: { status: "OPEN" },
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    client.chatReport.groupBy({
      by: ["reportedUserId"],
      where: { status: { in: ["OPEN", "REVIEWING"] } },
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    client.review.findMany({
      where: {
        isHidden: false,
        rating: { lte: LOW_RATING_THRESHOLD },
        createdAt: { gte: safetyLowRatingSince(now) },
      },
      select: { createdAt: true, tutor: { select: { userId: true } } },
    }),
    client.user.findMany({ where: { fraudWatchAt: { not: null } }, select: { id: true, fraudWatchAt: true } }),
  ]);

  const latest = new Map<string, Date>();
  const bump = (id: string, at: Date | null | undefined) => {
    if (!at) return;
    const prev = latest.get(id);
    if (!prev || prev < at) latest.set(id, at);
  };
  const flagCount = new Map<string, number>();
  for (const f of openFlags) {
    flagCount.set(f.senderId, f._count._all);
    bump(f.senderId, f._max.createdAt);
  }
  const reportCount = new Map<string, number>();
  for (const r of openReports) {
    reportCount.set(r.reportedUserId, r._count._all);
    bump(r.reportedUserId, r._max.createdAt);
  }
  const ratingCount = new Map<string, number>();
  for (const r of lowRatings) {
    const id = r.tutor.userId;
    ratingCount.set(id, (ratingCount.get(id) ?? 0) + 1);
    bump(id, r.createdAt);
  }
  for (const w of watched) bump(w.id, w.fraudWatchAt);

  const ids = [...latest.keys()];
  if (ids.length === 0) return [];

  const [users, recentFlags, strikes] = await Promise.all([
    client.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isBanned: true,
        suspendedUntil: true,
        fraudWatchAt: true,
        fraudWatchReason: true,
      },
    }),
    client.fraudFlag.groupBy({
      by: ["senderId", "messageId"],
      where: { senderId: { in: ids }, createdAt: { gte: repeatFlagWindowStart(now) } },
    }),
    client.strike.groupBy({
      by: ["userId"],
      where: { userId: { in: ids }, isActive: true },
      _count: { _all: true },
    }),
  ]);

  const recent = new Map<string, number>();
  for (const r of recentFlags) recent.set(r.senderId, (recent.get(r.senderId) ?? 0) + 1);
  const strikeCount = new Map(strikes.map((s) => [s.userId, s._count._all]));

  return users
    .map((user) => {
      const counts: SafetyCaseCounts = {
        openFlags: flagCount.get(user.id) ?? 0,
        recentFlags: recent.get(user.id) ?? 0,
        openReports: reportCount.get(user.id) ?? 0,
        lowRatings: ratingCount.get(user.id) ?? 0,
        activeStrikes: strikeCount.get(user.id) ?? 0,
        fraudWatch: Boolean(user.fraudWatchAt),
      };
      return {
        user,
        counts,
        score: safetyCaseScore(counts),
        lastActivityAt: latest.get(user.id) ?? now,
      };
    })
    .filter((row) => row.counts.fraudWatch || hasOpenSafetyWork(row.counts))
    .sort((a, b) => b.score - a.score || b.lastActivityAt.getTime() - a.lastActivityAt.getTime());
}

/** One person's open safety items, with what each action needs. */
export async function getSafetyCase(
  userId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
) {
  const now = options.now ?? new Date();
  const user = await client.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isBanned: true,
      suspendedUntil: true,
      fraudWatchAt: true,
      fraudWatchReason: true,
      createdAt: true,
      tutorProfile: { select: { id: true, status: true } },
      flags: {
        where: { status: "OPEN" },
        orderBy: { createdAt: "asc" },
        take: 30,
        select: {
          id: true,
          type: true,
          matchedText: true,
          createdAt: true,
          booking: { select: { id: true, code: true } },
          message: { select: { content: true, createdAt: true } },
        },
      },
      reportsAgainst: {
        where: { status: { in: ["OPEN", "REVIEWING"] } },
        orderBy: { createdAt: "asc" },
        take: 30,
        select: {
          id: true,
          category: true,
          details: true,
          createdAt: true,
          booking: { select: { id: true, code: true } },
          reporter: { select: { id: true, name: true } },
        },
      },
      strikes: {
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, type: true, reason: true, createdAt: true },
      },
    },
  });
  if (!user) return null;

  const [lowRatings, recentFlagRows] = await Promise.all([
    user.tutorProfile
      ? client.review.findMany({
          where: {
            tutorId: user.tutorProfile.id,
            isHidden: false,
            rating: { lte: LOW_RATING_THRESHOLD },
            createdAt: { gte: safetyLowRatingSince(now) },
          },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            rating: true,
            comment: true,
            createdAt: true,
            booking: { select: { id: true, code: true } },
            student: { select: { name: true } },
          },
        })
      : Promise.resolve([]),
    client.fraudFlag.groupBy({
      by: ["messageId"],
      where: { senderId: userId, createdAt: { gte: repeatFlagWindowStart(now) } },
    }),
  ]);

  // The booking whose chat to show beside the items: the one with the most open items.
  const weight = new Map<string, number>();
  for (const f of user.flags) if (f.booking) weight.set(f.booking.id, (weight.get(f.booking.id) ?? 0) + 1);
  for (const r of user.reportsAgainst) weight.set(r.booking.id, (weight.get(r.booking.id) ?? 0) + 2);
  const bookingIds = [...weight.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

  return { user, lowRatings, recentFlags: recentFlagRows.length, bookingIds };
}

export type SafetyCase = NonNullable<Awaited<ReturnType<typeof getSafetyCase>>>;
