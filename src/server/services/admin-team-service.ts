import bcrypt from "bcryptjs";
import { Prisma, type AdminRole, type PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import { ADMIN_ROLE_LABELS } from "@/lib/admin-roles";
import { sendAdminInviteEmail } from "@/lib/email/team-emails";
import { generateToken, hashToken } from "@/lib/tokens";
import {
  ADMIN_INVITE_DAYS,
  MAX_PENDING_ADMIN_INVITES,
  TEAM_INVITES_OPEN,
} from "@/config/admin-team";

/**
 * The admin team (D082): stored roles, emailed invites, role changes and
 * removals. Only Owners manage the team, there is always at least one Owner,
 * and every change writes an audit row.
 */

type DbClient = PrismaClient;
type Tx = Prisma.TransactionClient;
const TX = { maxWait: 5_000, timeout: 20_000 } as const;

export type InviteState = "PENDING" | "EXPIRED" | "ACCEPTED" | "REVOKED";

export function inviteState(
  invite: { expiresAt: Date; acceptedAt: Date | null; revokedAt: Date | null },
  now: Date,
): InviteState {
  if (invite.acceptedAt) return "ACCEPTED";
  if (invite.revokedAt) return "REVOKED";
  if (invite.expiresAt.getTime() <= now.getTime()) return "EXPIRED";
  return "PENDING";
}

export function inviteExpiry(now: Date): Date {
  return new Date(now.getTime() + ADMIN_INVITE_DAYS * 24 * 60 * 60 * 1000);
}

function inviteLink(token: string): string {
  return `${getAppUrl()}/join-team?token=${encodeURIComponent(token)}`;
}

function assertInvitesOpen(open: boolean | undefined): void {
  if (!(open ?? TEAM_INVITES_OPEN)) {
    throw new ApiError(
      "INVITES_CLOSED",
      "Team invites open once two-factor sign-in is live for admins.",
      409,
    );
  }
}

async function requireOwner(adminId: string, client: DbClient | Tx) {
  const admin = await client.user.findUnique({
    where: { id: adminId },
    select: { id: true, name: true, role: true, adminRole: true },
  });
  if (!admin || admin.role !== "ADMIN" || admin.adminRole !== "OWNER") {
    throw new ApiError("FORBIDDEN", "Only an Owner can manage the team.", 403);
  }
  return admin;
}

/** Locks every Owner row, so two Owners can't demote each other at once. */
async function lockOwners(tx: Tx): Promise<string[]> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "User" WHERE "role" = 'ADMIN' AND "adminRole" = 'OWNER' FOR UPDATE`;
  return rows.map((row) => row.id);
}

function pendingWhere(now: Date): Prisma.AdminInviteWhereInput {
  return { acceptedAt: null, revokedAt: null, expiresAt: { gt: now } };
}

/** An invite is only as good as the Owner behind it. */
async function revokeInvitesFrom(tx: Tx, inviterId: string, now: Date): Promise<number> {
  const revoked = await tx.adminInvite.updateMany({
    where: { invitedById: inviterId, acceptedAt: null, revokedAt: null },
    data: { revokedAt: now },
  });
  return revoked.count;
}

async function emailInvite(input: {
  to: string;
  inviterName: string;
  role: AdminRole;
  url: string;
  inviteId: string;
}): Promise<boolean> {
  try {
    await sendAdminInviteEmail({ ...input, days: ADMIN_INVITE_DAYS });
    return true;
  } catch (error) {
    logger.error("Could not send admin invite email", error, { inviteId: input.inviteId });
    return false;
  }
}

export type InviteResult = { message: string; inviteUrl: string; emailed: boolean };

function sentMessage(email: string, emailed: boolean): string {
  return emailed
    ? `Invite sent to ${email}. You can also copy the link below and send it yourself.`
    : `The invite is saved, but the email to ${email} didn't go out. Copy the link below and send it yourself.`;
}

export async function sendAdminInvite(
  ownerId: string,
  input: { email: string; role: AdminRole },
  options: { now?: Date; invitesOpen?: boolean } = {},
  client: DbClient = prisma,
): Promise<InviteResult> {
  assertInvitesOpen(options.invitesOpen);
  const now = options.now ?? new Date();
  const owner = await requireOwner(ownerId, client);
  const email = input.email.trim().toLowerCase();

  const existing = await client.user.findUnique({ where: { email }, select: { role: true } });
  if (existing?.role === "ADMIN") {
    throw new ApiError("ALREADY_ON_TEAM", "That person is already on the team.", 409);
  }
  if (existing) {
    throw new ApiError(
      "EMAIL_HAS_ACCOUNT",
      "That email already has a student or tutor account. Ask them for a separate work email for the admin panel.",
      409,
    );
  }

  const [pending, samePending] = await Promise.all([
    client.adminInvite.count({ where: pendingWhere(now) }),
    client.adminInvite.findFirst({ where: { ...pendingWhere(now), email }, select: { id: true } }),
  ]);
  if (samePending) {
    throw new ApiError(
      "INVITE_WAITING",
      "An invite to that email is already waiting. Resend it from the list instead.",
      409,
    );
  }
  if (pending >= MAX_PENDING_ADMIN_INVITES) {
    throw new ApiError(
      "TOO_MANY_INVITES",
      `${MAX_PENDING_ADMIN_INVITES} invites are already waiting. Cancel one before sending another.`,
      409,
    );
  }

  const token = generateToken();
  const invite = await client.$transaction(async (tx) => {
    const created = await tx.adminInvite.create({
      data: {
        email,
        adminRole: input.role,
        tokenHash: hashToken(token),
        invitedById: owner.id,
        expiresAt: inviteExpiry(now),
        lastSentAt: now,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: owner.id,
        action: "ADMIN_INVITE_SENT",
        entityType: "AdminInvite",
        entityId: created.id,
        metadata: { email, role: input.role },
      },
    });
    return created;
  }, TX);

  const url = inviteLink(token);
  const emailed = await emailInvite({
    to: email,
    inviterName: owner.name,
    role: input.role,
    url,
    inviteId: invite.id,
  });
  return { message: sentMessage(email, emailed), inviteUrl: url, emailed };
}

/** A fresh link and a fresh 3 days; the old link stops working. */
export async function resendAdminInvite(
  ownerId: string,
  inviteId: string,
  options: { now?: Date; invitesOpen?: boolean } = {},
  client: DbClient = prisma,
): Promise<InviteResult> {
  assertInvitesOpen(options.invitesOpen);
  const now = options.now ?? new Date();
  const owner = await requireOwner(ownerId, client);
  const invite = await client.adminInvite.findUnique({ where: { id: inviteId } });
  if (!invite) throw new ApiError("NOT_FOUND", "We couldn't find that invite.", 404);

  const state = inviteState(invite, now);
  if (state === "ACCEPTED" || state === "REVOKED") {
    throw new ApiError(
      "INVITE_CLOSED",
      state === "ACCEPTED" ? "That invite was already used." : "That invite was cancelled. Send a new one.",
      409,
    );
  }

  const token = generateToken();
  await client.$transaction(async (tx) => {
    const updated = await tx.adminInvite.updateMany({
      where: { id: invite.id, acceptedAt: null, revokedAt: null },
      data: {
        tokenHash: hashToken(token),
        expiresAt: inviteExpiry(now),
        lastSentAt: now,
        invitedById: owner.id,
      },
    });
    if (updated.count === 0) {
      throw new ApiError("STATUS_CHANGED", "Someone else just changed this invite. Refresh the page.", 409);
    }
    await tx.auditLog.create({
      data: {
        actorId: owner.id,
        action: "ADMIN_INVITE_RESENT",
        entityType: "AdminInvite",
        entityId: invite.id,
        metadata: { email: invite.email, role: invite.adminRole },
      },
    });
  }, TX);

  const url = inviteLink(token);
  const emailed = await emailInvite({
    to: invite.email,
    inviterName: owner.name,
    role: invite.adminRole,
    url,
    inviteId: invite.id,
  });
  return { message: sentMessage(invite.email, emailed), inviteUrl: url, emailed };
}

export async function revokeAdminInvite(
  ownerId: string,
  inviteId: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ message: string }> {
  const now = options.now ?? new Date();
  const owner = await requireOwner(ownerId, client);
  const invite = await client.adminInvite.findUnique({ where: { id: inviteId } });
  if (!invite) throw new ApiError("NOT_FOUND", "We couldn't find that invite.", 404);

  await client.$transaction(async (tx) => {
    const updated = await tx.adminInvite.updateMany({
      where: { id: invite.id, acceptedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });
    if (updated.count === 0) {
      throw new ApiError("INVITE_CLOSED", "That invite was already used or cancelled.", 409);
    }
    await tx.auditLog.create({
      data: {
        actorId: owner.id,
        action: "ADMIN_INVITE_REVOKED",
        entityType: "AdminInvite",
        entityId: invite.id,
        metadata: { email: invite.email, role: invite.adminRole },
      },
    });
  }, TX);

  return { message: `Invite to ${invite.email} cancelled. The link no longer works.` };
}

/**
 * Shared guard for role changes and removals: an Owner acting on another
 * admin, never on themselves, never leaving the team without an Owner.
 */
async function lockTeamChange(tx: Tx, ownerId: string, userId: string, staysOwner: boolean) {
  if (ownerId === userId) {
    throw new ApiError("OWN_ACCOUNT", "You can't change your own access. Ask another Owner.", 409);
  }
  const owners = await lockOwners(tx);
  if (!owners.includes(ownerId)) {
    throw new ApiError("FORBIDDEN", "Only an Owner can manage the team.", 403);
  }
  const target = await tx.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, role: true, adminRole: true },
  });
  if (!target || target.role !== "ADMIN" || !target.adminRole) {
    throw new ApiError("NOT_FOUND", "That person isn't on the admin team.", 404);
  }
  if (target.adminRole === "OWNER" && !staysOwner && owners.length <= 1) {
    throw new ApiError("LAST_OWNER", "The team needs at least one Owner.", 409);
  }
  return { ...target, adminRole: target.adminRole };
}

export async function changeAdminRole(
  ownerId: string,
  userId: string,
  input: { role: AdminRole; reason: string },
  client: DbClient = prisma,
): Promise<{ message: string }> {
  const reason = input.reason.trim();
  const name = await client.$transaction(async (tx) => {
    const target = await lockTeamChange(tx, ownerId, userId, input.role === "OWNER");
    if (target.adminRole === input.role) {
      throw new ApiError("NO_CHANGE", `${target.name} is already ${ADMIN_ROLE_LABELS[input.role]}.`, 409);
    }
    await tx.user.update({ where: { id: target.id }, data: { adminRole: input.role } });
    const revokedInvites = input.role === "OWNER" ? 0 : await revokeInvitesFrom(tx, target.id, new Date());
    await tx.auditLog.create({
      data: {
        actorId: ownerId,
        action: "ADMIN_ROLE_CHANGED",
        entityType: "User",
        entityId: target.id,
        metadata: { from: target.adminRole, to: input.role, reason, revokedInvites },
      },
    });
    return target.name;
  }, TX);
  return { message: `${name} is now ${ADMIN_ROLE_LABELS[input.role]}. It applies from their next click.` };
}

/**
 * Takes admin access away: the account becomes a plain student account and
 * every session ends at once. Their audit history stays under their name.
 */
export async function removeAdmin(
  ownerId: string,
  userId: string,
  input: { reason: string },
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ message: string }> {
  const now = options.now ?? new Date();
  const reason = input.reason.trim();
  const name = await client.$transaction(async (tx) => {
    const target = await lockTeamChange(tx, ownerId, userId, false);
    await tx.user.update({
      where: { id: target.id },
      data: { role: "STUDENT", adminRole: null, sessionInvalidBefore: now },
    });
    const revokedInvites = await revokeInvitesFrom(tx, target.id, now);
    await tx.auditLog.create({
      data: {
        actorId: ownerId,
        action: "ADMIN_REMOVED",
        entityType: "User",
        entityId: target.id,
        metadata: { role: target.adminRole, reason, revokedInvites },
      },
    });
    return target.name;
  }, TX);
  return { message: `${name} no longer has admin access and has been signed out.` };
}

export type InvitePreview = {
  state: InviteState;
  email: string;
  role: AdminRole;
  inviterName: string | null;
};

/** What the join page shows for a link; null when the link is unknown. */
export async function getInviteByToken(
  token: string,
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<InvitePreview | null> {
  if (!token) return null;
  const now = options.now ?? new Date();
  const invite = await client.adminInvite.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { invitedBy: { select: { name: true } } },
  });
  if (!invite) return null;
  return {
    state: inviteState(invite, now),
    email: invite.email,
    role: invite.adminRole,
    inviterName: invite.invitedBy?.name ?? null,
  };
}

const INVALID_INVITE: Record<Exclude<InviteState, "PENDING">, string> = {
  EXPIRED: "This invite link has run out. Ask the Owner who invited you to resend it.",
  ACCEPTED: "This invite was already used. Log in with the email it was sent to.",
  REVOKED: "This invite was cancelled. Ask the Owner who invited you for a new one.",
};

export async function acceptAdminInvite(
  input: { token: string; name: string; password: string },
  options: { now?: Date; invitesOpen?: boolean } = {},
  client: DbClient = prisma,
): Promise<{ email: string }> {
  assertInvitesOpen(options.invitesOpen);
  const now = options.now ?? new Date();
  const passwordHash = await bcrypt.hash(input.password, 10);

  try {
    return await client.$transaction(async (tx) => {
      const invite = await tx.adminInvite.findUnique({
        where: { tokenHash: hashToken(input.token) },
      });
      if (!invite) {
        throw new ApiError("INVITE_INVALID", "We couldn't find that invite. Check you used the latest link.", 400);
      }
      const state = inviteState(invite, now);
      if (state !== "PENDING") throw new ApiError("INVITE_INVALID", INVALID_INVITE[state], 400);

      const inviter = invite.invitedById
        ? await tx.user.findUnique({
            where: { id: invite.invitedById },
            select: { role: true, adminRole: true },
          })
        : null;
      if (inviter?.role !== "ADMIN" || inviter.adminRole !== "OWNER") {
        throw new ApiError("INVITE_INVALID", INVALID_INVITE.REVOKED, 400);
      }

      const existing = await tx.user.findUnique({ where: { email: invite.email }, select: { id: true } });
      if (existing) throw emailInUse();

      const user = await tx.user.create({
        data: {
          email: invite.email,
          name: input.name.trim(),
          passwordHash,
          role: "ADMIN",
          adminRole: invite.adminRole,
          emailVerifiedAt: now,
        },
      });
      const used = await tx.adminInvite.updateMany({
        where: { id: invite.id, ...pendingWhere(now) },
        data: { acceptedAt: now, acceptedUserId: user.id },
      });
      if (used.count === 0) {
        throw new ApiError("INVITE_INVALID", INVALID_INVITE.ACCEPTED, 400);
      }
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "ADMIN_INVITE_ACCEPTED",
          entityType: "AdminInvite",
          entityId: invite.id,
          metadata: { email: invite.email, role: invite.adminRole, invitedById: invite.invitedById },
        },
      });
      return { email: invite.email };
    }, TX);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw emailInUse();
    }
    throw error;
  }
}

function emailInUse(): ApiError {
  return new ApiError(
    "EMAIL_IN_USE",
    "An account with this email already exists, so the invite can't create another. Ask the Owner who invited you.",
    409,
  );
}

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  adminRole: AdminRole | null;
  createdAt: Date;
};

export type TeamInvite = {
  id: string;
  email: string;
  adminRole: AdminRole;
  state: InviteState;
  expiresAt: Date;
  lastSentAt: Date;
  inviterName: string | null;
};

export async function listTeam(
  options: { now?: Date } = {},
  client: DbClient = prisma,
): Promise<{ members: TeamMember[]; invites: TeamInvite[] }> {
  const now = options.now ?? new Date();
  const [members, invites] = await Promise.all([
    client.user.findMany({
      where: { role: "ADMIN" },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, adminRole: true, createdAt: true },
    }),
    client.adminInvite.findMany({
      where: { acceptedAt: null, revokedAt: null },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { invitedBy: { select: { name: true } } },
    }),
  ]);
  return {
    members,
    invites: invites.map((invite) => ({
      id: invite.id,
      email: invite.email,
      adminRole: invite.adminRole,
      state: inviteState(invite, now),
      expiresAt: invite.expiresAt,
      lastSentAt: invite.lastSentAt,
      inviterName: invite.invitedBy?.name ?? null,
    })),
  };
}
