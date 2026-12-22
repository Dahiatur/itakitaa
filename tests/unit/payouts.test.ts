import { describe, expect, it } from "vitest";
import {
  changeHoldEndsAt,
  groupPayoutsByTutor,
  latestWeeklyCutoff,
  maskBkashNumber,
  nextPayoutDay,
  normalizeBkashNumber,
  payoutHoldReason,
  type PayoutHoldInput,
} from "@/lib/payouts";
import { csvCell, toCsv } from "@/lib/csv";
import { payNowSchema, payoutNumberSchema, markTransferSentSchema } from "@/lib/validation/payout";
import { bucketStart, parseFinanceRange } from "@/server/services/finance-service";

describe("weekly payout cut-off (D081)", () => {
  it("is the start of the latest Sunday in Dhaka", () => {
    // Thursday 24 Dec 2026, 15:00 Dhaka → Sunday 20 Dec 00:00 Dhaka (19 Dec 18:00 UTC).
    expect(latestWeeklyCutoff(new Date("2026-12-24T09:00:00Z")).toISOString()).toBe(
      "2026-12-19T18:00:00.000Z",
    );
  });

  it("moves to the new Sunday as soon as Saturday ends in Dhaka", () => {
    // Saturday 26 Dec, 23:59 Dhaka is still last week.
    expect(latestWeeklyCutoff(new Date("2026-12-26T17:59:00Z")).toISOString()).toBe(
      "2026-12-19T18:00:00.000Z",
    );
    // Sunday 27 Dec, 00:01 Dhaka (still Saturday in UTC) is the new week.
    expect(latestWeeklyCutoff(new Date("2026-12-26T18:01:00Z")).toISOString()).toBe(
      "2026-12-26T18:00:00.000Z",
    );
  });

  it("puts the next payout on the coming Sunday", () => {
    expect(nextPayoutDay(new Date("2026-12-24T09:00:00Z")).toISOString()).toBe(
      "2026-12-26T18:00:00.000Z",
    );
  });
});

describe("payout holds (D081)", () => {
  const now = new Date("2026-12-24T09:00:00Z");
  const base: PayoutHoldInput = {
    tutor: {
      status: "APPROVED",
      payoutNumber: "01712345678",
      payoutConfirmedAt: new Date("2026-12-01T00:00:00Z"),
      payoutChangedAt: null,
    },
    user: { isBanned: false, suspendedUntil: null, fraudWatchAt: null },
    disputeOpen: false,
  };

  it("lets a confirmed, settled number through", () => {
    expect(payoutHoldReason(base, now)).toBeNull();
  });

  it("holds without a confirmed number", () => {
    expect(
      payoutHoldReason({ ...base, tutor: { ...base.tutor, payoutConfirmedAt: null } }, now),
    ).toBe("NO_NUMBER");
    expect(
      payoutHoldReason({ ...base, tutor: { ...base.tutor, payoutNumber: null } }, now),
    ).toBe("NO_NUMBER");
  });

  it("holds for 72 hours after a number change, then releases", () => {
    const changedAt = new Date(now.getTime() - 71 * 3_600_000);
    const input = { ...base, tutor: { ...base.tutor, payoutChangedAt: changedAt } };
    expect(payoutHoldReason(input, now)).toBe("NUMBER_CHANGED");
    expect(payoutHoldReason(input, changeHoldEndsAt(changedAt))).toBeNull();
  });

  it("holds disputes, paused tutors, restricted accounts and fraud watch", () => {
    expect(payoutHoldReason({ ...base, disputeOpen: true }, now)).toBe("DISPUTE_OPEN");
    expect(payoutHoldReason({ ...base, tutor: { ...base.tutor, status: "SUSPENDED" } }, now)).toBe(
      "TUTOR_PAUSED",
    );
    expect(payoutHoldReason({ ...base, user: { ...base.user, isBanned: true } }, now)).toBe(
      "ACCOUNT_RESTRICTED",
    );
    expect(
      payoutHoldReason(
        { ...base, user: { ...base.user, suspendedUntil: new Date(now.getTime() + 1000) } },
        now,
      ),
    ).toBe("ACCOUNT_RESTRICTED");
    expect(
      payoutHoldReason(
        { ...base, user: { ...base.user, suspendedUntil: new Date(now.getTime() - 1000) } },
        now,
      ),
    ).toBeNull();
    expect(payoutHoldReason({ ...base, user: { ...base.user, fraudWatchAt: now } }, now)).toBe(
      "FRAUD_WATCH",
    );
  });
});

describe("grouping payouts into one send per tutor", () => {
  it("totals each tutor's payouts, largest first", () => {
    const drafts = groupPayoutsByTutor([
      { id: "p1", tutorId: "a", amount: 200 },
      { id: "p2", tutorId: "b", amount: 500 },
      { id: "p3", tutorId: "a", amount: 340 },
    ]);
    expect(drafts).toEqual([
      { tutorId: "a", amount: 540, payoutIds: ["p1", "p3"] },
      { tutorId: "b", amount: 500, payoutIds: ["p2"] },
    ]);
  });
});

describe("bKash payout number input", () => {
  it("normalizes +880 and spaces, refuses non-mobile numbers", () => {
    expect(normalizeBkashNumber("+880 1712-345678")).toBe("01712345678");
    expect(normalizeBkashNumber("8801912345678")).toBe("01912345678");
    expect(normalizeBkashNumber("01212345678")).toBeNull();
    expect(normalizeBkashNumber("0171234567")).toBeNull();
    expect(maskBkashNumber("01712345678")).toBe("017•••••678");
  });

  it("needs the number twice and a personal account", () => {
    const ok = payoutNumberSchema.safeParse({
      number: "01712345678",
      confirmNumber: "+8801712345678",
      accountName: "Rafiq Islam",
      personalAccount: true,
    });
    expect(ok.success).toBe(true);
    expect(
      payoutNumberSchema.safeParse({
        number: "01712345678",
        confirmNumber: "01712345679",
        accountName: "Rafiq Islam",
        personalAccount: true,
      }).success,
    ).toBe(false);
    expect(
      payoutNumberSchema.safeParse({
        number: "01712345678",
        confirmNumber: "01712345678",
        accountName: "Rafiq Islam",
        personalAccount: false,
      }).success,
    ).toBe(false);
  });

  it("needs a reason to pay outside the batch, and cleans TrxIDs", () => {
    expect(payNowSchema.safeParse({ trxId: "bkh 123 abc", reason: "" }).success).toBe(false);
    const parsed = markTransferSentSchema.parse({ trxId: " bkh8x2 q9l1 ", amount: 500 });
    expect(parsed.trxId).toBe("BKH8X2Q9L1");
  });
});

describe("CSV downloads", () => {
  it("quotes commas and quotes, and defuses spreadsheet formulas", () => {
    expect(csvCell('Rafiq "R" Islam, Dhaka')).toBe('"Rafiq ""R"" Islam, Dhaka"');
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+8801712345678")).toBe("'+8801712345678");
    expect(csvCell(-200)).toBe("-200");
    expect(csvCell(null)).toBe("");
  });

  it("starts with a byte-order mark and uses CRLF", () => {
    expect(toCsv(["A", "B"], [[1, "x"]])).toBe("\uFEFFA,B\r\n1,x\r\n");
  });
});

describe("Finance date range", () => {
  const now = new Date("2026-12-24T09:00:00Z");

  it("defaults to the last 8 weeks, ending today in Dhaka", () => {
    const range = parseFinanceRange({}, now);
    expect(range.grouping).toBe("week");
    expect(range.to.toISOString()).toBe("2026-12-24T18:00:00.000Z");
    expect(range.from.toISOString()).toBe("2026-10-31T18:00:00.000Z");
  });

  it("reads from/to as Dhaka days, with to inclusive", () => {
    const range = parseFinanceRange({ from: "2026-12-01", to: "2026-12-31", group: "month" }, now);
    expect(range.from.toISOString()).toBe("2026-11-30T18:00:00.000Z");
    expect(range.to.toISOString()).toBe("2026-12-31T18:00:00.000Z");
  });

  it("buckets weeks from Sunday and months from the 1st, in Dhaka", () => {
    expect(bucketStart(new Date("2026-12-24T09:00:00Z"), "week").toISOString()).toBe(
      "2026-12-19T18:00:00.000Z",
    );
    expect(bucketStart(new Date("2026-11-30T19:00:00Z"), "month").toISOString()).toBe(
      "2026-11-30T18:00:00.000Z",
    );
  });
});
