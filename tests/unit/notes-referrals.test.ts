import { describe, expect, it } from "vitest";
import {
  canonicalEmail,
  checkReferralAttach,
  discountForFee,
  discountReleased,
  makeReferralCode,
  normalizeReferralCode,
  referralHoldReasons,
} from "@/lib/referrals";
import { noteWindow } from "@/lib/session-notes";
import { sessionNoteSchema } from "@/lib/validation/notes";
import { createParentLinkToken, readParentLinkToken } from "@/lib/signed-link";
import { sessionNotesEmail } from "@/lib/email/notes-referral-templates";

const now = new Date("2026-12-14T10:00:00Z");
const secret = "unit-test-secret-unit-test-secret-0000";

describe("session note validation", () => {
  it("rejects a phone number or email in any field", () => {
    const note = { topics: "Limits, exercises 1.2 and 1.3" };
    expect(sessionNoteSchema.safeParse(note).success).toBe(true);
    for (const field of ["topics", "progress", "homework", "nextSteps"]) {
      for (const value of ["call 01712345678", "rafi@gmail.com"]) {
        expect(sessionNoteSchema.safeParse({ ...note, [field]: value }).success).toBe(false);
      }
    }
  });
});

describe("referral codes", () => {
  it("builds a readable code from the first name", () => {
    expect(makeReferralCode("Rafiq Hasan", () => 0)).toBe("RAFIQ-AAAA");
    expect(makeReferralCode("Md. Abdullah", () => 0)).toBe("MD-AAAA");
    expect(makeReferralCode("জান্নাত", () => 0)).toBe("FRIEND-AAAA");
  });

  it("forgives case, spaces and a missing dash", () => {
    expect(normalizeReferralCode(" rafiq 7k2q ")).toBe("RAFIQ-7K2Q");
    expect(normalizeReferralCode("rafiq-7k2q")).toBe("RAFIQ-7K2Q");
  });

  it("treats Gmail dots and +tags as the same inbox", () => {
    expect(canonicalEmail("R.afiq+promo@GoogleMail.com")).toBe("rafiq@gmail.com");
    expect(canonicalEmail("ra.fiq+x@example.test")).toBe("ra.fiq@example.test");
  });
});

describe("who can use a code", () => {
  const referee = {
    id: "u2",
    role: "STUDENT",
    email: "nadia@example.test",
    phone: "01711000002",
    createdAt: now,
    alreadyReferred: false,
    hasPaidBooking: false,
  };
  const referrer = { id: "u1", role: "STUDENT", email: "rafiq@gmail.com", phone: "01711000001", blocked: false };
  const base = { referee, referrer, programmeOn: true, lateCodeDays: 14, now };

  it("accepts a new friend", () => {
    expect(checkReferralAttach(base)).toEqual({ ok: true });
  });

  it.each([
    ["programme off", { programmeOn: false }, "REFERRALS_OFF"],
    ["unknown code", { referrer: null }, "REFERRAL_CODE_UNKNOWN"],
    ["banned inviter", { referrer: { ...referrer, blocked: true } }, "REFERRAL_CODE_UNKNOWN"],
    ["tutor inviter", { referrer: { ...referrer, role: "TUTOR" } }, "REFERRAL_CODE_UNKNOWN"],
    ["same inbox", { referee: { ...referee, email: "r.a.fiq+2@gmail.com" } }, "REFERRAL_SELF"],
    ["same phone", { referee: { ...referee, phone: "01711000001" } }, "REFERRAL_SELF"],
    ["already linked", { referee: { ...referee, alreadyReferred: true } }, "REFERRAL_ALREADY_USED"],
    ["already paid", { referee: { ...referee, hasPaidBooking: true } }, "REFERRAL_TOO_LATE"],
    [
      "too old",
      { referee: { ...referee, createdAt: new Date(now.getTime() - 15 * 86_400_000) } },
      "REFERRAL_TOO_LATE",
    ],
  ])("refuses: %s", (_label, change, code) => {
    const result = checkReferralAttach({ ...base, ...change } as Parameters<typeof checkReferralAttach>[0]);
    expect(result).toMatchObject({ ok: false, code });
  });
});

describe("discount amounts", () => {
  it("never takes more than half off", () => {
    expect(discountForFee(200, 50)).toBe(50);
    expect(discountForFee(150, 100)).toBe(75);
    expect(discountForFee(151, 100)).toBe(75);
    expect(discountForFee(200, 0)).toBe(0);
  });

  it("comes back only when the student got everything back", () => {
    expect(discountReleased({ status: "EXPIRED", cancellationReason: "HOLD_EXPIRED" })).toBe(true);
    expect(discountReleased({ status: "CANCELLED", cancellationReason: "TUTOR_CANCELLED" })).toBe(true);
    expect(discountReleased({ status: "CANCELLED", cancellationReason: "STUDENT_EARLY" })).toBe(true);
    expect(discountReleased({ status: "CANCELLED", cancellationReason: "STUDENT_LATE" })).toBe(false);
    expect(discountReleased({ status: "CANCELLED", cancellationReason: "STUDENT_NO_SHOW" })).toBe(false);
    expect(discountReleased({ status: "COMPLETED", cancellationReason: null })).toBe(false);
    expect(discountReleased({ status: "PENDING_PAYMENT", cancellationReason: null })).toBe(false);
  });
});

describe("referral holds", () => {
  const base = {
    refereePaidFrom: ["01711000002"],
    referrerPhone: "01711000001",
    referrerPaidFrom: ["01811000009"],
    refereeOnWatch: false,
    referrerOnWatch: false,
  };
  it("passes clean referrals", () => {
    expect(referralHoldReasons(base)).toEqual([]);
  });
  it("holds when money came from the inviter's number", () => {
    expect(referralHoldReasons({ ...base, refereePaidFrom: ["01711000001"] })).toHaveLength(1);
    expect(referralHoldReasons({ ...base, refereePaidFrom: ["01811000009"] })).toHaveLength(1);
  });
  it("holds when either account is on fraud watch", () => {
    expect(referralHoldReasons({ ...base, referrerOnWatch: true })).toHaveLength(1);
  });
});

describe("session note window", () => {
  const endAt = new Date("2026-12-14T09:00:00Z");
  it("opens when the session ends and closes after 7 days", () => {
    expect(noteWindow({ status: "CONFIRMED", endAt, now: new Date("2026-12-14T08:59:00Z") })).toMatchObject({
      open: false,
      reason: "NOT_YET",
    });
    expect(noteWindow({ status: "COMPLETION_PENDING", endAt, now })).toMatchObject({ open: true });
    expect(noteWindow({ status: "COMPLETED", endAt, now: new Date("2026-12-21T09:00:00Z") })).toMatchObject({
      open: true,
    });
    expect(noteWindow({ status: "COMPLETED", endAt, now: new Date("2026-12-21T09:01:00Z") })).toMatchObject({
      open: false,
      reason: "CLOSED",
    });
  });
  it("is shut for sessions that never happened", () => {
    expect(noteWindow({ status: "CANCELLED", endAt, now })).toMatchObject({ open: false, reason: "NOT_HELD" });
    expect(noteWindow({ status: "PENDING_PAYMENT", endAt, now })).toMatchObject({ open: false });
  });
});

describe("parent links", () => {
  it("round-trips and rejects tampering and expiry", () => {
    const token = createParentLinkToken(
      { action: "confirm", userId: "u1", email: "Parent@Example.test", expiresAt: new Date(now.getTime() + 1000) },
      secret,
    );
    expect(readParentLinkToken(token, now, secret)).toEqual({
      action: "confirm",
      userId: "u1",
      email: "parent@example.test",
    });
    expect(readParentLinkToken(token, new Date(now.getTime() + 2000), secret)).toBeNull();
    expect(readParentLinkToken(token, now, "another-secret-another-secret-0000")).toBeNull();
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ a: "stop", u: "u1", e: "parent@example.test", x: 0 })).toString("base64url");
    expect(readParentLinkToken(`${forged}.${sig}`, now, secret)).toBeNull();
    expect(readParentLinkToken(`${body}.`, now, secret)).toBeNull();
  });
});

describe("session notes email", () => {
  it("escapes the tutor's text and gives parents a stop link", () => {
    const email = sessionNotesEmail({
      to: "parent",
      greetingName: "Nasrin Akter",
      studentFirstName: "Nadia",
      tutorName: "Rafiq Hasan",
      courseName: "MAT 101",
      sessionDate: "14 Dec 2026",
      note: { topics: "<script>x</script> limits", progress: null, homework: "Ex 2", nextSteps: null },
      url: "https://itakitaa.test/bookings/1",
      stopUrl: "https://itakitaa.test/parent-updates?token=t",
    });
    expect(email.subject).toBe("Nadia's MAT 101 session: notes from Rafiq Hasan");
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("Stop these emails");
    expect(email.html).not.toContain("How it went");
    expect(email.text).toContain("Homework:\nEx 2");
  });
});
