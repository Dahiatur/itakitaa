import { describe, expect, it } from "vitest";
import { chatChannelName, getChatAccess } from "@/lib/chat";

const now = new Date("2026-10-21T10:00:00.000Z");

describe("getChatAccess", () => {
  it("keeps a pending-payment chat open", () => {
    expect(
      getChatAccess(
        {
          status: "PENDING_PAYMENT",
          endAt: new Date("2026-10-22T10:00:00.000Z"),
        },
        now,
      ),
    ).toEqual({ readable: true, writable: true, closedAt: null });
  });

  it("makes a completed chat read-only with a seven-day window", () => {
    const access = getChatAccess(
      {
        status: "COMPLETED",
        endAt: new Date("2026-10-20T10:00:00.000Z"),
        completedAt: new Date("2026-10-20T11:00:00.000Z"),
      },
      now,
    );

    expect(access.writable).toBe(false);
    expect(access.readable).toBe(true);
    expect(access.closedAt?.toISOString()).toBe("2026-10-27T11:00:00.000Z");
  });

  it("closes a cancelled chat after seven days", () => {
    const access = getChatAccess(
      {
        status: "CANCELLED",
        endAt: new Date("2026-10-01T10:00:00.000Z"),
        cancelledAt: new Date("2026-10-01T09:00:00.000Z"),
      },
      now,
    );

    expect(access.readable).toBe(false);
    expect(access.writable).toBe(false);
  });

  it("uses the end time when a terminal timestamp is missing", () => {
    const access = getChatAccess(
      {
        status: "EXPIRED",
        endAt: new Date("2026-10-20T10:00:00.000Z"),
      },
      now,
    );

    expect(access.readable).toBe(true);
    expect(access.closedAt?.toISOString()).toBe("2026-10-27T10:00:00.000Z");
  });
});

describe("chatChannelName", () => {
  it("uses one private channel per booking", () => {
    expect(chatChannelName("abc123")).toBe("private-booking-abc123");
  });
});
