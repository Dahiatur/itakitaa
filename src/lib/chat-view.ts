/**
 * Pure helpers for laying out the booking chat (D066 restyle): day dividers,
 * sender runs, and splitting a message into text, links and hidden-detail
 * placeholders. No React here so the rules can be unit tested.
 */
import { CONTACT_MASK_LABEL, isAllowedLink } from "@/lib/flags";

export type ChatViewMessage = {
  id: string;
  createdAt: string;
  sender: { id: string };
};

/** Messages from one person less than this far apart share one time stamp. */
export const CHAT_RUN_GAP_MS = 5 * 60_000;

const dhakaDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dayHeading = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  weekday: "short",
  day: "numeric",
  month: "short",
});

const dayHeadingWithYear = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** Calendar day in Bangladesh, as YYYY-MM-DD. */
export function dhakaDayKey(date: Date): string {
  return dhakaDay.format(date);
}

/** "Today", "Yesterday", "Mon, 14 Dec", or with the year when it differs. */
export function chatDayLabel(date: Date, now: Date): string {
  const key = dhakaDayKey(date);
  if (key === dhakaDayKey(now)) return "Today";
  if (key === dhakaDayKey(new Date(now.getTime() - 24 * 3_600_000))) {
    return "Yesterday";
  }
  return key.slice(0, 4) === dhakaDayKey(now).slice(0, 4)
    ? dayHeading.format(date)
    : dayHeadingWithYear.format(date);
}

export type ChatRow<T extends ChatViewMessage> =
  | { kind: "day"; key: string; label: string }
  | {
      kind: "message";
      key: string;
      message: T;
      /** First bubble of a run from one sender. */
      first: boolean;
      /** Last bubble of a run: shows the avatar, time and status. */
      last: boolean;
    };

/** Turns a sorted message list into day dividers and sender runs. */
export function buildChatRows<T extends ChatViewMessage>(
  messages: T[],
  now: Date,
): ChatRow<T>[] {
  const rows: ChatRow<T>[] = [];
  let previousDay = "";

  messages.forEach((message, index) => {
    const at = new Date(message.createdAt);
    const day = dhakaDayKey(at);
    if (day !== previousDay) {
      rows.push({ kind: "day", key: `day-${day}`, label: chatDayLabel(at, now) });
      previousDay = day;
    }

    const before = messages[index - 1];
    const after = messages[index + 1];
    const joins = (a: T | undefined, b: T | undefined) =>
      Boolean(
        a &&
          b &&
          a.sender.id === b.sender.id &&
          dhakaDayKey(new Date(a.createdAt)) === dhakaDayKey(new Date(b.createdAt)) &&
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() <
            CHAT_RUN_GAP_MS,
      );

    rows.push({
      kind: "message",
      key: message.id,
      message,
      first: !joins(before, message),
      last: !joins(message, after),
    });
  });

  return rows;
}

export type MessagePart =
  | { kind: "text"; text: string }
  | { kind: "link"; href: string; text: string }
  | { kind: "hidden"; text: string };

const HIDDEN_LABELS = Object.values(CONTACT_MASK_LABEL);
const PART_PATTERN = new RegExp(
  [
    ...HIDDEN_LABELS.map((label) => label.replace(/[[\]]/g, "\\$&")),
    "https?:\\/\\/[^\\s<>\"']+",
  ].join("|"),
  "g",
);

const LINK_TEXT_MAX = 32;

/** "drive.google.com/file/d/1abc…": readable on a phone, full URL in href. */
export function shortLinkText(url: string): string {
  const bare = url.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  return bare.length > LINK_TEXT_MAX ? `${bare.slice(0, LINK_TEXT_MAX - 1)}…` : bare;
}

/**
 * Splits already-masked text so placeholders can be drawn as chips and
 * allowed links can be tapped. Anything else stays plain text.
 */
export function splitMessageParts(content: string): MessagePart[] {
  const parts: MessagePart[] = [];
  let cursor = 0;

  for (const match of content.matchAll(PART_PATTERN)) {
    const start = match.index ?? 0;
    let token = match[0];
    if (token.startsWith("http")) {
      token = token.replace(/[.,!?;:)\]}'"]+$/, "");
      if (!isAllowedLink(token)) continue;
    }
    if (start > cursor) parts.push({ kind: "text", text: content.slice(cursor, start) });
    if (HIDDEN_LABELS.includes(token)) {
      parts.push({ kind: "hidden", text: token.slice(1, -1) });
    } else {
      parts.push({ kind: "link", href: token, text: shortLinkText(token) });
    }
    cursor = start + token.length;
  }

  if (cursor < content.length) parts.push({ kind: "text", text: content.slice(cursor) });
  return parts;
}
