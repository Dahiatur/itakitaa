import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PHONE_CODE_MAX_ATTEMPTS } from "@/lib/phone-verification";
import {
  sendPhoneCode,
  verifyPhoneCode,
} from "@/server/services/phone-verification-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 8)}`;

describeWithDatabase("login codes by SMS", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });
  const userIds: string[] = [];
  const sent: { to: string; text: string }[] = [];
  const send = async (message: { to: string; text: string }) => {
    sent.push(message);
  };

  async function seedStudent(key: string) {
    const user = await prisma.user.create({
      data: {
        email: `otp-${key}-${suffix}@example.test`,
        passwordHash: "not-used-in-this-test",
        name: `OTP ${key} ${suffix}`,
        phone: "01712345678",
        role: "STUDENT",
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(user.id);
    return user;
  }

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("sends a code, refuses a wrong one, and verifies the right one", async () => {
    const user = await seedStudent("happy");
    const now = new Date();

    const result = await sendPhoneCode(user.id, {
      client: prisma,
      now,
      send,
      generate: () => "123456",
    });
    expect(result).toMatchObject({ sent: true, maskedPhone: "017••••5678" });
    expect(sent.at(-1)?.text).toContain("123456");

    await expect(
      verifyPhoneCode(user.id, "000000", { client: prisma, now }),
    ).rejects.toMatchObject({ code: "CODE_INCORRECT" });

    await expect(
      verifyPhoneCode(user.id, "123456", { client: prisma, now }),
    ).resolves.toEqual({ verified: true });

    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(saved.phoneVerifiedAt).not.toBeNull();

    // A later login sends a fresh code, even inside the resend cooldown
    // because the last code was used, and keeps the first confirmation time.
    const later = new Date(now.getTime() + 10_000);
    const again = await sendPhoneCode(user.id, {
      client: prisma,
      now: later,
      send,
      generate: () => "654321",
    });
    expect(again.sent).toBe(true);
    await expect(
      verifyPhoneCode(user.id, "123456", { client: prisma, now: later }),
    ).rejects.toMatchObject({ code: "CODE_INCORRECT" });
    await expect(
      verifyPhoneCode(user.id, "654321", { client: prisma, now: later }),
    ).resolves.toEqual({ verified: true });
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.phoneVerifiedAt).toEqual(saved.phoneVerifiedAt);
  });

  it("applies the cooldown and retires the older code", async () => {
    const user = await seedStudent("cooldown");
    const t0 = new Date();

    await sendPhoneCode(user.id, { client: prisma, now: t0, send, generate: () => "111111" });
    const cooled = await sendPhoneCode(user.id, {
      client: prisma,
      now: new Date(t0.getTime() + 10_000),
      send,
    });
    expect(cooled.cooldown).toBe(true);

    const t1 = new Date(t0.getTime() + 61_000);
    await sendPhoneCode(user.id, { client: prisma, now: t1, send, generate: () => "222222" });

    await expect(
      verifyPhoneCode(user.id, "111111", { client: prisma, now: t1 }),
    ).rejects.toMatchObject({ code: "CODE_INCORRECT" });
    await expect(
      verifyPhoneCode(user.id, "222222", { client: prisma, now: t1 }),
    ).resolves.toEqual({ verified: true });
  });

  it("expires codes and locks after too many wrong tries", async () => {
    const user = await seedStudent("locked");
    const t0 = new Date();
    await sendPhoneCode(user.id, { client: prisma, now: t0, send, generate: () => "333333" });

    for (let i = 0; i < PHONE_CODE_MAX_ATTEMPTS; i += 1) {
      await expect(
        verifyPhoneCode(user.id, "999999", { client: prisma, now: t0 }),
      ).rejects.toMatchObject({ code: "CODE_INCORRECT" });
    }
    await expect(
      verifyPhoneCode(user.id, "333333", { client: prisma, now: t0 }),
    ).rejects.toMatchObject({ code: "TOO_MANY_ATTEMPTS" });

    const later = new Date(t0.getTime() + 11 * 60_000);
    await sendPhoneCode(user.id, { client: prisma, now: later, send, generate: () => "444444" });
    await expect(
      verifyPhoneCode(user.id, "444444", {
        client: prisma,
        now: new Date(later.getTime() + 11 * 60_000),
      }),
    ).rejects.toMatchObject({ code: "CODE_EXPIRED" });
  });
});
