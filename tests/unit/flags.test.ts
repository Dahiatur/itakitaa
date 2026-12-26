import { describe, expect, it } from "vitest";
import {
  detectChatFlags,
  flagReasonFor,
  isAllowedLink,
  findContactSpans,
  containsPhoneNumber,
  containsPhoneOrEmail,
  shouldHoldMessage,
} from "@/lib/flags";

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
    expect(flagReasonFor(detectChatFlags("Send it by Bkash"))).toBe(
      "bKash or Nagad",
    );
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

const LABEL = {
  phone: "[phone number hidden]",
  email: "[email hidden]",
  link: "[link hidden]",
} as const;

/** Replaces each detected span with a label, so the tests read as text. */
function maskContactDetails(content: string) {
  const spans = findContactSpans(content);
  let text = "";
  let cursor = 0;
  for (const span of spans) {
    text += content.slice(cursor, span.start) + LABEL[span.kind];
    cursor = span.end;
  }
  text += content.slice(cursor);
  return { text, hidden: [...new Set(spans.map((span) => span.kind))] };
}

describe("findContactSpans (D066)", () => {
  it("hides BD numbers however they are written", () => {
    const hidden = "[phone number hidden]";
    expect(maskContactDetails("Call 01712-345678 tonight").text).toBe(
      `Call ${hidden} tonight`,
    );
    expect(maskContactDetails("+880 1712 345 678").text).toBe(hidden);
    expect(maskContactDetails("017.1234.5678").text).toBe(hidden);
    expect(maskContactDetails("নম্বর ০১৭১২৩৪৫৬৭৮ দিন").text).toBe(
      `নম্বর ${hidden} দিন`,
    );
    expect(
      maskContactDetails(
        "it's zero one seven one two three four five six seven eight",
      ).text,
    ).toBe(`it's ${hidden}`);
    expect(
      maskContactDetails("শূন্য এক সাত এক দুই তিন চার পাঁচ ছয় সাত আট").text,
    ).toBe(hidden);
  });

  it("hides international numbers written with a plus", () => {
    expect(maskContactDetails("UK: +44 7911 123456").text).toBe(
      "UK: [phone number hidden]",
    );
  });

  it("hides plain and spelled-out email addresses", () => {
    expect(maskContactDetails("mail rafi.k@gmail.com please").text).toBe(
      "mail [email hidden] please",
    );
    expect(maskContactDetails("rafi at gmail dot com").text).toBe(
      "[email hidden]",
    );
    expect(maskContactDetails("rafi(at)yahoo.com").text).toBe("[email hidden]");
  });

  it("hides every link except Google Meet and itakitaa", () => {
    const masked = maskContactDetails(
      "Join wa.me/8801712345678 or t.me/rafi. Notes: https://docs.google.com/document/d/1 and meet.google.com/abc-defg-hij.",
    );
    expect(masked.text).toBe(
      "Join [link hidden] or [link hidden]. Notes: [link hidden] and meet.google.com/abc-defg-hij.",
    );
    expect(masked.hidden).toEqual(["link"]);
    expect(isAllowedLink("https://meet.google.com/abc-defg-hij")).toBe(true);
    expect(isAllowedLink("https://www.itakitaa.com/tutors/x")).toBe(true);
    expect(isAllowedLink("https://drive.google.com/file/d/abc")).toBe(false);
    expect(isAllowedLink("https://www.youtube.com/watch?v=x")).toBe(false);
    expect(isAllowedLink("https://facebook.com/rafi")).toBe(false);
    expect(isAllowedLink("https://notmeet.google.com.evil.io/x")).toBe(false);
  });

  it("leaves ordinary coursework untouched", () => {
    for (const text of [
      "We will cover chapter 5 at 10:30 on 2026-12-14. Pay ৳500.",
      "Reference 9017123456789",
      "My booking is ITK-7F3K-9Q2M.",
      "Use node.js, e.g. chapter 3. The answer is 0.5",
      "আমি এক ঘণ্টা পড়ব, এটা ঠিক নয়",
    ]) {
      expect(maskContactDetails(text)).toEqual({ text, hidden: [] });
    }
  });
});

describe("detectChatFlags (D066 additions)", () => {
  it("flags email, links, other apps and paying outside", () => {
    const types = detectChatFlags(
      "mail me at rafi@gmail.com, add me on Telegram, let's pay directly outside the app",
    ).map((flag) => flag.type);
    expect(types).toEqual(["EMAIL", "SOCIAL_APP", "OFF_PLATFORM"]);
    expect(detectChatFlags("see bit.ly/abc")[0]?.type).toBe("LINK");
    expect(detectChatFlags("IMO the second method is easier")).toEqual([]);
    expect(detectChatFlags("we can talk on imo app")[0]?.type).toBe(
      "SOCIAL_APP",
    );
  });

  it("flags shared documents but not the session room", () => {
    expect(
      detectChatFlags("Slides: https://drive.google.com/file/d/abc/view")[0]
        ?.type,
    ).toBe("LINK");
    expect(detectChatFlags("Room: https://meet.google.com/abc-defg-hij")).toEqual(
      [],
    );
  });
});

describe("shouldHoldMessage (D068)", () => {
  it("holds contact details, not keyword-only messages", () => {
    expect(shouldHoldMessage("call 01712345678")).toBe(true);
    expect(shouldHoldMessage("rafi at gmail dot com")).toBe(true);
    expect(shouldHoldMessage("notes: drive.google.com/file/d/abc")).toBe(true);
    expect(shouldHoldMessage("add me on facebook")).toBe(false);
    expect(shouldHoldMessage("I paid the booking by bKash")).toBe(false);
    expect(shouldHoldMessage("Room: https://meet.google.com/abc-defg-hij")).toBe(
      false,
    );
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

describe("containsPhoneNumber (D097)", () => {
  it("finds numbers, including ones inside a link or an email", () => {
    for (const text of [
      "call 01712-345678",
      "০১৭১২৩৪৫৬৭৮",
      "zero one seven one two three four five six seven eight",
      "https://wa.me/8801712345678",
      "01712345678@gmail.com",
      "01712\u2013345678",
      "01712\u200B345678",
    ]) {
      expect(containsPhoneNumber(text), text).toBe(true);
    }
  });

  it("leaves ordinary bio details alone", () => {
    expect(
      containsPhoneNumber("CSE 2019-2023, CGPA 3.85, EEE 101 and 201, ID 2019-1-60-123."),
    ).toBe(false);
    expect(containsPhoneNumber("Notes at example.com or me@example.com")).toBe(false);
  });
});

describe("isAllowedLink parsing", () => {
  it.each([
    "itakitaa.com",
    "www.itakitaa.com/tutors/x",
    "HTTPS://ITAKITAA.COM",
    "meet.google.com/abc-defg-hij?authuser=0",
    "https://meet.google.com/lookup/abc123",
  ])("allows %s", (link) => {
    expect(isAllowedLink(link)).toBe(true);
  });

  it.each([
    "https://evil.example\\.itakitaa.com",
    "https://itakitaa.com@evil.example",
    "https://user@itakitaa.com",
    "https://evil.example?.itakitaa.com",
    "https://meet.google.com/linkredirect?dest=https://evil.example",
    "https://meet.google.com/abc-defg-hij/../linkredirect",
    "https://meet.google.com",
  ])("rejects %s", (link) => {
    expect(isAllowedLink(link)).toBe(false);
  });
});

describe("prose and punctuation around contacts and links", () => {
  it("does not read ordinary 'at live' wording as an email address", () => {
    expect(containsPhoneOrEmail("We look at live examples from past papers")).toBe(false);
    expect(containsPhoneOrEmail("rafi at live dot com")).toBe(true);
    expect(containsPhoneOrEmail("rafi at gmail")).toBe(true);
  });

  it("keeps a Meet room visible with trailing Bangla or markdown punctuation", () => {
    for (const end of ["।", "**", "_"]) {
      expect(findContactSpans(`https://meet.google.com/abc-defg-hij${end}`)).toHaveLength(0);
    }
  });
});

describe("study text is not read as contact details", () => {
  it("accepts chemistry wording and lists of numbers", () => {
    for (const text of [
      "Look at proton NMR spectra",
      "Solved 0.15, 0.255, 0.355",
      "CSE 110 + 111, 220, 221",
    ]) {
      expect(containsPhoneOrEmail(text), text).toBe(false);
    }
    expect(containsPhoneOrEmail("call me, 01712 345 678, tonight")).toBe(true);
    expect(containsPhoneOrEmail("017,1234,5678")).toBe(true);
  });
});
