import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const sentEmails: string[] = [];
vi.mock("@/lib/email/provider", () => ({
  sendEmail: vi.fn(async (email: { subject: string }) => {
    sentEmails.push(email.subject);
  }),
}));

import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { checkPasswordLogin } from "@/lib/auth";
import { ADMIN_CODE_MAX_FAILURES } from "@/lib/admin-session";
import { LOGIN_LOCK_FAILURES } from "@/lib/login-lock";
import { PHONE_CODE_MAX_ATTEMPTS, hashPhoneCode } from "@/lib/phone-verification";
import { checkAdminLoginCode, startFirstSetup } from "@/server/services/admin-two-factor-service";
import { requestPasswordReset } from "@/server/services/auth-service";
import { sendPhoneCode, verifyPhoneCode } from "@/server/services/phone-verification-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const codesOf = (results: PromiseSettledResult<unknown>[]) =>
  results.map((r) => (r.status === "rejected" ? (r.reason as { code?: string }).code : "ok"));

describeWithDatabase("D096 guessing and flooding limits", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  const userIds: string[] = [];
  const phone = `017${String(Date.now()).slice(-8)}`;

  async function seed(key: string, data: Record<string, unknown> = {}) {
    const user = await prisma.user.create({
      data: {
        email: `d096-${key}-${suffix}@example.test`,
        passwordHash: await bcrypt.hash("right-password", 4),
        name: `D096 ${key}`,
        role: "STUDENT",
        ...data,
      },
    });
    userIds.push(user.id);
    return user;
  }

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.phoneVerificationCode.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.passwordResetToken.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("locks under a burst of parallel wrong passwords and then checks none", async () => {
    const user = await seed("burst");
    await Promise.allSettled(
      Array.from({ length: LOGIN_LOCK_FAILURES * 3 }, () => checkPasswordLogin(user.email, "wrong")),
    );
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.lockedUntil!.getTime()).toBeGreaterThan(Date.now());

    // The right and a wrong password get the same answer while locked.
    for (const password of ["right-password", "wrong"]) {
      await expect(checkPasswordLogin(user.email, password)).rejects.toMatchObject({
        code: "ACCOUNT_LOCKED",
      });
    }
  });

  it("starts counting again after a quiet hour", async () => {
    const user = await seed("stale");
    await prisma.$executeRaw`UPDATE "User" SET "failedLoginCount" = 9, "updatedAt" = now() - interval '2 hours' WHERE "id" = ${user.id}`;
    expect(await checkPasswordLogin(user.email, "wrong")).toBeNull();
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after).toMatchObject({ failedLoginCount: 1, lockedUntil: null });
  });

  it("gives a text code no extra tries to parallel guesses", async () => {
    const user = await seed("otp", { phone: `018${phone.slice(3)}` });
    await prisma.phoneVerificationCode.create({
      data: {
        userId: user.id,
        phone: user.phone!,
        codeHash: hashPhoneCode(user.id, "123456"),
        expiresAt: new Date(Date.now() + 600_000),
      },
    });
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => verifyPhoneCode(user.id, "000000", { client: prisma })),
    );
    expect(codesOf(results).filter((c) => c === "CODE_INCORRECT")).toHaveLength(PHONE_CODE_MAX_ATTEMPTS);
  });

  it("sends one text when many are asked for at once, across accounts on one number", async () => {
    const a = await seed("sms-a", { phone });
    const b = await seed("sms-b", { phone });
    const send = vi.fn(async () => undefined);
    await Promise.allSettled(
      Array.from({ length: 10 }, () => sendPhoneCode(a.id, { client: prisma, send: send as never })),
    );
    expect(send).toHaveBeenCalledTimes(1);

    // Use up the number's day through the first account; the second gets none.
    for (let i = 1; i < 20; i += 1) {
      await sendPhoneCode(a.id, {
        client: prisma,
        send: send as never,
        now: new Date(Date.now() + i * 120_000),
      }).catch(() => undefined);
    }
    const sent = send.mock.calls.length;
    await expect(
      sendPhoneCode(b.id, { client: prisma, send: send as never, now: new Date(Date.now() + 3_600_000) }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
    expect(send.mock.calls.length).toBe(sent);
  });

  it("sends one password reset email a minute", async () => {
    const user = await seed("reset");
    sentEmails.length = 0;
    await requestPasswordReset(user.email);
    await requestPasswordReset(user.email);
    expect(sentEmails).toHaveLength(1);
  });
});

describeWithDatabase("D096 admin codes under parallel guessing", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl } } });
  let adminId = "";

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { entityId: adminId } });
    await prisma.user.deleteMany({ where: { id: adminId } });
    await prisma.$disconnect();
  });

  it("pauses after the limit and checks no more codes", async () => {
    const admin = await prisma.user.create({
      data: {
        email: `d096-admin-${suffix}@example.test`,
        passwordHash: "unused",
        name: "D096 admin",
        role: "ADMIN",
      },
    });
    adminId = admin.id;
    await startFirstSetup(adminId, prisma);
    const results = await Promise.allSettled(
      Array.from({ length: ADMIN_CODE_MAX_FAILURES * 3 }, () =>
        checkAdminLoginCode(adminId, { code: "000000" }, new Date(), prisma),
      ),
    );
    const codes = codesOf(results);
    expect(codes.filter((c) => c === "CODE_INCORRECT").length).toBeLessThan(ADMIN_CODE_MAX_FAILURES);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: adminId } });
    expect(after.totpLockedUntil!.getTime()).toBeGreaterThan(Date.now());
    expect(await prisma.auditLog.count({ where: { entityId: adminId, action: "ADMIN_2FA_PAUSED" } })).toBe(1);
  });
});
