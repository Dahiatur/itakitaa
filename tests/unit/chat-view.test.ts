import { describe, expect, it } from "vitest";
import { buildChatRows, chatDayLabel, splitMessageParts } from "@/lib/chat-view";

const now = new Date("2026-12-14T10:00:00.000Z"); // 4 PM in Dhaka

function msg(id: string, sender: string, at: string) {
  return { id, createdAt: at, sender: { id: sender } };
}

describe("chatDayLabel", () => {
  it("uses Dhaka days, not UTC days", () => {
    // 19:30 UTC on the 13th is 01:30 on the 14th in Dhaka.
    expect(chatDayLabel(new Date("2026-12-13T19:30:00.000Z"), now)).toBe("Today");
    expect(chatDayLabel(new Date("2026-12-13T10:00:00.000Z"), now)).toBe("Yesterday");
    expect(chatDayLabel(new Date("2026-12-10T10:00:00.000Z"), now)).toBe("Thu 10 Dec");
    expect(chatDayLabel(new Date("2025-12-10T10:00:00.000Z"), now)).toBe("10 Dec 2025");
  });
});

describe("buildChatRows", () => {
  it("adds day dividers and groups close messages from one sender", () => {
    const rows = buildChatRows(
      [
        msg("a", "s", "2026-12-13T10:00:00.000Z"),
        msg("b", "s", "2026-12-14T09:00:00.000Z"),
        msg("c", "s", "2026-12-14T09:02:00.000Z"),
        msg("d", "t", "2026-12-14T09:03:00.000Z"),
        msg("e", "t", "2026-12-14T09:20:00.000Z"),
      ],
      now,
    );

    expect(rows.map((row) => (row.kind === "day" ? row.label : row.key))).toEqual([
      "Yesterday",
      "a",
      "Today",
      "b",
      "c",
      "d",
      "e",
    ]);
    const runs = rows.flatMap((row) =>
      row.kind === "message" ? [`${row.key}:${row.first ? "F" : ""}${row.last ? "L" : ""}`] : [],
    );
    expect(runs).toEqual(["a:FL", "b:F", "c:L", "d:FL", "e:FL"]);
  });
});

describe("splitMessageParts", () => {
  it("turns placeholders into chips and allowed links into links", () => {
    expect(
      splitMessageParts(
        "Call [phone number hidden] or see https://meet.google.com/abc-defg-hij. Thanks",
      ),
    ).toEqual([
      { kind: "text", text: "Call " },
      { kind: "hidden", text: "phone number hidden" },
      { kind: "text", text: " or see " },
      { kind: "link", href: "https://meet.google.com/abc-defg-hij", text: "meet.google.com/abc-defg-hij" },
      { kind: "text", text: ". Thanks" },
    ]);
  });

  it("never links an address that is not on the allowed list", () => {
    expect(splitMessageParts("https://evil.example/x")).toEqual([
      { kind: "text", text: "https://evil.example/x" },
    ]);
  });
});
