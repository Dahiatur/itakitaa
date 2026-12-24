import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as unknown }));
const user = vi.hoisted(() => ({ value: null as unknown }));

vi.mock("next-auth", () => ({ getServerSession: vi.fn(async () => session.value) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db", () => ({ prisma: { user: { findUnique: vi.fn(async () => user.value) } } }));
vi.mock("@/server/services/phone-verification-service", () => ({
  loginCodeRequired: vi.fn(async () => false),
}));

import { getCurrentUser } from "@/lib/current-user";
import { safeNextPath } from "@/lib/google-auth";

const changedAt = new Date("2026-12-24T10:00:00Z");

describe("signing out old sessions (D096)", () => {
  beforeEach(() => {
    user.value = {
      id: "u1",
      role: "STUDENT",
      isBanned: false,
      suspendedUntil: null,
      sessionInvalidBefore: changedAt,
    };
  });

  it("rejects a login from before the cutoff even after the token was re-issued", async () => {
    session.value = {
      user: { id: "u1" },
      authAt: changedAt.getTime() - 60_000,
      // NextAuth stamps a new `iat` each time the session is read.
      iat: changedAt.getTime() / 1000 + 3600,
    };
    expect(await getCurrentUser()).toBeNull();
  });

  it("accepts a login made after the cutoff", async () => {
    session.value = { user: { id: "u1" }, authAt: changedAt.getTime() + 1000 };
    expect(await getCurrentUser()).toMatchObject({ id: "u1" });
  });
});

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/bookings/abc?x=1#chat")).toBe("/bookings/abc?x=1#chat");
  });

  it.each(["//evil.test", "/\\evil.test", "/\t/evil.test", "/\n/evil.test", "https://evil.test", ""])(
    "refuses %j",
    (value) => {
      expect(safeNextPath(value)).toBe("/dashboard");
    },
  );
});
