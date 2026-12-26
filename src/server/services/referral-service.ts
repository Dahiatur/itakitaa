import type {
  DiscountSource,
  Prisma,
  PrismaClient,
  ReferralStatus,
} from "@prisma/client";
import {
  LATE_CODE_DAYS,
  MAX_REWARDS_PER_PERSON,
  REWARD_VALID_DAYS,
  WELCOME_VALID_DAYS,
} from "@/config/referrals";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { sendTrackedEmail } from "@/lib/email/tracked";
import { referralRewardEmail } from "@/lib/email/notes-referral-templates";
import {
  checkReferralAttach,
  discountForFee,
  discountReleased,
  makeReferralCode,
  normalizeReferralCode,
  referralHoldReasons,
} from "@/lib/referrals";
import { readPlatformSettings } from "@/server/services/settings-service";

/**
 * Referral codes (D070). A student shares a code; a new friend who signs up
 * with it gets a discount on their first session; once that friend has paid
 * for and finished a session, the inviter gets a discount on their next one.
 * Discounts are paid by itakitaa: the tutor is still paid on the full price.
 */

export type DbClient = PrismaClient;
type Tx = Prisma.TransactionClient;

const DAY = 86_400_000;

const dateOnly = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

/** Payment states that mean money really arrived and was accepted. */
const PAID_STATUSES = ["HELD", "RELEASED", "PARTIALLY_REFUNDED"] as const;

/** A session refund that is owed or sent; `refundedAmount` only counts sent ones. */
const NO_SESSION_REFUND = {
  none: { kind: "SESSION", status: { not: "FAILED" } },
} satisfies Prisma.RefundListRelationFilter;

function isBlocked(user: { isBanned: boolean; suspendedUntil: Date | null }, now: Date): boolean {
  return user.isBanned || Boolean(user.suspendedUntil && user.suspendedUntil > now);
}

// ---------------------------------------------------------------------------
// Codes
// ---------------------------------------------------------------------------

/** The student's personal code, created the first time it's needed. */
export async function ensureReferralCode(
  userId: string,
  client: DbClient = prisma,
): Promise<string> {
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { referralCode: true, name: true },
  });
  if (!user) throw new ApiError("NOT_FOUND", "We couldn't find your account.", 404);
  if (user.referralCode) return user.referralCode;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeReferralCode(user.name);
    try {
      const updated = await client.user.updateMany({
        where: { id: userId, referralCode: null },
        data: { referralCode: code },
      });
      if (updated.count === 1) return code;
      const again = await client.user.findUnique({
        where: { id: userId },
        select: { referralCode: true },
      });
      if (again?.referralCode) return again.referralCode;
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
    }
  }
  throw new ApiError("CODE_FAILED", "We couldn't make your invite code. Please refresh and try again.", 500);
}

async function findReferrer(code: string, client: DbClient | Tx) {
  const normalized = normalizeReferralCode(code);
  if (!normalized) return null;
  return client.user.findUnique({
    where: { referralCode: normalized },
    select: {
      id: true,
      role: true,
      email: true,
      phone: true,
      isBanned: true,
      suspendedUntil: true,
      referralCode: true,
    },
  });
}

/**
 * Check a code typed on the sign-up form before the account exists, so a
 * mistake shows next to the field instead of failing after signup.
 */
export async function precheckSignupCode(
  input: { code: string; email: string; phone: string | null; role: string },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<void> {
  const now = options.now ?? new Date();
  const [referrer, settings] = await Promise.all([
    findReferrer(input.code, client),
    readPlatformSettings(client),
  ]);
  const check = checkReferralAttach({
    referee: {
      id: "new",
      role: input.role,
      email: input.email,
      phone: input.phone,
      createdAt: now,
      alreadyReferred: false,
      hasPaidBooking: false,
    },
    referrer: referrer
      ? { ...referrer, blocked: isBlocked(referrer, now) }
      : null,
    programmeOn: settings.referralsOn,
    lateCodeDays: LATE_CODE_DAYS,
    now,
  });
  if (!check.ok) {
    throw new ApiError(check.code, check.message, 422, { referralCode: check.message });
  }
}

/** Link a new account to the friend who invited them. */
export async function attachReferral(
  refereeId: string,
  code: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ referralId: string; friendDiscount: number; welcomeExpiresAt: Date }> {
  const now = options.now ?? new Date();
  const [referee, referrer, settings] = await Promise.all([
    client.user.findUnique({
      where: { id: refereeId },
      select: {
        id: true,
        role: true,
        email: true,
        phone: true,
        createdAt: true,
        referredBy: { select: { id: true } },
      },
    }),
    findReferrer(code, client),
    readPlatformSettings(client),
  ]);
  if (!referee) throw new ApiError("NOT_FOUND", "We couldn't find your account.", 404);

  const paid = await client.payment.count({
    where: { booking: { studentId: refereeId }, status: { in: [...PAID_STATUSES, "REFUNDED", "REFUND_PENDING"] } },
  });

  const check = checkReferralAttach({
    referee: {
      ...referee,
      alreadyReferred: Boolean(referee.referredBy),
      hasPaidBooking: paid > 0,
    },
    referrer: referrer ? { ...referrer, blocked: isBlocked(referrer, now) } : null,
    programmeOn: settings.referralsOn,
    lateCodeDays: LATE_CODE_DAYS,
    now,
  });
  if (!check.ok) {
    throw new ApiError(check.code, check.message, 422, { code: check.message });
  }

  const welcomeExpiresAt = new Date(now.getTime() + WELCOME_VALID_DAYS * DAY);
  try {
    const referral = await client.$transaction(async (tx) => {
      const created = await tx.referral.create({
        data: {
          referrerId: referrer!.id,
          refereeId,
          code: referrer!.referralCode!,
          friendDiscount: settings.referralFriendDiscount,
          referrerReward: settings.referralReward,
          welcomeExpiresAt,
        },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: refereeId,
          action: "REFERRAL_ATTACHED",
          entityType: "Referral",
          entityId: created.id,
          metadata: {
            referrerId: referrer!.id,
            code: referrer!.referralCode,
            friendDiscount: settings.referralFriendDiscount,
            referrerReward: settings.referralReward,
          },
        },
      });
      return created;
    });
    return {
      referralId: referral.id,
      friendDiscount: settings.referralFriendDiscount,
      welcomeExpiresAt,
    };
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError("REFERRAL_ALREADY_USED", "Your account already has an invite code.", 409);
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Discounts at booking time
// ---------------------------------------------------------------------------

export type ClaimedDiscount = {
  amount: number;
  source: DiscountSource;
  referralId: string;
};

async function slotIsFree(
  tx: Tx | DbClient,
  bookingId: string | null,
): Promise<boolean> {
  if (!bookingId) return true;
  const booking = await tx.booking.findUnique({
    where: { id: bookingId },
    select: { status: true, cancellationReason: true },
  });
  return !booking || discountReleased(booking);
}

type Candidate = {
  id: string;
  source: DiscountSource;
  configured: number;
  currentBookingId: string | null;
};

async function discountCandidates(
  client: Tx | DbClient,
  studentId: string,
  now: Date,
): Promise<Candidate[]> {
  const [welcome, rewards] = await Promise.all([
    client.referral.findFirst({
      where: { refereeId: studentId, status: { not: "VOID" }, welcomeExpiresAt: { gt: now } },
      select: { id: true, friendDiscount: true, welcomeBookingId: true },
    }),
    client.referral.findMany({
      where: {
        referrerId: studentId,
        status: "QUALIFIED",
        rewardExpiresAt: { gt: now },
        referrerReward: { gt: 0 },
      },
      orderBy: { qualifiedAt: "asc" },
      select: { id: true, referrerReward: true, rewardBookingId: true },
    }),
  ]);
  return [
    ...(welcome
      ? [
          {
            id: welcome.id,
            source: "REFERRAL_WELCOME" as const,
            configured: welcome.friendDiscount,
            currentBookingId: welcome.welcomeBookingId,
          },
        ]
      : []),
    ...rewards.map((reward) => ({
      id: reward.id,
      source: "REFERRAL_REWARD" as const,
      configured: reward.referrerReward,
      currentBookingId: reward.rewardBookingId,
    })),
  ];
}

/**
 * The discount the next booking would get, without taking it. Used to show
 * the price on the booking page before the student commits.
 */
export async function previewDiscount(
  studentId: string,
  fee: number,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ amount: number; source: DiscountSource } | null> {
  const now = options.now ?? new Date();
  for (const candidate of await discountCandidates(client, studentId, now)) {
    const amount = discountForFee(fee, candidate.configured);
    if (amount > 0 && (await slotIsFree(client, candidate.currentBookingId))) {
      return { amount, source: candidate.source };
    }
  }
  return null;
}

/**
 * Take one discount for a booking being created, inside its transaction.
 * One discount per booking; the friend's welcome discount goes first, then the
 * oldest earned reward. Each discount is claimed with a compare-and-set on the
 * referral row, so two bookings made at once can never both use it. A
 * discount whose booking fell through with a full refund can be claimed again.
 */
export async function claimDiscount(
  tx: Tx,
  input: { studentId: string; bookingId: string; fee: number; now: Date },
): Promise<ClaimedDiscount | null> {
  for (const candidate of await discountCandidates(tx, input.studentId, input.now)) {
    const amount = discountForFee(input.fee, candidate.configured);
    if (amount <= 0) continue;
    if (!(await slotIsFree(tx, candidate.currentBookingId))) continue;

    const field =
      candidate.source === "REFERRAL_WELCOME" ? "welcomeBookingId" : "rewardBookingId";
    const claimed = await tx.referral.updateMany({
      where: { id: candidate.id, [field]: candidate.currentBookingId },
      data: { [field]: input.bookingId },
    });
    if (claimed.count === 1) {
      return { amount, source: candidate.source, referralId: candidate.id };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Qualifying: the friend finished a paid session (cron)
// ---------------------------------------------------------------------------

export async function qualifyReferrals(
  options: { now?: Date; limit?: number } = {},
  client: DbClient = prisma,
): Promise<{ qualified: number; held: number }> {
  const now = options.now ?? new Date();
  const pending = await client.referral.findMany({
    where: {
      status: "PENDING",
      referee: {
        bookingsAsStudent: {
          some: {
            status: "COMPLETED",
            payment: { status: { in: [...PAID_STATUSES] }, refundedAmount: 0 },
            refunds: NO_SESSION_REFUND,
          },
        },
      },
    },
    take: options.limit ?? 50,
    select: {
      id: true,
      referrerId: true,
      refereeId: true,
      referrerReward: true,
      referee: { select: { name: true, fraudWatchAt: true } },
      referrer: {
        select: {
          name: true,
          email: true,
          phone: true,
          fraudWatchAt: true,
          isBanned: true,
          suspendedUntil: true,
        },
      },
    },
  });

  let qualified = 0;
  let held = 0;

  for (const referral of pending) {
    try {
      const firstSession = await client.booking.findFirst({
        where: {
          studentId: referral.refereeId,
          status: "COMPLETED",
          payment: { status: { in: [...PAID_STATUSES] }, refundedAmount: 0 },
          refunds: NO_SESSION_REFUND,
        },
        orderBy: { completedAt: "asc" },
        select: { id: true },
      });
      if (!firstSession) continue;

      const [refereePayments, referrerPayments, earned] = await Promise.all([
        client.payment.findMany({
          where: { booking: { studentId: referral.refereeId }, senderPhone: { not: null } },
          select: { senderPhone: true },
        }),
        client.payment.findMany({
          where: { booking: { studentId: referral.referrerId }, senderPhone: { not: null } },
          select: { senderPhone: true },
        }),
        client.referral.count({
          where: { referrerId: referral.referrerId, status: "QUALIFIED", referrerReward: { gt: 0 } },
        }),
      ]);

      const reasons = referralHoldReasons({
        refereePaidFrom: refereePayments.map((p) => p.senderPhone),
        referrerPhone: referral.referrer.phone,
        referrerPaidFrom: referrerPayments.map((p) => p.senderPhone),
        refereeOnWatch: Boolean(referral.referee.fraudWatchAt),
        referrerOnWatch: Boolean(referral.referrer.fraudWatchAt),
      });
      if (isBlocked(referral.referrer, now)) reasons.push("The inviter's account is suspended or banned.");

      const capped = earned >= MAX_REWARDS_PER_PERSON;
      const status: ReferralStatus = reasons.length > 0 ? "ON_HOLD" : "QUALIFIED";
      const rewardExpiresAt = new Date(now.getTime() + REWARD_VALID_DAYS * DAY);

      const updated = await client.referral.updateMany({
        where: { id: referral.id, status: "PENDING" },
        data: {
          status,
          qualifyingBookingId: firstSession.id,
          qualifiedAt: now,
          rewardExpiresAt,
          holdReason: reasons.length > 0 ? reasons.join(" ") : capped ? `Inviter already has ${MAX_REWARDS_PER_PERSON} rewards; no further reward.` : null,
          ...(capped ? { referrerReward: 0 } : {}),
        },
      });
      if (updated.count === 0) continue;

      if (status === "ON_HOLD") {
        held += 1;
        continue;
      }
      qualified += 1;
      if (!capped && referral.referrerReward > 0) {
        await sendRewardEmail(referral.id, client);
      }
    } catch (error) {
      logger.error("Could not qualify referral", error, { referralId: referral.id });
    }
  }

  return { qualified, held };
}

async function sendRewardEmail(referralId: string, client: DbClient): Promise<void> {
  const referral = await client.referral.findUnique({
    where: { id: referralId },
    select: {
      id: true,
      referrerReward: true,
      rewardExpiresAt: true,
      referee: { select: { name: true } },
      referrer: { select: { id: true, name: true, email: true } },
    },
  });
  if (!referral || !referral.rewardExpiresAt || referral.referrerReward <= 0) return;
  const template = referralRewardEmail({
    name: referral.referrer.name,
    friendFirstName: referral.referee.name.split(/\s+/)[0] || "Your friend",
    amount: referral.referrerReward,
    expiresOn: dateOnly.format(referral.rewardExpiresAt),
    url: `${getAppUrl()}/search`,
  });
  await sendTrackedEmail({
    dedupeKey: `referral:${referral.id}:reward`,
    type: "REFERRAL_REWARD",
    to: referral.referrer.email,
    userId: referral.referrer.id,
    ...template,
    client,
  });
}

// ---------------------------------------------------------------------------
// Student view
// ---------------------------------------------------------------------------

export type FriendStatus = "SIGNED_UP" | "REWARD_READY" | "REWARD_USED" | "CHECKING" | "NO_REWARD";

export type ReferralSummary = {
  code: string;
  programmeOn: boolean;
  friendDiscount: number;
  referrerReward: number;
  friends: Array<{ firstName: string; joinedAt: Date; status: FriendStatus; amount: number }>;
  rewardsReady: number;
  rewardsReadyAmount: number;
  welcome: null | {
    amount: number;
    expiresAt: Date;
    status: "READY" | "IN_USE" | "USED" | "EXPIRED" | "VOID";
  };
  canAddCode: boolean;
};

export async function getReferralSummary(
  userId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<ReferralSummary> {
  const now = options.now ?? new Date();
  const code = await ensureReferralCode(userId, client);
  const [settings, user, made] = await Promise.all([
    readPlatformSettings(client),
    client.user.findUnique({
      where: { id: userId },
      select: {
        createdAt: true,
        referredBy: {
          select: { friendDiscount: true, welcomeExpiresAt: true, welcomeBookingId: true, status: true },
        },
      },
    }),
    client.referral.findMany({
      where: { referrerId: userId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        status: true,
        referrerReward: true,
        rewardExpiresAt: true,
        rewardBookingId: true,
        createdAt: true,
        referee: { select: { name: true } },
      },
    }),
  ]);

  const friends: ReferralSummary["friends"] = [];
  let rewardsReady = 0;
  let rewardsReadyAmount = 0;
  for (const row of made) {
    let status: FriendStatus = "SIGNED_UP";
    if (row.status === "ON_HOLD") status = "CHECKING";
    else if (row.status === "VOID") status = "NO_REWARD";
    else if (row.status === "QUALIFIED") {
      if (row.referrerReward <= 0 || !row.rewardExpiresAt || row.rewardExpiresAt <= now) status = "NO_REWARD";
      else if (await slotIsFree(client, row.rewardBookingId)) status = "REWARD_READY";
      else status = "REWARD_USED";
    }
    if (status === "REWARD_READY") {
      rewardsReady += 1;
      rewardsReadyAmount += row.referrerReward;
    }
    friends.push({
      firstName: row.referee.name.split(/\s+/)[0] || "Friend",
      joinedAt: row.createdAt,
      status,
      amount: row.referrerReward,
    });
  }

  let welcome: ReferralSummary["welcome"] = null;
  const mine = user?.referredBy;
  if (mine) {
    let status: NonNullable<ReferralSummary["welcome"]>["status"] = "READY";
    if (mine.status === "VOID") status = "VOID";
    else if (mine.welcomeBookingId) {
      const booking = await client.booking.findUnique({
        where: { id: mine.welcomeBookingId },
        select: { status: true, cancellationReason: true },
      });
      if (booking && !discountReleased(booking)) {
        status = booking.status === "COMPLETED" || booking.status === "CANCELLED" ? "USED" : "IN_USE";
      }
    }
    if (status === "READY" && mine.welcomeExpiresAt <= now) status = "EXPIRED";
    welcome = { amount: mine.friendDiscount, expiresAt: mine.welcomeExpiresAt, status };
  }

  let canAddCode = false;
  if (!mine && user && settings.referralsOn) {
    const ageDays = (now.getTime() - user.createdAt.getTime()) / DAY;
    if (ageDays <= LATE_CODE_DAYS) {
      const paid = await client.payment.count({
        where: { booking: { studentId: userId }, status: { in: [...PAID_STATUSES, "REFUNDED", "REFUND_PENDING"] } },
      });
      canAddCode = paid === 0;
    }
  }

  return {
    code,
    programmeOn: settings.referralsOn,
    friendDiscount: settings.referralFriendDiscount,
    referrerReward: settings.referralReward,
    friends,
    rewardsReady,
    rewardsReadyAmount,
    welcome,
    canAddCode,
  };
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export type AdminReferralFilter = "all" | "on_hold" | "pending" | "qualified" | "void";

const FILTER_STATUS: Record<Exclude<AdminReferralFilter, "all">, ReferralStatus> = {
  on_hold: "ON_HOLD",
  pending: "PENDING",
  qualified: "QUALIFIED",
  void: "VOID",
};

export async function listReferralsForAdmin(
  filter: AdminReferralFilter = "all",
  client: DbClient = prisma,
) {
  const where: Prisma.ReferralWhereInput =
    filter === "all" ? {} : { status: FILTER_STATUS[filter] };
  const [rows, counts, discounts] = await Promise.all([
    client.referral.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: 200,
      select: {
        id: true,
        code: true,
        status: true,
        friendDiscount: true,
        referrerReward: true,
        welcomeBookingId: true,
        rewardBookingId: true,
        qualifyingBookingId: true,
        qualifiedAt: true,
        holdReason: true,
        voidReason: true,
        createdAt: true,
        referrer: { select: { id: true, name: true, email: true } },
        referee: { select: { id: true, name: true, email: true } },
      },
    }),
    client.referral.groupBy({ by: ["status"], _count: { _all: true } }),
    client.booking.aggregate({
      where: { discountAmount: { gt: 0 }, status: { in: ["COMPLETED", "COMPLETION_PENDING", "CONFIRMED", "DISPUTED"] } },
      _sum: { discountAmount: true },
      _count: { _all: true },
    }),
  ]);
  const count = (status: ReferralStatus) =>
    counts.find((c) => c.status === status)?._count._all ?? 0;
  return {
    rows,
    totals: {
      pending: count("PENDING"),
      qualified: count("QUALIFIED"),
      onHold: count("ON_HOLD"),
      void: count("VOID"),
      discountedBookings: discounts._count._all,
      discountGiven: discounts._sum.discountAmount ?? 0,
    },
  };
}

/**
 * Approve a held reward or void a referral. Voiding stops any discount not yet
 * used; a booking already priced with one keeps its price.
 */
export async function reviewReferral(
  adminId: string,
  referralId: string,
  input: { action: "APPROVE" | "VOID"; reason: string },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ status: ReferralStatus }> {
  const now = options.now ?? new Date();
  const referral = await client.referral.findUnique({
    where: { id: referralId },
    select: { id: true, status: true },
  });
  if (!referral) throw new ApiError("NOT_FOUND", "We couldn't find that referral.", 404);

  if (input.action === "APPROVE" && referral.status !== "ON_HOLD") {
    throw new ApiError("STATUS_CHANGED", "Only a referral on hold can be approved.", 409);
  }
  if (input.action === "VOID" && referral.status === "VOID") {
    throw new ApiError("STATUS_CHANGED", "This referral is already void.", 409);
  }

  const next: ReferralStatus = input.action === "APPROVE" ? "QUALIFIED" : "VOID";
  await client.$transaction(async (tx) => {
    const updated = await tx.referral.updateMany({
      where: { id: referralId, status: referral.status },
      data:
        next === "QUALIFIED"
          ? {
              status: next,
              reviewedById: adminId,
              rewardExpiresAt: new Date(now.getTime() + REWARD_VALID_DAYS * DAY),
            }
          : { status: next, reviewedById: adminId, voidedAt: now, voidReason: input.reason },
    });
    if (updated.count === 0) {
      throw new ApiError("STATUS_CHANGED", "Someone else just changed this referral. Refresh to see it.", 409);
    }
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: input.action === "APPROVE" ? "REFERRAL_APPROVED" : "REFERRAL_VOIDED",
        entityType: "Referral",
        entityId: referralId,
        metadata: { from: referral.status, to: next, reason: input.reason },
      },
    });
  });

  if (next === "QUALIFIED") await sendRewardEmail(referralId, client);
  return { status: next };
}
