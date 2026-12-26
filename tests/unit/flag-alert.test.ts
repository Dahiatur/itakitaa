import { Prisma } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sendFlagAdminAlert } from "@/lib/email/safety-emails";
import type { DbClient } from "@/lib/email/tracked";

vi.mock("@/lib/email/provider", () => ({ sendEmail: vi.fn() }));

describe("chat flag alert throttle", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses one dedupe key per booking, sender and hour", async () => {
    vi.stubEnv("ADMIN_EMAIL", "admin@example.test");
    const keys = new Set<string>();
    const client = {
      emailLog: {
        create: async ({ data }: { data: { dedupeKey: string } }) => {
          if (keys.has(data.dedupeKey)) throw new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "test" });
          keys.add(data.dedupeKey);
          return { id: data.dedupeKey };
        },
        update: async () => ({}),
      },
    } as unknown as DbClient;
    const alert = (messageId: string, senderId: string, time: string) =>
      sendFlagAdminAlert({
        messageId,
        senderId,
        now: new Date(time),
        bookingId: "b1",
        bookingCode: "ITK-1",
        senderName: "Test",
        flagSummary: "phone number",
        client,
      });

    expect(await alert("m1", "u1", "2026-12-26T07:01:00Z")).toBe("sent");
    expect(await alert("m2", "u1", "2026-12-26T07:59:00Z")).toBe("duplicate");
    expect(await alert("m3", "u2", "2026-12-26T07:59:00Z")).toBe("sent");
    expect(await alert("m4", "u1", "2026-12-26T08:00:00Z")).toBe("sent");
  });
});
