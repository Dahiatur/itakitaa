import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const model = () => ({
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
    count: vi.fn(),
  });
  return {
    user: model(),
    adminInvite: model(),
    auditLog: model(),
    passwordResetToken: model(),
    emailVerificationToken: model(),
    adminRecoveryCode: model(),
    $executeRaw: vi.fn(),
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  };
});
const sendReset = vi.hoisted(() => vi.fn());
const sendVerify = vi.hoisted(() => vi.fn());
const checkCode = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/email/auth-emails", () => ({
  sendPasswordResetEmail: sendReset,
  sendVerificationEmail: sendVerify,
  sendAccountLockedEmail: vi.fn(),
}));
vi.mock("@/lib/email/team-emails", () => ({ sendAdminInviteEmail: vi.fn() }));
vi.mock("@/server/services/admin-two-factor-service", () => ({ checkAdminLoginCode: checkCode }));

import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { authOptions } from "@/lib/auth";
import {
  acceptAdminInvite,
  changeAdminRole,
  removeAdmin,
  resendAdminInvite,
} from "@/server/services/admin-team-service";
import {
  changePassword,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
} from "@/server/services/auth-service";
import { resolveGoogleSignIn } from "@/server/services/google-auth-service";

const client = db as unknown as PrismaClient;
const later = new Date(Date.now() + 3_600_000);
const owner = { id: "o1", name: "Owner", role: "ADMIN", adminRole: "OWNER" };
const invite = {
  id: "i1",
  email: "a@example.test",
  adminRole: "SUPPORT",
  invitedById: "o2",
  expiresAt: later,
  acceptedAt: null,
  revokedAt: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (arg) => (typeof arg === "function" ? arg(db) : Promise.all(arg)));
  db.adminInvite.updateMany.mockResolvedValue({ count: 1 });
  db.user.updateMany.mockResolvedValue({ count: 1 });
});

describe("admin invites follow the inviter", () => {
  const revokeCall = { where: { invitedById: "o2", acceptedAt: null, revokedAt: null }, data: { revokedAt: expect.any(Date) } };

  beforeEach(() => {
    db.$queryRaw.mockResolvedValue([{ id: "o1" }, { id: "o2" }]);
    db.user.findUnique.mockResolvedValue({ ...owner, id: "o2" });
  });

  it("revokes pending invites when an Owner is removed", async () => {
    await removeAdmin("o1", "o2", { reason: "left" }, {}, client);
    expect(db.adminInvite.updateMany).toHaveBeenCalledWith(revokeCall);
  });

  it("revokes pending invites when an Owner is demoted", async () => {
    await changeAdminRole("o1", "o2", { role: "SUPPORT", reason: "move" }, client);
    expect(db.adminInvite.updateMany).toHaveBeenCalledWith(revokeCall);
  });

  it("refuses an invite whose inviter is no longer an Owner", async () => {
    db.adminInvite.findUnique.mockResolvedValue(invite);
    db.user.findUnique.mockResolvedValue({ role: "ADMIN", adminRole: "SUPPORT" });
    await expect(
      acceptAdminInvite({ token: "t", name: "A", password: "a-long-password" }, { invitesOpen: true }, client),
    ).rejects.toMatchObject({ code: "INVITE_INVALID" });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("makes the resender the inviter", async () => {
    db.user.findUnique.mockResolvedValue(owner);
    db.adminInvite.findUnique.mockResolvedValue(invite);
    await resendAdminInvite("o1", "i1", { invitesOpen: true }, client);
    expect(db.adminInvite.updateMany.mock.calls[0]![0].data.invitedById).toBe("o1");
  });
});

describe("unconfirmed two-factor setup", () => {
  const pendingCodes = { where: { userId: "u1", usedAt: null, user: { totpEnabledAt: null } } };

  it("is dropped on password reset", async () => {
    db.passwordResetToken.findUnique.mockResolvedValue({ id: "t", userId: "u1", usedAt: null, expiresAt: later });
    await resetPasswordWithToken("t", "a-new-password");
    expect(db.user.update.mock.calls[0]![0].data.totpPendingSecretEnc).toBeNull();
    expect(db.adminRecoveryCode.deleteMany).toHaveBeenCalledWith(pendingCodes);
  });

  it("is dropped on password change", async () => {
    db.user.findUnique.mockResolvedValue({ passwordHash: await bcrypt.hash("old-password", 4) });
    await changePassword("u1", "old-password", "a-new-password");
    expect(db.user.update.mock.calls[0]![0].data.totpPendingSecretEnc).toBeNull();
    expect(db.adminRecoveryCode.deleteMany).toHaveBeenCalledWith(pendingCodes);
  });

  it("is dropped, with the phone proof, when Google claims an unverified account", async () => {
    db.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: "u1",
      googleId: null,
      emailVerifiedAt: null,
      isBanned: false,
      suspendedUntil: null,
    });
    await resolveGoogleSignIn({ sub: "g", email: "a@example.test", emailVerified: true, name: "A" }, { client });
    const { data } = db.user.updateMany.mock.calls[0]![0];
    expect(data).toMatchObject({ totpPendingSecretEnc: null, phoneVerifiedAt: null });
    expect(data).not.toHaveProperty("phone");
    expect(db.adminRecoveryCode.deleteMany).toHaveBeenCalledWith(pendingCodes);
  });
});

describe("admin code step", () => {
  const submit = () =>
    authOptions.callbacks!.jwt!({
      token: { uid: "u1", role: "ADMIN", authAt: Date.now() - 60_000 },
      trigger: "update",
      session: { action: "verifyAdminCode", code: "123456" },
    } as never);

  it.each([
    ["revoked", { isBanned: false, sessionInvalidBefore: new Date() }],
    ["banned", { isBanned: true, sessionInvalidBefore: null }],
  ])("refuses a %s account", async (_name, user) => {
    db.user.findUnique.mockResolvedValue(user);
    expect(await submit()).toMatchObject({ updateError: "ADMIN_SESSION_ENDED" });
    expect(checkCode).not.toHaveBeenCalled();
  });

  it("accepts a live session", async () => {
    db.user.findUnique.mockResolvedValue({ isBanned: false, sessionInvalidBefore: null });
    checkCode.mockResolvedValue({ method: "code" });
    expect(await submit()).toHaveProperty("adminVerifiedAt");
  });
});

describe("email cooldowns", () => {
  const user = { id: "u1", email: "a@example.test", name: "A", emailVerifiedAt: null };

  beforeEach(() => db.user.findUnique.mockResolvedValue(user));

  it("locks the account before checking the reset cooldown", async () => {
    db.passwordResetToken.count.mockResolvedValue(1);
    await requestPasswordReset(user.email);
    expect(db.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      db.passwordResetToken.count.mock.invocationCallOrder[0]!,
    );
    expect(db.passwordResetToken.create).not.toHaveBeenCalled();
    expect(sendReset).not.toHaveBeenCalled();
  });

  it("sends a reset link outside the cooldown", async () => {
    db.passwordResetToken.count.mockResolvedValue(0);
    await requestPasswordReset(user.email);
    expect(sendReset).toHaveBeenCalledTimes(1);
  });

  it("sends no verification email when another request claimed the send", async () => {
    db.user.updateMany.mockResolvedValue({ count: 0 });
    expect(await resendVerificationEmail(user.email)).toEqual({ sent: false, cooldown: true });
    expect(sendVerify).not.toHaveBeenCalled();
  });
});
