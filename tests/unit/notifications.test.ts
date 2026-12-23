import { describe, expect, it } from "vitest";
import { emailNotification, NOTIFICATION_EMAIL_TYPES, sortNotifications } from "@/lib/notifications";

const log = { bookingId: "b1", dedupeKey: "booking:b1:x_student" };

describe("notification rules", () => {
  it("never surfaces sign-in links or the parent's consent email", () => {
    for (const type of ["VERIFY_EMAIL", "RESET_PASSWORD", "PARENT_CONFIRM", "FLAG_ALERT"] as const) {
      expect(NOTIFICATION_EMAIL_TYPES).not.toContain(type);
      expect(emailNotification({ ...log, type })).toBeNull();
    }
  });

  it("links to the right place", () => {
    expect(emailNotification({ ...log, type: "SESSION_NOTES" })?.href).toBe("/bookings/b1#notes");
    expect(emailNotification({ ...log, type: "PAYOUT_SENT" })?.href).toBe("/tutor/payouts");
    expect(
      emailNotification({ type: "REMINDER_24H", bookingId: "b1", dedupeKey: "cohort:c1:24h_tutor" })?.href,
    ).toBe("/tutor/classes");
  });

  it("drops the parent's copy of session notes", () => {
    expect(
      emailNotification({ type: "SESSION_NOTES", bookingId: "b1", dedupeKey: "booking:b1:session_notes_parent" }),
    ).toBeNull();
  });

  it("keeps to-dos on top and sorts the rest newest first", () => {
    const base = { kind: "booking" as const, title: "t", detail: null, href: "/", unread: true };
    const sorted = sortNotifications([
      { ...base, id: "old", at: "2026-01-01T00:00:00.000Z" },
      { ...base, id: "todo", at: null },
      { ...base, id: "new", at: "2026-02-01T00:00:00.000Z" },
    ]);
    expect(sorted.map((item) => item.id)).toEqual(["todo", "new", "old"]);
  });
});
