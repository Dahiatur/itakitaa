import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const sentInvites: { to: string; url: string }[] = [];
vi.mock("@/lib/email/team-emails", () => ({
  sendAdminInviteEmail: vi.fn(async (input: { to: string; url: string }) => {
    sentInvites.push({ to: input.to, url: input.url });
  }),
}));

import { PrismaClient } from "@prisma/client";
import { ApiError } from "@/lib/api";
import {
  acceptAdminInvite,
  changeAdminRole,
  getInviteByToken,
  listTeam,
  removeAdmin,
  resendAdminInvite,
  revokeAdminInvite,
  sendAdminInvite,
} from "@/server/services/admin-team-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const open = { invitesOpen: true };

function tokenOf(url: string): string {
  return new URL(url).searchParams.get("token") ?? "";
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "OK";
  } catch (error) {
    if (error instanceof ApiError) return error.code;
    throw error;
  }
}

describeWithDatabase("D082 admin team", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  const emails: string[] = [];
  let ownerId = "";
  let supportId = "";

  function email(key: string): string {
    const value = `d082-${key}-${suffix}@example.test`;
    emails.push(value);
    return value;
  }

  async function seedAdmin(key: string, adminRole: "OWNER" | "OPERATIONS" | "FINANCE" | "SUPPORT") {
    const user = await prisma.user.create({
      data: {
        email: email(key),
        passwordHash: "unused",
        name: `D082 ${key}`,
        role: "ADMIN",
        adminRole,
        emailVerifiedAt: new Date(),
      },
    });
    return user.id;
  }

  beforeAll(async () => {
    ownerId = await seedAdmin("owner", "OWNER");
    supportId = await seedAdmin("support", "SUPPORT");
  });

  afterAll(async () => {
    const invites = await prisma.adminInvite.findMany({ where: { email: { in: emails } }, select: { id: true } });
    const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
    const ids = [...invites, ...users].map((row) => row.id);
    await prisma.auditLog.deleteMany({ where: { OR: [{ entityId: { in: ids } }, { actorId: { in: ids } }] } });
    await prisma.adminInvite.deleteMany({ where: { email: { in: emails } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.$disconnect();
  });

  it("refuses invites while they are switched off", async () => {
    expect(await codeOf(sendAdminInvite(ownerId, { email: email("closed"), role: "FINANCE" }, { invitesOpen: false }, prisma))).toBe(
      "INVITES_CLOSED",
    );
  });

  it("lets only Owners invite, and refuses emails that already have an account", async () => {
    expect(await codeOf(sendAdminInvite(supportId, { email: email("x"), role: "FINANCE" }, open, prisma))).toBe("FORBIDDEN");
    const student = email("student");
    await prisma.user.create({ data: { email: student, passwordHash: "unused", name: "D082 student", role: "STUDENT" } });
    expect(await codeOf(sendAdminInvite(ownerId, { email: student, role: "FINANCE" }, open, prisma))).toBe("EMAIL_HAS_ACCOUNT");
    expect(await codeOf(sendAdminInvite(ownerId, { email: emails[1], role: "FINANCE" }, open, prisma))).toBe("ALREADY_ON_TEAM");
  });

  it("invites, then the teammate joins with exactly the invited role, once", async () => {
    const to = email("finance");
    const sent = await sendAdminInvite(ownerId, { email: to, role: "FINANCE" }, open, prisma);
    expect(sent.emailed).toBe(true);
    expect(sentInvites.at(-1)?.to).toBe(to);
    expect(await codeOf(sendAdminInvite(ownerId, { email: to, role: "FINANCE" }, open, prisma))).toBe("INVITE_WAITING");

    const token = tokenOf(sent.inviteUrl);
    const stored = await prisma.adminInvite.findFirstOrThrow({ where: { email: to } });
    expect(stored.tokenHash).not.toBe(token);
    expect((await getInviteByToken(token, {}, prisma))?.state).toBe("PENDING");

    await acceptAdminInvite({ token, name: "Farzana", password: "a-long-password" }, open, prisma);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: to } });
    expect(user.role).toBe("ADMIN");
    expect(user.adminRole).toBe("FINANCE");
    expect(user.emailVerifiedAt).not.toBeNull();

    expect(await codeOf(acceptAdminInvite({ token, name: "Again", password: "a-long-password" }, open, prisma))).toBe(
      "INVITE_INVALID",
    );
    const audit = await prisma.auditLog.findMany({ where: { entityId: stored.id }, orderBy: { createdAt: "asc" } });
    expect(audit.map((row) => row.action)).toEqual(["ADMIN_INVITE_SENT", "ADMIN_INVITE_ACCEPTED"]);
  });

  it("refuses expired and cancelled links, and resending replaces the old link", async () => {
    const to = email("ops");
    const first = await sendAdminInvite(ownerId, { email: to, role: "OPERATIONS" }, open, prisma);
    const later = new Date(Date.now() + 4 * 24 * 3600_000);
    expect(await codeOf(acceptAdminInvite({ token: tokenOf(first.inviteUrl), name: "Late", password: "a-long-password" }, { ...open, now: later }, prisma))).toBe(
      "INVITE_INVALID",
    );

    const invite = await prisma.adminInvite.findFirstOrThrow({ where: { email: to } });
    const second = await resendAdminInvite(ownerId, invite.id, open, prisma);
    expect(await getInviteByToken(tokenOf(first.inviteUrl), {}, prisma)).toBeNull();
    expect((await getInviteByToken(tokenOf(second.inviteUrl), {}, prisma))?.state).toBe("PENDING");

    await revokeAdminInvite(ownerId, invite.id, {}, prisma);
    expect(await codeOf(acceptAdminInvite({ token: tokenOf(second.inviteUrl), name: "Gone", password: "a-long-password" }, open, prisma))).toBe(
      "INVITE_INVALID",
    );
    expect(await prisma.user.findUnique({ where: { email: to } })).toBeNull();
    expect((await listTeam({}, prisma)).invites.some((i) => i.id === invite.id)).toBe(false);
  });

  it("changes roles with a reason, but never your own and never the last Owner", async () => {
    const reason = "Moving to the money side of things";
    expect(await codeOf(changeAdminRole(ownerId, ownerId, { role: "SUPPORT", reason }, prisma))).toBe("OWN_ACCOUNT");
    expect(await codeOf(changeAdminRole(supportId, ownerId, { role: "SUPPORT", reason }, prisma))).toBe("FORBIDDEN");

    await changeAdminRole(ownerId, supportId, { role: "OWNER", reason }, prisma);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: supportId } })).adminRole).toBe("OWNER");

    // Two Owners now: one may step the other down, then the last one stays.
    await changeAdminRole(supportId, ownerId, { role: "FINANCE", reason }, prisma);
    expect(await codeOf(changeAdminRole(ownerId, supportId, { role: "SUPPORT", reason }, prisma))).toBe("FORBIDDEN");
    await changeAdminRole(supportId, ownerId, { role: "OWNER", reason }, prisma);

    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "ADMIN_ROLE_CHANGED", entityId: supportId } });
    expect(audit.metadata).toMatchObject({ from: "SUPPORT", to: "OWNER", reason });
  });

  it("removing an admin makes a plain account and ends their sessions", async () => {
    const leaverId = await seedAdmin("leaver", "OPERATIONS");
    const now = new Date();
    await removeAdmin(ownerId, leaverId, { reason: "Left the company this week" }, { now }, prisma);
    const leaver = await prisma.user.findUniqueOrThrow({ where: { id: leaverId } });
    expect(leaver.role).toBe("STUDENT");
    expect(leaver.adminRole).toBeNull();
    expect(leaver.sessionInvalidBefore?.getTime()).toBe(now.getTime());
    expect(await codeOf(removeAdmin(ownerId, leaverId, { reason: "Left the company this week" }, {}, prisma))).toBe("NOT_FOUND");
  });
});
