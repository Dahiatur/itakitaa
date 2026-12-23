import { describe, expect, it } from "vitest";
import { DISPUTE_TEMPLATES } from "@/config/dispute-templates";
import {
  compareDisputeClocks,
  disputeClock,
  suggestDisputeTemplate,
  templateAmounts,
  validateDisputeSplit,
} from "@/lib/disputes";
import { assessAttendance, noShowNeedsReason } from "@/lib/no-show";
import { groupRefundsForSending } from "@/lib/refund-queue";

const startAt = new Date("2026-12-12T13:00:00.000Z");
const endAt = new Date("2026-12-12T14:00:00.000Z");
const after = new Date("2026-12-12T15:00:00.000Z");
const min = (m: number) => new Date(startAt.getTime() + m * 60_000);

function assess(
  joinLogs: { role: "STUDENT" | "TUTOR"; clickedAt: Date }[],
  now = after,
  messages: { role: "STUDENT" | "TUTOR"; createdAt: Date }[] = [],
) {
  return assessAttendance({ startAt, endAt, now, joinLogs, messages });
}

describe("guided no-show decision", () => {
  it("suggests a student no-show when only the tutor joined", () => {
    const a = assess([{ role: "TUTOR", clickedAt: min(-5) }]);
    expect(a.verdict).toBe("STUDENT_ABSENT");
    expect(a.suggestedParty).toBe("STUDENT");
  });

  it("suggests a tutor no-show when only the student joined", () => {
    const a = assess([{ role: "STUDENT", clickedAt: min(2) }]);
    expect(a.verdict).toBe("TUTOR_ABSENT");
    expect(a.suggestedParty).toBe("TUTOR");
  });

  it("makes no suggestion when both joined or nobody did", () => {
    expect(
      assess([
        { role: "STUDENT", clickedAt: min(0) },
        { role: "TUTOR", clickedAt: min(1) },
      ]).suggestedParty,
    ).toBeNull();
    expect(assess([]).verdict).toBe("NO_EVIDENCE");
  });

  it("ignores clicks outside the session window", () => {
    const a = assess([
      { role: "TUTOR", clickedAt: min(-16) },
      { role: "TUTOR", clickedAt: min(61) },
      { role: "STUDENT", clickedAt: min(-15) },
    ]);
    expect(a.tutorFirstJoin).toBeNull();
    expect(a.studentFirstJoin).toEqual(min(-15));
    expect(a.verdict).toBe("TUTOR_ABSENT");
  });

  it("refuses to suggest anything before the start", () => {
    const a = assess([{ role: "TUTOR", clickedAt: min(-5) }], min(-1));
    expect(a.verdict).toBe("NOT_STARTED");
    expect(a.suggestedParty).toBeNull();
  });

  it("counts chat from an hour before the start", () => {
    const a = assess([], after, [
      { role: "STUDENT", createdAt: min(-61) },
      { role: "STUDENT", createdAt: min(-30) },
      { role: "STUDENT", createdAt: min(10) },
    ]);
    expect(a.studentMessages).toBe(2);
    expect(a.tutorMessages).toBe(0);
  });

  it("needs a reason when the admin goes against the evidence or there is none", () => {
    expect(noShowNeedsReason({ suggestedParty: "STUDENT" }, "STUDENT")).toBe(false);
    expect(noShowNeedsReason({ suggestedParty: "STUDENT" }, "TUTOR")).toBe(true);
    expect(noShowNeedsReason({ suggestedParty: null }, "TUTOR")).toBe(true);
  });
});

describe("ready-made dispute outcomes", () => {
  it("every template produces a split the resolver accepts", () => {
    for (const amountDue of [2, 3, 101, 850, 1200]) {
      const tutorPayout = amountDue - Math.floor((amountDue * 15) / 100);
      for (const template of DISPUTE_TEMPLATES) {
        const amounts = templateAmounts(template, amountDue, tutorPayout);
        const result = validateDisputeSplit({
          outcome: template.outcome,
          amountDue,
          tutorPayout,
          ...amounts,
        });
        expect(result.ok, `${template.key} at ৳${amountDue}`).toBe(true);
      }
    }
  });

  it("splits a cut-short session in half for both sides", () => {
    const cut = DISPUTE_TEMPLATES.find((t) => t.key === "CUT_SHORT")!;
    expect(templateAmounts(cut, 1000, 850)).toEqual({
      refundAmount: 500,
      payoutAmount: 425,
    });
  });

  it("lets join records outrank the reason the opener picked", () => {
    expect(suggestDisputeTemplate("TUTOR_NO_SHOW", "STUDENT_ABSENT")).toBe(
      "STUDENT_ABSENT",
    );
    expect(suggestDisputeTemplate("TUTOR_NO_SHOW", "BOTH_JOINED")).toBe(
      "SESSION_HAPPENED",
    );
    expect(suggestDisputeTemplate("SESSION_NOT_AS_DESCRIBED", "BOTH_JOINED")).toBe(
      "POOR_SESSION",
    );
    expect(suggestDisputeTemplate("OTHER", "NO_EVIDENCE")).toBeNull();
  });
});

describe("dispute deadlines", () => {
  const createdAt = new Date("2026-12-10T00:00:00.000Z");
  const h = (hours: number) => new Date(createdAt.getTime() + hours * 3_600_000);
  const clock = (now: Date, authors: string[] = [], open = true) =>
    disputeClock({
      createdAt,
      open,
      openedById: "opener",
      statementAuthorIds: authors,
      now,
    });

  it("waits for the other side for 24 hours, then is ready", () => {
    expect(clock(h(2)).stage).toBe("AWAITING_REPLY");
    expect(clock(h(2), ["opener"]).stage).toBe("AWAITING_REPLY");
    expect(clock(h(2), ["other"]).stage).toBe("READY");
    expect(clock(h(25)).stage).toBe("READY");
  });

  it("is overdue after 72 hours and closed once resolved", () => {
    expect(clock(h(73), ["other"]).stage).toBe("OVERDUE");
    expect(clock(h(73), [], false).stage).toBe("CLOSED");
  });

  it("sorts overdue first, then ready, then waiting", () => {
    const rows = [
      { id: "wait", clock: clock(h(1)) },
      { id: "over", clock: clock(h(80)) },
      { id: "ready", clock: clock(h(30)) },
    ];
    expect(rows.sort(compareDisputeClocks).map((r) => r.id)).toEqual([
      "over",
      "ready",
      "wait",
    ]);
  });
});

describe("refund queue grouping", () => {
  const base = {
    bookingId: "b1",
    createdAt: new Date("2026-12-12T00:00:00.000Z"),
    senderPhone: "01711111111",
    studentPhone: "01822222222",
  };

  it("adds a session refund and goodwill for one booking into one send", () => {
    const groups = groupRefundsForSending([
      { ...base, id: "r1", amount: 850 },
      { ...base, id: "r2", amount: 20 },
      { ...base, id: "r3", bookingId: "b2", amount: 300, senderPhone: null },
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      bookingId: "b1",
      total: 870,
      refundIds: ["r1", "r2"],
      sendTo: "01711111111",
      sendToSource: "PAID_FROM",
    });
    expect(groups[1]).toMatchObject({
      sendTo: "01822222222",
      sendToSource: "PROFILE",
    });
  });

  it("has no number to send to when neither is known", () => {
    const [group] = groupRefundsForSending([
      { ...base, id: "r1", amount: 10, senderPhone: null, studentPhone: null },
    ]);
    expect(group.sendTo).toBeNull();
    expect(group.sendToSource).toBe("NONE");
  });
});

describe("discounted bookings (D070)", () => {
  it("can still release the tutor's full payout when the discount beats the commission", () => {
    const result = validateDisputeSplit({
      outcome: "RELEASE_FULL",
      refundAmount: 0,
      payoutAmount: 255,
      amountDue: 200,
      tutorPayout: 255,
    });
    expect(result).toMatchObject({ ok: true, split: { payoutAmount: 255, platformRetained: -55 } });
  });
});

