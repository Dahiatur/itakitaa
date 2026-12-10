import { describe, expect, it } from "vitest";
import { detectChatFlags, flagReasonFor } from "@/lib/flags";

describe("detectChatFlags", () => {
  it("detects a local BD number with a dash", () => {
    const flags = detectChatFlags("Call me on 01712-345678 after class.");
    expect(flags).toEqual([
      { type: "PHONE_NUMBER", matchedText: "01712-345678" },
    ]);
  });

  it("detects +880 and 880 forms without matching the suffix twice", () => {
    expect(detectChatFlags("+8801812345678")[0]?.type).toBe("PHONE_NUMBER");
    expect(detectChatFlags("8801812345678")[0]?.type).toBe("PHONE_NUMBER");
  });

  it("detects bKash and WhatsApp in any case", () => {
    expect(flagReasonFor(detectChatFlags("Send it by Bkash"))).toBe("bKash");
    expect(flagReasonFor(detectChatFlags("Message me on Whats App"))).toBe(
      "WhatsApp",
    );
  });

  it("detects the Bangla word for bKash", () => {
    expect(detectChatFlags("বিকাশে পাঠিয়েছি")[0]?.type).toBe("BKASH");
  });

  it("returns one flag per type even when repeated", () => {
    const flags = detectChatFlags(
      "bkash 01712345678, bKash 01812345678, WhatsApp",
    );
    expect(flags).toHaveLength(3);
    expect(flags.map((flag) => flag.type)).toEqual([
      "PHONE_NUMBER",
      "BKASH",
      "WHATSAPP",
    ]);
  });

  it("does not flag ordinary coursework or short numbers", () => {
    expect(detectChatFlags("We will cover chapter 5 at 10:30.")).toEqual([]);
    expect(detectChatFlags("My booking is ITK-7F3K-9Q2M.")).toEqual([]);
    expect(detectChatFlags("The number is 0171234567.")).toEqual([]);
    expect(detectChatFlags("The number is 01234567890.")).toEqual([]);
    expect(detectChatFlags("I paid with cash.")).toEqual([]);
  });

  it("does not match a phone number inside a longer digit string", () => {
    expect(detectChatFlags("Reference 9017123456789")).toEqual([]);
  });
});

describe("repeat flag escalation", () => {
  it("escalates at three flags, not before", async () => {
    const { isRepeatFlagSender } = await import("@/lib/flags");
    expect(isRepeatFlagSender(0)).toBe(false);
    expect(isRepeatFlagSender(2)).toBe(false);
    expect(isRepeatFlagSender(3)).toBe(true);
    expect(isRepeatFlagSender(7)).toBe(true);
  });

  it("looks back thirty days", async () => {
    const { repeatFlagWindowStart } = await import("@/lib/flags");
    const now = new Date("2026-12-10T09:00:00Z");
    expect(repeatFlagWindowStart(now).toISOString()).toBe(
      "2026-11-10T09:00:00.000Z",
    );
  });
});
