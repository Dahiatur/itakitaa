import { describe, expect, it } from "vitest";
import { resolvePlatformSettings, settingGuardMessage } from "@/server/services/settings-service";
import { SETTING_SMS_REMINDERS } from "@/config/settings";
import { reminderSmsText } from "@/server/services/reminder-service";
import { smsNumber } from "@/lib/sms/tracked";

describe("SMS class reminders (D066)", () => {
  it("writes one short plain-ASCII text in Dhaka time", () => {
    const text = reminderSmsText({
      courseName: "Physics 1 — exam sprint",
      otherName: "Nusrat",
      startAt: new Date("2027-03-09T13:00:00.000Z"),
      url: "https://itakitaa.vercel.app/bookings/abc123",
    });
    expect(text).toMatch(/^itakitaa: Physics 1 exam sprint with Nusrat starts at 7:00/);
    expect(text).toContain("https://itakitaa.vercel.app/bookings/abc123");
    expect(/^[\x20-\x7e]*$/.test(text)).toBe(true);
    expect(text.length).toBeLessThanOrEqual(160);
  });

  it("shortens a very long course name", () => {
    const text = reminderSmsText({
      courseName: "A".repeat(80),
      otherName: "Rafi",
      startAt: new Date("2027-03-09T13:00:00.000Z"),
      url: "https://x.test/b/1",
    });
    expect(text).not.toContain("A".repeat(41));
  });

  it("drops a name it can't write in plain ASCII", () => {
    const text = reminderSmsText({
      courseName: "পদার্থবিজ্ঞান",
      otherName: "নুসরাত",
      startAt: new Date("2027-03-09T13:00:00.000Z"),
      url: "https://x.test/b/1",
    });
    expect(text).toMatch(/^itakitaa: Your class starts at 7:00/);
  });

  it("only texts Bangladeshi mobile numbers", () => {
    expect(smsNumber("01711-000001")).toBe("8801711000001");
    expect(smsNumber("+8801811000002")).toBe("8801811000002");
    expect(smsNumber("12345")).toBeNull();
    expect(smsNumber(null)).toBeNull();
  });

  it("is off unless the environment or an admin turns it on", () => {
    expect(resolvePlatformSettings([], {} as NodeJS.ProcessEnv).smsReminders).toBe(false);
    expect(
      resolvePlatformSettings([], { SMS_REMINDERS: "on" } as unknown as NodeJS.ProcessEnv).smsReminders,
    ).toBe(true);
    expect(
      resolvePlatformSettings([{ key: SETTING_SMS_REMINDERS, value: true }], {} as NodeJS.ProcessEnv)
        .smsReminders,
    ).toBe(true);
  });

  it("refuses to turn on in production without a real SMS provider", () => {
    expect(
      settingGuardMessage(SETTING_SMS_REMINDERS, true, { production: true, smsProvider: "console" }),
    ).toMatch(/real SMS provider/);
    expect(
      settingGuardMessage(SETTING_SMS_REMINDERS, true, { production: true, smsProvider: "bulksmsbd" }),
    ).toBeNull();
    expect(
      settingGuardMessage(SETTING_SMS_REMINDERS, false, { production: true, smsProvider: "console" }),
    ).toBeNull();
  });
});
