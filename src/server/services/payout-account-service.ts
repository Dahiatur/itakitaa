import type { PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { generateToken, hashToken, isTokenExpired, tokenExpiry } from "@/lib/tokens";
import {
  PAYOUT_CHANGES_PER_DAY,
  PAYOUT_CONFIRM_LINK_HOURS,
  changeHoldEndsAt,
  maskBkashNumber,
} from "@/lib/payouts";
import type { PayoutNumberInput } from "@/lib/validation/payout";
import {
  sendPayoutNumberChangedEmail,
  sendPayoutNumberConfirmEmail,
  sendPayoutNumberMissingEmail,
} from "@/lib/email/payout-emails";

/**
 * The tutor's bKash payout number (D081). A new or changed number only counts
 * once the tutor clicks the link we email them, so someone who gets into a
 * tutor's session can't quietly redirect their earnings. A changed number
 * holds payouts for 72 hours, and the first send to any new number asks the
 * admin to check the name bKash shows.
 */

type DbClient = PrismaClient;

export type PayoutAccountView = {
  tutorId: string;
  number: string | null;
  accountName: string | null;
  confirmedAt: Date | null;
  changedAt: Date | null;
  checkedAt: Date | null;
  holdEndsAt: Date | null;
  pending: { id: string; maskedNumber: string; accountName: string; expiresAt: Date } | null;
  history: {
    id: string;
    oldNumber: string | null;
    newNumber: string;
    accountName: string;
    confirmedAt: Date;
    userAgent: string | null;
  }[];
};

async function tutorForUser(userId: string, client: DbClient) {
  const tutor = await client.tutorProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      payoutNumber: true,
      payoutAccountName: true,
      payoutConfirmedAt: true,
      payoutChangedAt: true,
      payoutCheckedAt: true,
      user: { select: { id: true, name: true, email: true } },
    },
  });
  if (!tutor) {
    throw new ApiError("NOT_A_TUTOR", "Only tutors have a payout number.", 403);
  }
  return tutor;
}

export async function getPayoutAccount(
  tutorId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<PayoutAccountView> {
  const now = options.now ?? new Date();
  const tutor = await client.tutorProfile.findUniqueOrThrow({
    where: { id: tutorId },
    select: {
      id: true,
      payoutNumber: true,
      payoutAccountName: true,
      payoutConfirmedAt: true,
      payoutChangedAt: true,
      payoutCheckedAt: true,
      payoutAccountChanges: {
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          oldNumber: true,
          newNumber: true,
          accountName: true,
          expiresAt: true,
          confirmedAt: true,
          cancelledAt: true,
          userAgent: true,
        },
      },
    },
  });

  const pending = tutor.payoutAccountChanges.find(
    (row) => !row.confirmedAt && !row.cancelledAt && row.expiresAt > now,
  );
  const holdEndsAt = tutor.payoutChangedAt ? changeHoldEndsAt(tutor.payoutChangedAt) : null;

  return {
    tutorId: tutor.id,
    number: tutor.payoutNumber,
    accountName: tutor.payoutAccountName,
    confirmedAt: tutor.payoutConfirmedAt,
    changedAt: tutor.payoutChangedAt,
    checkedAt: tutor.payoutCheckedAt,
    holdEndsAt: holdEndsAt && holdEndsAt > now ? holdEndsAt : null,
    pending: pending
      ? {
          id: pending.id,
          maskedNumber: maskBkashNumber(pending.newNumber),
          accountName: pending.accountName,
          expiresAt: pending.expiresAt,
        }
      : null,
    history: tutor.payoutAccountChanges.flatMap((row) =>
      row.confirmedAt
        ? [
            {
              id: row.id,
              oldNumber: row.oldNumber,
              newNumber: row.newNumber,
              accountName: row.accountName,
              confirmedAt: row.confirmedAt,
              userAgent: row.userAgent,
            },
          ]
        : [],
    ),
  };
}

export async function getPayoutAccountForUser(
  userId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<PayoutAccountView> {
  const tutor = await tutorForUser(userId, client);
  return getPayoutAccount(tutor.id, options, client);
}

/**
 * Start a new or changed payout number. Nothing changes until the emailed
 * link is clicked; an earlier unconfirmed request is cancelled.
 */
export async function requestPayoutNumberChange(
  userId: string,
  input: PayoutNumberInput,
  options: { now?: Date; userAgent?: string | null; send?: typeof sendPayoutNumberConfirmEmail } = {},
  client: DbClient = prisma,
): Promise<{ changeId: string; maskedNumber: string }> {
  const now = options.now ?? new Date();
  const tutor = await tutorForUser(userId, client);
  const accountName = input.accountName.replace(/\s+/g, " ");

  if (
    tutor.payoutConfirmedAt &&
    tutor.payoutNumber === input.number &&
    tutor.payoutAccountName === accountName
  ) {
    throw new ApiError(
      "PAYOUT_NUMBER_UNCHANGED",
      "That's already your payout number. Nothing to change.",
      409,
    );
  }

  const recent = await client.payoutAccountChange.count({
    where: { tutorId: tutor.id, createdAt: { gt: new Date(now.getTime() - 86_400_000) } },
  });
  if (recent >= PAYOUT_CHANGES_PER_DAY) {
    throw new ApiError(
      "PAYOUT_CHANGE_LIMIT",
      "You've changed your payout number several times today. Please try again tomorrow, or reply to any of our emails for help.",
      429,
    );
  }

  const token = generateToken();
  const change = await client.$transaction(async (tx) => {
    await tx.payoutAccountChange.updateMany({
      where: { tutorId: tutor.id, confirmedAt: null, cancelledAt: null },
      data: { cancelledAt: now },
    });
    return tx.payoutAccountChange.create({
      data: {
        tutorId: tutor.id,
        oldNumber: tutor.payoutConfirmedAt ? tutor.payoutNumber : null,
        newNumber: input.number,
        accountName,
        tokenHash: hashToken(token),
        expiresAt: tokenExpiry(PAYOUT_CONFIRM_LINK_HOURS, now),
        userAgent: options.userAgent?.slice(0, 300) || null,
      },
      select: { id: true },
    });
  });

  const result = await (options.send ?? sendPayoutNumberConfirmEmail)({
    changeId: change.id,
    user: tutor.user,
    newNumber: input.number,
    token,
    replacesNumber: Boolean(tutor.payoutConfirmedAt && tutor.payoutNumber !== input.number),
    client,
  });
  if (result === "failed") {
    logger.warn("Payout number confirm email failed", { changeId: change.id });
  }

  return { changeId: change.id, maskedNumber: maskBkashNumber(input.number) };
}

/** What the confirm page shows before the tutor clicks Confirm. */
export async function previewPayoutNumberChange(
  token: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<
  | { state: "ready"; maskedNumber: string; accountName: string; replacesNumber: boolean }
  | { state: "confirmed" | "expired" | "invalid" }
> {
  const now = options.now ?? new Date();
  const change = await client.payoutAccountChange.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      newNumber: true,
      oldNumber: true,
      accountName: true,
      expiresAt: true,
      confirmedAt: true,
      cancelledAt: true,
    },
  });
  if (!change) return { state: "invalid" };
  if (change.confirmedAt) return { state: "confirmed" };
  if (change.cancelledAt || isTokenExpired(change.expiresAt, now)) return { state: "expired" };
  return {
    state: "ready",
    maskedNumber: maskBkashNumber(change.newNumber),
    accountName: change.accountName,
    replacesNumber: Boolean(change.oldNumber && change.oldNumber !== change.newNumber),
  };
}

/**
 * The tutor clicked Confirm on the emailed link. Works without being signed
 * in: the token is the proof. Safe to click twice.
 */
export async function confirmPayoutNumberChange(
  token: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ maskedNumber: string; holdEndsAt: Date | null; alreadyConfirmed: boolean }> {
  const now = options.now ?? new Date();
  const change = await client.payoutAccountChange.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      tutorId: true,
      newNumber: true,
      accountName: true,
      expiresAt: true,
      confirmedAt: true,
      cancelledAt: true,
      tutor: {
        select: {
          userId: true,
          payoutNumber: true,
          payoutConfirmedAt: true,
          payoutChangedAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  if (!change) {
    throw new ApiError(
      "PAYOUT_LINK_INVALID",
      "That confirm link doesn't work. Add your number again from your Payouts page and we'll send a fresh link.",
      404,
    );
  }
  if (change.confirmedAt) {
    const holdEndsAt = change.tutor.payoutChangedAt ? changeHoldEndsAt(change.tutor.payoutChangedAt) : null;
    return {
      maskedNumber: maskBkashNumber(change.newNumber),
      holdEndsAt: holdEndsAt && holdEndsAt > now ? holdEndsAt : null,
      alreadyConfirmed: true,
    };
  }
  if (change.cancelledAt || isTokenExpired(change.expiresAt, now)) {
    throw new ApiError(
      "PAYOUT_LINK_EXPIRED",
      "That confirm link has expired or was replaced by a newer one. Add your number again from your Payouts page.",
      410,
    );
  }

  const previousNumber = change.tutor.payoutConfirmedAt ? change.tutor.payoutNumber : null;
  const numberChanged = Boolean(previousNumber && previousNumber !== change.newNumber);

  await client.$transaction(async (tx) => {
    const claimed = await tx.payoutAccountChange.updateMany({
      where: { id: change.id, confirmedAt: null, cancelledAt: null },
      data: { confirmedAt: now },
    });
    if (claimed.count === 0) {
      throw new ApiError(
        "PAYOUT_LINK_EXPIRED",
        "That confirm link was just used or replaced. Refresh your Payouts page.",
        409,
      );
    }
    await tx.tutorProfile.update({
      where: { id: change.tutorId },
      data: {
        payoutNumber: change.newNumber,
        payoutAccountName: change.accountName,
        payoutConfirmedAt: now,
        // Only a replaced number holds payouts; a first number doesn't.
        ...(numberChanged ? { payoutChangedAt: now } : {}),
        // Any new number or name needs a fresh name check on the first send.
        payoutCheckedAt: null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: change.tutor.userId,
        action: numberChanged ? "PAYOUT_NUMBER_CHANGED" : "PAYOUT_NUMBER_SET",
        entityType: "TutorProfile",
        entityId: change.tutorId,
        metadata: {
          changeId: change.id,
          oldNumber: previousNumber,
          newNumber: change.newNumber,
          accountName: change.accountName,
        },
      },
    });
  });

  if (previousNumber && previousNumber !== change.newNumber) {
    await sendPayoutNumberChangedEmail({
      changeId: change.id,
      user: change.tutor.user,
      oldNumber: previousNumber,
      newNumber: change.newNumber,
      client,
    });
  }

  return {
    maskedNumber: maskBkashNumber(change.newNumber),
    holdEndsAt: numberChanged ? changeHoldEndsAt(now) : null,
    alreadyConfirmed: false,
  };
}

/**
 * Cron: one email to each tutor who has money waiting (or a confirmed class
 * coming) but no confirmed payout number. The email's dedupe key makes it
 * once per tutor; the dashboard banner carries on after that.
 */
export async function remindMissingPayoutNumbers(
  options: { now?: Date; limit?: number } = {},
  client: DbClient = prisma,
): Promise<{ sent: number }> {
  const now = options.now ?? new Date();
  const tutors = await client.tutorProfile.findMany({
    where: {
      payoutConfirmedAt: null,
      OR: [
        { payouts: { some: { status: "PENDING" } } },
        { bookings: { some: { status: "CONFIRMED", startAt: { gt: now } } } },
      ],
    },
    select: { id: true, user: { select: { id: true, name: true, email: true } } },
    take: 500,
  });
  if (tutors.length === 0) return { sent: 0 };

  const already = await client.emailLog.findMany({
    where: { dedupeKey: { in: tutors.map((t) => `payout-number:${t.id}:missing`) } },
    select: { dedupeKey: true },
  });
  const done = new Set(already.map((row) => row.dedupeKey));
  const due = tutors
    .filter((t) => !done.has(`payout-number:${t.id}:missing`))
    .slice(0, options.limit ?? 50);

  let sent = 0;
  for (const tutor of due) {
    const result = await sendPayoutNumberMissingEmail({ tutorId: tutor.id, user: tutor.user, client });
    if (result === "sent") sent += 1;
  }
  return { sent };
}
