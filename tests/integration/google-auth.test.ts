import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  completeGoogleSignup,
  resolveGoogleSignIn,
} from "@/server/services/google-auth-service";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

describeWithDatabase("Continue with Google", () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: testDatabaseUrl } },
  });
  const emails: string[] = [];

  function email(key: string) {
    const value = `google-${key}-${suffix}@example.test`;
    emails.push(value);
    return value;
  }

  async function seedUser(key: string, data: { emailVerifiedAt?: Date | null; googleId?: string } = {}) {
    return prisma.user.create({
      data: {
        email: email(key),
        passwordHash: "squatter-password-hash",
        name: `Google ${key}`,
        phone: "01712345678",
        role: "STUDENT",
        emailVerifiedAt: data.emailVerifiedAt === undefined ? new Date() : data.emailVerifiedAt,
        googleId: data.googleId ?? null,
      },
    });
  }

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.$disconnect();
  });

  it("links a verified account by email and keeps its password", async () => {
    const user = await seedUser("verified");
    const result = await resolveGoogleSignIn(
      { sub: `sub-verified-${suffix}`, email: user.email, emailVerified: true, name: "G" },
      { client: prisma },
    );
    expect(result).toEqual({ ok: true, userId: user.id });

    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.googleId).toBe(`sub-verified-${suffix}`);
    expect(after.passwordHash).toBe("squatter-password-hash");
    expect(after.sessionInvalidBefore).toBeNull();

    const again = await resolveGoogleSignIn(
      { sub: `sub-verified-${suffix}`, email: user.email, emailVerified: true, name: "G" },
      { client: prisma },
    );
    expect(again).toEqual({ ok: true, userId: user.id });
  });

  it("claims an unverified account and locks out the old password and sessions", async () => {
    const user = await seedUser("unverified", { emailVerifiedAt: null });
    const now = new Date();
    const result = await resolveGoogleSignIn(
      { sub: `sub-unverified-${suffix}`, email: user.email, emailVerified: true, name: "G" },
      { client: prisma, now },
    );
    expect(result).toEqual({ ok: true, userId: user.id });

    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.emailVerifiedAt).not.toBeNull();
    expect(after.passwordHash).not.toBe("squatter-password-hash");
    expect(after.sessionInvalidBefore).not.toBeNull();
  });

  it("refuses an email already linked to another Google account", async () => {
    const user = await seedUser("taken", { googleId: `sub-other-${suffix}` });
    const result = await resolveGoogleSignIn(
      { sub: `sub-new-${suffix}`, email: user.email, emailVerified: true, name: "G" },
      { client: prisma },
    );
    expect(result).toEqual({ ok: false, reason: "GoogleMismatch" });
  });

  it("creates a verified account when a new person finishes signing up", async () => {
    const identity = { sub: `sub-fresh-${suffix}`, email: email("fresh") };
    const first = await resolveGoogleSignIn(
      { ...identity, emailVerified: true, name: "Fresh" },
      { client: prisma },
    );
    expect(first).toEqual({ ok: true, userId: null });

    const created = await completeGoogleSignup(
      identity,
      { role: "STUDENT", name: "Fresh Student", phone: "01812345678" },
      { client: prisma },
    );
    const user = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
    expect(user.googleId).toBe(identity.sub);
    expect(user.emailVerifiedAt).not.toBeNull();
    expect(user.role).toBe("STUDENT");

    await expect(
      completeGoogleSignup(
        identity,
        { role: "STUDENT", name: "Twice", phone: "01812345678" },
        { client: prisma },
      ),
    ).rejects.toMatchObject({ code: "EMAIL_IN_USE" });
  });
});
