import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const sentEmails: Array<{ to: string; subject: string }> = [];
vi.mock("@/lib/email/provider", () => ({
  sendEmail: vi.fn(async (email: { to: string; subject: string }) => {
    sentEmails.push({ to: email.to, subject: email.subject });
  }),
}));

import { PrismaClient } from "@prisma/client";
import { totpCode } from "@/lib/totp";
import { openSecret } from "@/server/secret-box";
import {
  checkAdminLoginCode,
  confirmPhoneChange,
  getTwoFactorStatus,
  regenerateRecoveryCodes,
  resetTwoFactorFor,
  startFirstSetup,
  startPhoneChange,
} from "@/server/services/admin-two-factor-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

describeWithDatabase("D080 admin two-factor login", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  const userIds: string[] = [];
  let ownerId = "";
  let backupId = "";
  // Codes advance a step at a time so each test uses a fresh, unused code.
  let clock = new Date("2026-12-22T08:00:00Z").getTime();
  const tick = () => new Date((clock += 30_000));

  async function seedAdmin(key: string) {
    const user = await prisma.user.create({
      data: {
        email: `d080-${key}-${suffix}@example.test`,
        passwordHash: "unused",
        name: `D080 ${key}`,
        role: "ADMIN",
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return user.id;
  }

  async function secretOf(userId: string, pending = false) {
    const row = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const sealed = pending ? row.totpPendingSecretEnc : row.totpSecretEnc;
    return openSecret(sealed ?? "") ?? "";
  }

  async function enable(userId: string): Promise<string[]> {
    const setup = await startFirstSetup(userId, prisma);
    const now = tick();
    await checkAdminLoginCode(userId, { code: totpCode(await secretOf(userId, true), now) }, now, prisma);
    return setup.recoveryCodes;
  }

  beforeAll(async () => {
    ownerId = await seedAdmin("owner");
    backupId = await seedAdmin("backup");
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { entityId: { in: userIds } } });
    await prisma.adminRecoveryCode.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("keeps the same secret on reload until setup is confirmed", async () => {
    const first = await startFirstSetup(ownerId, prisma);
    const again = await startFirstSetup(ownerId, prisma);
    expect(again.secret).toBe(first.secret);
    expect(again.recoveryCodes).not.toEqual(first.recoveryCodes);
    expect(first.qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    // The stored secret is encrypted.
    const row = await prisma.user.findUniqueOrThrow({ where: { id: ownerId } });
    expect(row.totpPendingSecretEnc).not.toContain(first.secret);
    expect((await getTwoFactorStatus(ownerId, prisma)).enabled).toBe(false);
  });

  it("turns on with the first code, audits and emails", async () => {
    const before = sentEmails.length;
    const setup = await startFirstSetup(ownerId, prisma);
    const now = tick();
    const result = await checkAdminLoginCode(ownerId, { code: totpCode(setup.secret, now) }, now, prisma);
    expect(result.method).toBe("setup");
    const status = await getTwoFactorStatus(ownerId, prisma);
    expect(status).toMatchObject({ enabled: true, recoveryCodesLeft: 10, phoneChangePending: false });
    expect(await prisma.auditLog.count({ where: { entityId: ownerId, action: "ADMIN_2FA_ENABLED" } })).toBe(1);
    expect(sentEmails.length).toBe(before + 1);
  });

  it("accepts a fresh code once and refuses a replay", async () => {
    const secret = await secretOf(ownerId);
    const now = tick();
    const code = totpCode(secret, now);
    await expect(checkAdminLoginCode(ownerId, { code }, now, prisma)).resolves.toMatchObject({ method: "code" });
    await expect(checkAdminLoginCode(ownerId, { code }, now, prisma)).rejects.toMatchObject({ code: "CODE_INCORRECT" });
  });

  it("pauses the code step after 5 wrong codes, even for a right one", async () => {
    await enable(backupId);
    const now = tick();
    for (let i = 0; i < 4; i += 1) {
      await expect(checkAdminLoginCode(backupId, { code: "000000" }, now, prisma)).rejects.toMatchObject({ code: "CODE_INCORRECT" });
    }
    await expect(checkAdminLoginCode(backupId, { code: "000000" }, now, prisma)).rejects.toMatchObject({ code: "TWO_FACTOR_PAUSED" });
    const later = tick();
    const right = totpCode(await secretOf(backupId), later);
    await expect(checkAdminLoginCode(backupId, { code: right }, later, prisma)).rejects.toMatchObject({ code: "TWO_FACTOR_PAUSED" });
    expect(await prisma.auditLog.count({ where: { entityId: backupId, action: "ADMIN_2FA_PAUSED" } })).toBe(1);
    // After 15 minutes it works again.
    const afterPause = new Date(clock += 16 * 60_000);
    const ok = totpCode(await secretOf(backupId), afterPause);
    await expect(checkAdminLoginCode(backupId, { code: ok }, afterPause, prisma)).resolves.toMatchObject({ method: "code" });
  });

  it("lets each recovery code in once", async () => {
    const codes = await prisma.adminRecoveryCode.count({ where: { userId: ownerId, usedAt: null } });
    expect(codes).toBe(10);
    // Make known codes to test with.
    const now = tick();
    const fresh = await regenerateRecoveryCodes(ownerId, totpCode(await secretOf(ownerId), now), now, prisma);
    const code = fresh.codes[0];
    const first = await checkAdminLoginCode(ownerId, { recoveryCode: code.toUpperCase() }, tick(), prisma);
    expect(first).toMatchObject({ method: "recovery", recoveryCodesLeft: 9 });
    await expect(checkAdminLoginCode(ownerId, { recoveryCode: code }, tick(), prisma)).rejects.toMatchObject({ code: "CODE_INCORRECT" });
    expect(await prisma.auditLog.count({ where: { entityId: ownerId, action: "ADMIN_2FA_RECOVERY_USED" } })).toBe(1);
  });

  it("moves to a new phone only after codes from both phones", async () => {
    const oldSecret = await secretOf(ownerId);
    let now = tick();
    const qr = await startPhoneChange(ownerId, totpCode(oldSecret, now), now, prisma);
    // Until confirmed, the old phone still works.
    now = tick();
    await expect(checkAdminLoginCode(ownerId, { code: totpCode(oldSecret, now) }, now, prisma)).resolves.toMatchObject({ method: "code" });
    now = tick();
    await confirmPhoneChange(ownerId, totpCode(qr.secret, now), now, prisma);
    now = tick();
    await expect(checkAdminLoginCode(ownerId, { code: totpCode(oldSecret, now) }, now, prisma)).rejects.toMatchObject({ code: "CODE_INCORRECT" });
    now = tick();
    await expect(checkAdminLoginCode(ownerId, { code: totpCode(qr.secret, now) }, now, prisma)).resolves.toMatchObject({ method: "code" });
  });

  it("lets another admin reset two-factor with their own code and a reason", async () => {
    await expect(
      resetTwoFactorFor(ownerId, ownerId, { code: "123456", reason: "Lost my own phone today." }, tick(), prisma),
    ).rejects.toMatchObject({ code: "OWN_ACCOUNT" });
    await expect(
      resetTwoFactorFor(ownerId, backupId, { code: "000000", reason: "Phone stolen, codes were on it." }, tick(), prisma),
    ).rejects.toMatchObject({ code: "CODE_INCORRECT" });

    const now = tick();
    const ownerCode = totpCode(await secretOf(ownerId), now);
    await resetTwoFactorFor(ownerId, backupId, { code: ownerCode, reason: "Phone stolen, codes were on it." }, now, prisma);

    const backup = await prisma.user.findUniqueOrThrow({ where: { id: backupId } });
    expect(backup.totpEnabledAt).toBeNull();
    expect(backup.totpSecretEnc).toBeNull();
    expect(backup.sessionInvalidBefore).not.toBeNull();
    expect(await prisma.adminRecoveryCode.count({ where: { userId: backupId, usedAt: null } })).toBe(0);
    const audit = await prisma.auditLog.findFirstOrThrow({ where: { entityId: backupId, action: "ADMIN_2FA_RESET" } });
    expect(audit.actorId).toBe(ownerId);
    expect(audit.metadata).toMatchObject({ reason: "Phone stolen, codes were on it." });
    // The backup admin sets up again at the next login.
    await enable(backupId);
    expect((await getTwoFactorStatus(backupId, prisma)).enabled).toBe(true);
  });

  it("refuses non-admins", async () => {
    const student = await prisma.user.create({
      data: { email: `d080-student-${suffix}@example.test`, passwordHash: "unused", name: "D080 student" },
    });
    userIds.push(student.id);
    await expect(startFirstSetup(student.id, prisma)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
