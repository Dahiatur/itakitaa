import { describe, expect, it } from "vitest";
import {
  TUTOR_REVIEW_CHECKS,
  TUTOR_REVIEW_CHECK_KEYS,
  buildUserTimeline,
  hasOpenSafetyWork,
  missingReviewChecks,
  parseTutorView,
  parseUserListFilters,
  safetyCaseScore,
  type SafetyCaseCounts,
  type TimelineSource,
} from "@/lib/people";

describe("tutor review checks (D063)", () => {
  it("lists every check until it is ticked", () => {
    expect(missingReviewChecks([])).toHaveLength(TUTOR_REVIEW_CHECKS.length);
    expect(missingReviewChecks(["demo"])).not.toContain("Demo video watched");
    expect(missingReviewChecks(TUTOR_REVIEW_CHECK_KEYS)).toEqual([]);
  });

  it("ignores keys that aren't checks", () => {
    expect(missingReviewChecks(["nope", "identity"])).toHaveLength(TUTOR_REVIEW_CHECKS.length - 1);
  });
});

describe("parseUserListFilters", () => {
  it("keeps only known values", () => {
    const f = parseUserListFilters({
      q: "  rafi ",
      role: "TUTOR",
      status: "fraud",
      phone: "unverified",
      from: "2026-12-01",
      to: "not-a-date",
      page: "3",
    });
    expect(f).toMatchObject({
      q: "rafi",
      role: "TUTOR",
      status: "fraud",
      phone: "unverified",
      from: "2026-12-01",
      to: null,
      page: 3,
    });
  });

  it("falls back to defaults for junk", () => {
    const f = parseUserListFilters({ role: "OWNER", status: "deleted", page: "-2" });
    expect(f.role).toBeNull();
    expect(f.status).toBeNull();
    expect(f.page).toBe(1);
  });
});

describe("parseTutorView", () => {
  it("defaults to the review queue", () => {
    expect(parseTutorView(undefined)).toBe("waiting");
    expect(parseTutorView("paused")).toBe("paused");
    expect(parseTutorView("toString")).toBe("waiting");
  });
});

const empty: TimelineSource = {
  createdAt: new Date("2026-12-01T04:00:00Z"),
  emailVerifiedAt: null,
  phoneVerifiedAt: null,
  bookings: [],
  reportsMade: [],
  reportsAgainst: [],
  flags: [],
  strikes: [],
  reviews: [],
  notes: [],
  audit: [],
};

describe("buildUserTimeline", () => {
  it("puts everything in one list, newest first", () => {
    const events = buildUserTimeline({
      ...empty,
      emailVerifiedAt: new Date("2026-12-01T05:00:00Z"),
      bookings: [
        {
          id: "b1",
          code: "ITK-1",
          courseName: "Physics",
          createdAt: new Date("2026-12-02T04:00:00Z"),
          withName: "Tania",
          asTutor: false,
          payment: {
            status: "HELD",
            amountDue: 850,
            submittedAt: new Date("2026-12-02T05:00:00Z"),
            confirmedAt: new Date("2026-12-02T06:00:00Z"),
          },
          refunds: [{ amount: 850, status: "PENDING", createdAt: new Date("2026-12-03T04:00:00Z"), processedAt: null }],
        },
      ],
      notes: [{ id: "n1", body: "Called him", createdAt: new Date("2026-12-04T04:00:00Z"), authorName: "Farhan" }],
    });
    expect(events.map((e) => e.title)).toEqual([
      "Note by Farhan",
      "Refund due, ৳850",
      "Payment confirmed, ৳850",
      "Payment sent, ৳850",
      "Booked Tania",
      "Email verified",
      "Signed up",
    ]);
    expect(events[1].href).toBe("/admin/bookings/b1");
  });

  it("doesn't repeat audit rows that already have a richer event", () => {
    const events = buildUserTimeline({
      ...empty,
      strikes: [{ id: "s1", type: "WARNING", reason: "Shared a phone number", createdAt: new Date("2026-12-02T00:00:00Z") }],
      audit: [
        { id: "a1", action: "STRIKE_ISSUED", createdAt: new Date("2026-12-02T00:00:00Z"), actorName: "Farhan" },
        { id: "a2", action: "USER_SUSPENDED", createdAt: new Date("2026-12-03T00:00:00Z"), actorName: "Farhan" },
        { id: "a3", action: "FRAUD_WATCH_RAISED", createdAt: new Date("2026-12-04T00:00:00Z"), actorName: null },
      ],
    });
    expect(events.map((e) => e.title)).toEqual([
      "Fraud watch raised",
      "User suspended",
      "Strike: Warning",
      "Signed up",
    ]);
    expect(events[0].detail).toBe("automatic");
  });

  it("caps the list", () => {
    const strikes = Array.from({ length: 100 }, (_, i) => ({
      id: `s${i}`,
      type: "OTHER",
      reason: "x",
      createdAt: new Date(Date.UTC(2026, 11, 1, 0, i)),
    }));
    expect(buildUserTimeline({ ...empty, strikes }, 10)).toHaveLength(10);
  });
});

describe("safety inbox order", () => {
  const base: SafetyCaseCounts = {
    openFlags: 0,
    recentFlags: 0,
    openReports: 0,
    lowRatings: 0,
    activeStrikes: 0,
    fraudWatch: false,
  };

  it("puts fraud watch first, then repeat flaggers, then reports", () => {
    const watch = safetyCaseScore({ ...base, fraudWatch: true });
    const repeat = safetyCaseScore({ ...base, openFlags: 1, recentFlags: 3 });
    const reports = safetyCaseScore({ ...base, openReports: 5, lowRatings: 5, openFlags: 5 });
    const oneFlag = safetyCaseScore({ ...base, openFlags: 1, recentFlags: 1 });
    expect(watch).toBeGreaterThan(repeat);
    expect(repeat).toBeGreaterThan(reports);
    expect(reports).toBeGreaterThan(oneFlag);
  });

  it("knows when there's nothing open", () => {
    expect(hasOpenSafetyWork({ ...base, activeStrikes: 3 })).toBe(false);
    expect(hasOpenSafetyWork({ ...base, lowRatings: 1 })).toBe(true);
  });
});
