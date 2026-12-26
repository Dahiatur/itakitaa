import { beforeEach, describe, expect, it, vi } from "vitest";
import { TUTOR_REVIEW_CHECKS } from "@/lib/people";
import { tutorProfileApprovalSchema } from "@/lib/validation/tutor";
import { openBookingDispute } from "@/server/services/completion-service";
import { qualifyReferrals } from "@/server/services/referral-service";
import { rescheduleBooking, rescheduleCohort } from "@/server/services/reschedule-service";
import { approveTutor, saveTutorProfile } from "@/server/services/tutor-service";

vi.mock("@/lib/db", () => ({ prisma: {} }));

const now = new Date("2026-11-02T06:00:00.000Z");
const move = {
  date: "2026-11-05",
  startTime: "18:00",
  reason: "AGREED_CHANGE" as const,
  note: "Agreed a new time together.",
};

function rescheduleClient() {
  const busy = { startAt: new Date("2026-11-05T12:00:00Z"), endAt: new Date("2026-11-05T13:00:00Z") };
  const order: string[] = [];
  const tx = {
    $executeRaw: vi.fn(async () => order.push("lock")),
    $queryRaw: vi.fn(),
    // Another request took the time after the admin opened the page.
    booking: {
      findMany: vi.fn(async () => (order.push("check"), [busy])),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    cohort: { findMany: vi.fn().mockResolvedValue([]), update: vi.fn() },
    auditLog: { create: vi.fn() },
  };
  const row = {
    id: "x1",
    status: "CONFIRMED",
    cohortId: null,
    tutorId: "t1",
    startAt: now,
    durationMinutes: 60,
    student: {},
    tutor: { user: {} },
  };
  const client = {
    user: { findUnique: vi.fn().mockResolvedValue({ role: "ADMIN" }) },
    booking: { findUnique: vi.fn().mockResolvedValue(row), findMany: vi.fn().mockResolvedValue([]) },
    cohort: {
      findUnique: vi.fn().mockResolvedValue({ ...row, status: "OPEN" }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: (run: (t: typeof tx) => unknown) => run(tx),
  };
  return { tx, order, client: client as never };
}

describe.each([
  ["session", rescheduleBooking],
  ["class", rescheduleCohort],
])("moving a %s", (_name, run) => {
  it("checks the tutor's time under the tutor lock, before writing", async () => {
    const { tx, order, client } = rescheduleClient();
    await expect(run("a1", "x1", move, { now }, client)).rejects.toMatchObject({
      code: "TIME_CONFLICT",
    });
    expect(order).toEqual(["lock", "check"]);
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
    expect(tx.cohort.update).not.toHaveBeenCalled();
  });
});

describe("referral qualifying", () => {
  it("skips sessions with a refund owed or paid", async () => {
    const client = {
      referral: {
        findMany: vi.fn().mockResolvedValue([{ id: "r1", refereeId: "s1" }]),
      },
      booking: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    await qualifyReferrals({ now }, client as never);
    const none = { none: { kind: "SESSION", status: { not: "FAILED" } } };
    expect(client.booking.findFirst.mock.calls[0][0].where.refunds).toEqual(none);
    expect(
      client.referral.findMany.mock.calls[0][0].where.referee.bookingsAsStudent.some.refunds,
    ).toEqual(none);
  });
});

const read = new Date("2026-11-01T00:00:00.000Z");
const checks = TUTOR_REVIEW_CHECKS.map((c) => c.key);

describe("approving a tutor", () => {
  const profile = {
    id: "t1",
    status: "PENDING_REVIEW",
    updatedAt: read,
    bio: "I teach calculus patiently, with worked examples and weekly practice sets.",
    hourlyRate: 300,
    courses: [{ courseName: "Calculus" }],
    demoVideoKey: "v",
    meetLink: "https://meet.google.com/abc-defg-hij",
    user: { avatarKey: "p", email: "t@du.ac.bd", emailVerifiedAt: now, name: "T" },
  };
  const tx = {
    tutorProfile: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
  };
  const client = {
    tutorProfile: { findUnique: vi.fn().mockResolvedValue(profile) },
    $transaction: (run: (t: typeof tx) => unknown) => run(tx),
  } as never;
  beforeEach(() => tx.tutorProfile.updateMany.mockClear());

  it("requires the version that was read", () => {
    expect(tutorProfileApprovalSchema.safeParse({ checks }).success).toBe(false);
  });

  it("refuses an older version", async () => {
    await expect(
      approveTutor("a1", "t1", client, { checks, version: "2026-10-01T00:00:00.000Z" }),
    ).rejects.toMatchObject({ code: "STATUS_CHANGED" });
    expect(tx.tutorProfile.updateMany).not.toHaveBeenCalled();
  });

  it("only writes over the version that was read", async () => {
    await expect(
      approveTutor("a1", "t1", client, { checks, version: read.toISOString() }),
    ).rejects.toMatchObject({ code: "STATUS_CHANGED" });
    expect(tx.tutorProfile.updateMany.mock.calls[0][0].where.updatedAt).toEqual(read);
  });
});

describe("saving a tutor profile", () => {
  it("rechecks the status under a row lock", async () => {
    const tx = {
      $queryRaw: vi.fn(),
      tutorProfile: {
        findUnique: vi.fn().mockResolvedValue({ status: "PENDING_REVIEW" }),
        upsert: vi.fn(),
      },
      user: { update: vi.fn() },
    };
    const client = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          role: "TUTOR",
          name: "T",
          tutorProfile: { id: "t1", status: "DRAFT" },
        }),
      },
      $transaction: (run: (t: typeof tx) => unknown) => run(tx),
    };
    await expect(saveTutorProfile("u1", {} as never, client as never)).rejects.toMatchObject({
      code: "PROFILE_LOCKED",
    });
    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});

describe("raising a concern", () => {
  it("does not promise to hide who raised it", async () => {
    const tx = {
      $queryRaw: vi.fn(),
      booking: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      payout: { updateMany: vi.fn() },
      dispute: { findUnique: vi.fn(), create: vi.fn().mockResolvedValue({ id: "d1" }) },
      auditLog: { create: vi.fn() },
    };
    const client = {
      user: { findUnique: vi.fn().mockResolvedValue({ id: "s1", role: "STUDENT" }) },
      booking: {
        findFirst: vi.fn().mockResolvedValue({
          id: "b1",
          code: "ITK-1",
          status: "CONFIRMED",
          studentId: "s1",
          startAt: new Date("2026-11-02T04:00:00Z"),
          endAt: new Date("2026-11-02T05:00:00Z"),
          tutor: { userId: "u1", user: { id: "u1", name: "T", email: "t@example.test" } },
          student: { id: "s1", name: "S", email: "s@example.test" },
        }),
      },
      $transaction: (run: (t: typeof tx) => unknown) => run(tx),
    };
    const result = await openBookingDispute(
      "s1",
      "b1",
      { reason: "OTHER", details: "Something went wrong here." } as never,
      { now },
      client as never,
    );
    expect(result.message).not.toMatch(/who raised/i);
  });
});
