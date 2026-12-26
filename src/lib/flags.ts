/**
 * Chat safety (M6, D066, D068). Two jobs, both pure:
 *
 * 1. `findContactSpans` finds phone numbers, email addresses and outside
 *    links. A message with any is held from the other participant until an
 *    admin releases it (D068). Nobody is warned or told.
 * 2. `detectChatFlags` records advisory flags for the admin queue. Flags never
 *    punish anyone on their own; D065 fraud watch only marks a pattern.
 */

export type DetectedFlagType =
  | "PHONE_NUMBER"
  | "EMAIL"
  | "LINK"
  | "BKASH"
  | "WHATSAPP"
  | "SOCIAL_APP"
  | "OFF_PLATFORM";

export type DetectedFlag = {
  type: DetectedFlagType;
  matchedText: string;
};

export type ContactKind = "phone" | "email" | "link";

export type ContactSpan = {
  kind: ContactKind;
  start: number;
  end: number;
  text: string;
};

// ---------------------------------------------------------------------------
// Phone numbers
// ---------------------------------------------------------------------------

const ENGLISH_DIGIT_WORDS: Record<string, string> = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
};

// Both spellings of য় (precomposed and য + nukta) appear in real typing.
const BANGLA_DIGIT_WORDS: Record<string, string> = {
  শূন্য: "0",
  এক: "1",
  দুই: "2",
  তিন: "3",
  চার: "4",
  পাঁচ: "5",
  "\u099b\u09af\u09bc": "6", // ছয়, য + nukta
  "\u099b\u09df": "6", // ছয়, precomposed য়
  সাত: "7",
  আট: "8",
  "\u09a8\u09af\u09bc": "9", // নয়, য + nukta
  "\u09a8\u09df": "9", // নয়, precomposed য়
};

/**
 * One "digit token": a run of ASCII or Bangla digits, a spelled-out digit in
 * English or Bangla, or a leading plus sign. Spelled-out digits are how people
 * slip numbers past simple filters ("zero one seven ...").
 */
const DIGIT_TOKEN = new RegExp(
  [
    "\\+",
    "[0-9০-৯]+",
    `\\b(?:${Object.keys(ENGLISH_DIGIT_WORDS).join("|")})\\b`,
    ...Object.keys(BANGLA_DIGIT_WORDS),
  ].join("|"),
  "giu",
);

/** What may sit between two pieces of one number: spaces, dashes, dots, brackets. */
const NUMBER_JOINER = /^[\s\p{Pd}.()/,_\u200B-\u200D\u2060]{0,3}$/u;

/** A full BD mobile number: 01[3-9] + 8 digits, optionally with +880/880 for the 0. */
const BD_MOBILE = /^(?:\+?880|0)1[3-9]\d{8}$/;
/** Any other number written in international form. */
const INTERNATIONAL = /^\+\d{9,14}$/;

function tokenValue(token: string): string {
  if (token === "+") return "+";
  const lower = token.toLowerCase();
  if (lower in ENGLISH_DIGIT_WORDS) return ENGLISH_DIGIT_WORDS[lower];
  if (token in BANGLA_DIGIT_WORDS) return BANGLA_DIGIT_WORDS[token];
  return token.replace(/[০-৯]/g, (digit) =>
    String(digit.charCodeAt(0) - 0x09e6),
  );
}

type DigitToken = { start: number; end: number; value: string };

function digitRuns(content: string): DigitToken[][] {
  const runs: DigitToken[][] = [];
  let current: DigitToken[] = [];

  for (const match of content.matchAll(DIGIT_TOKEN)) {
    const start = match.index ?? 0;
    const token = {
      start,
      end: start + match[0].length,
      value: tokenValue(match[0]),
    };
    const previous = current.at(-1);
    if (previous && NUMBER_JOINER.test(content.slice(previous.end, start))) {
      current.push(token);
    } else {
      if (current.length > 0) runs.push(current);
      current = [token];
    }
  }
  if (current.length > 0) runs.push(current);
  return runs;
}

/**
 * Finds phone numbers inside each run of digit tokens. A number has to be
 * made of whole tokens, so a phone-shaped tail inside a longer reference code
 * does not match, while "017 1234 5678" and "zero one seven ..." do.
 */
function findPhoneSpans(content: string): ContactSpan[] {
  const spans: ContactSpan[] = [];

  for (const run of digitRuns(content)) {
    let i = 0;
    while (i < run.length) {
      let matchedEnd = -1;
      let value = "";
      for (let j = i; j < run.length; j += 1) {
        value += run[j].value;
        if (value.length > 16) break;
        if (BD_MOBILE.test(value) || INTERNATIONAL.test(value)) {
          matchedEnd = j;
        }
      }
      if (matchedEnd >= 0) {
        const start = run[i].start;
        const end = run[matchedEnd].end;
        spans.push({
          kind: "phone",
          start,
          end,
          text: content.slice(start, end),
        });
        i = matchedEnd + 1;
      } else {
        i += 1;
      }
    }
  }

  return spans;
}

// ---------------------------------------------------------------------------
// Email addresses and links
// ---------------------------------------------------------------------------

const EMAIL_PLAIN =
  /[A-Za-z0-9._%+-]+\s?@\s?[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

/** "rafi at gmail dot com", "rafi(at)gmail.com", "rafi [at] yahoo". */
const EMAIL_SPELLED =
  /[A-Za-z0-9._%+-]+\s*(?:\(at\)|\[at\]|\{at\}|\s+at\s+)\s*(?:gmail|yahoo|hotmail|outlook|icloud|ymail|live|proton(?:mail)?)(?:\s*(?:\.|\(dot\)|\[dot\]|\s+dot\s+)\s*(?:com|me|net))?\b/gi;

const LINK_WITH_SCHEME = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;

const LINK_BARE =
  /\b[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|me|bd|co|info|xyz|app|link|ly|gg|tv|page|site|online|to)\b(?:\/[^\s<>"']*)?/gi;

function trimLinkEnd(text: string): string {
  return text.replace(/[.,!?;:)\]}'"*_।]+$/, "");
}

/** A Meet room (xxx-xxxx-xxx) or a lookup room. Other Meet paths don't count. */
const MEET_ROOM_PATH = /^\/(?:[a-z]{3}-[a-z]{4}-[a-z]{3}|lookup\/[a-z0-9_-]+)\/?$/i;

/**
 * The host is read the way a browser reads it. A link with a backslash or a
 * user name in it is never treated as ours.
 */
export function isAllowedLink(link: string): boolean {
  if (link.includes("\\")) return false;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`);
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  const host = url.hostname.replace(/^www\./, "");
  if (host === "meet.google.com") return MEET_ROOM_PATH.test(url.pathname);
  return host === "itakitaa.com" || host.endsWith(".itakitaa.com");
}

function regexSpans(
  content: string,
  pattern: RegExp,
  kind: ContactKind,
): ContactSpan[] {
  const spans: ContactSpan[] = [];
  for (const match of content.matchAll(pattern)) {
    const text = kind === "link" ? trimLinkEnd(match[0]) : match[0];
    if (!text) continue;
    if (kind === "link" && isAllowedLink(text)) continue;
    // "Look at live examples" is prose: these need ".com" after a plain "at".
    if (kind === "email" && /\sat\s+(?:live|outlook|proton)$/i.test(text)) continue;
    const start = match.index ?? 0;
    spans.push({ kind, start, end: start + text.length, text });
  }
  return spans;
}

/**
 * Every hidden detail in a message, sorted and non-overlapping. Emails are
 * found before links so "rafi@gmail.com" is one email, not a link.
 */
export function findContactSpans(content: string): ContactSpan[] {
  const candidates = [
    ...regexSpans(content, EMAIL_PLAIN, "email"),
    ...regexSpans(content, EMAIL_SPELLED, "email"),
    ...regexSpans(content, LINK_WITH_SCHEME, "link"),
    ...regexSpans(content, LINK_BARE, "link"),
    ...findPhoneSpans(content),
  ];

  const kept: ContactSpan[] = [];
  for (const span of candidates) {
    const overlaps = kept.some(
      (other) => span.start < other.end && other.start < span.end,
    );
    if (!overlaps) kept.push(span);
  }
  return kept.sort((a, b) => a.start - b.start);
}

// ---------------------------------------------------------------------------
// Advisory keyword flags
// ---------------------------------------------------------------------------

type KeywordRule = { type: DetectedFlagType; pattern: RegExp };

const KEYWORD_RULES: KeywordRule[] = [
  // Bangla "বিকাশ" is included because that is how many students write it.
  { type: "BKASH", pattern: /\bbkash\b|বিকাশ|\bnagad\b/i },
  {
    type: "WHATSAPP",
    pattern: /\bwhats\s*app\b|\bwa\.me\b|হোয়াটস[অ্যা]*প|হোয়াটস[অ্যা]*প/i,
  },
  {
    type: "SOCIAL_APP",
    pattern:
      /\b(?:telegram|viber|messenger|facebook|instagram|insta|snapchat|skype|discord)\b|\bimo\s*(?:app|id|number|account)\b|\bfb\b|\bt\.me\b|টেলিগ্রাম|ইমো|মেসেঞ্জার|ফেসবুক/i,
  },
  {
    type: "OFF_PLATFORM",
    pattern:
      /\b(?:pay|paying|payment|send (?:the )?money|cash)\b[^.!?\n]{0,30}\b(?:directly|direct|outside|personally|privately|by hand)\b|\b(?:outside|off|without)\s+(?:the\s+)?(?:app|platform|site|website|itakitaa)\b|\bavoid(?:ing)? (?:the )?(?:fee|commission)s?\b|\b(?:my|your) (?:personal|private) (?:number|contact)\b|সরাসরি\s*(?:টাকা|পেমেন্ট)|অ্যাপের বাইরে/i,
  },
];

const FLAG_ORDER: DetectedFlagType[] = [
  "PHONE_NUMBER",
  "EMAIL",
  "LINK",
  "BKASH",
  "WHATSAPP",
  "SOCIAL_APP",
  "OFF_PLATFORM",
];

const SPAN_FLAG: Record<ContactKind, DetectedFlagType> = {
  phone: "PHONE_NUMBER",
  email: "EMAIL",
  link: "LINK",
};

/**
 * Returns at most one match per flag type, in a stable order. This keeps a
 * message with the same number three times from creating three identical rows.
 */
export function detectChatFlags(content: string): DetectedFlag[] {
  const byType = new Map<DetectedFlagType, string>();

  for (const span of findContactSpans(content)) {
    const type = SPAN_FLAG[span.kind];
    if (!byType.has(type)) byType.set(type, span.text);
  }
  for (const rule of KEYWORD_RULES) {
    const match = content.match(rule.pattern);
    if (match?.[0] && !byType.has(rule.type)) byType.set(rule.type, match[0]);
  }

  return FLAG_ORDER.filter((type) => byType.has(type)).map((type) => ({
    type,
    matchedText: byType.get(type) as string,
  }));
}

/** Short label per flag type, for `Message.flagReason` and admin pages. */
export const FLAG_TYPE_LABEL: Record<DetectedFlagType, string> = {
  PHONE_NUMBER: "phone number",
  EMAIL: "email address",
  LINK: "outside link",
  BKASH: "bKash or Nagad",
  WHATSAPP: "WhatsApp",
  SOCIAL_APP: "other messaging app",
  OFF_PLATFORM: "paying or meeting outside itakitaa",
};

/** Human summary stored on `Message.flagReason`. */
export function flagReasonFor(flags: DetectedFlag[]): string | null {
  if (flags.length === 0) return null;
  return flags.map((flag) => FLAG_TYPE_LABEL[flag.type]).join(", ");
}

/**
 * D068: a message carrying a phone number, email or outside link is held
 * from the other person until an admin releases it. Keyword-only flags
 * (bKash, WhatsApp, other apps) are delivered and only alert the admins.
 */
export function shouldHoldMessage(content: string): boolean {
  return findContactSpans(content).length > 0;
}

/**
 * D097: phone numbers only, for public text (review notes and tutor bios).
 * Reads the phone finder directly, because `findContactSpans` reports a number
 * inside a link or an email address as that link or email.
 */
export function containsPhoneNumber(content: string): boolean {
  return findPhoneSpans(content).length > 0;
}

/**
 * A phone number or email address, for text that is shown without review:
 * class titles and descriptions, and session notes. Links are not covered.
 */
export function containsPhoneOrEmail(content: string): boolean {
  return (
    // Study text lists numbers ("0.15, 0.255"), so a comma and space ends a number.
    content.split(/,\s+/).some(containsPhoneNumber) ||
    findContactSpans(content).some((span) => span.kind === "email")
  );
}

/**
 * Repeat-offender escalation (blueprint §4.3). One flagged message is advisory;
 * three or more flagged messages from the same sender inside the window means a pattern the
 * admin should look at first. It never punishes anyone on its own.
 */
export const REPEAT_FLAG_THRESHOLD = 3;
export const REPEAT_FLAG_WINDOW_DAYS = 30;

export function repeatFlagWindowStart(now: Date): Date {
  return new Date(
    now.getTime() - REPEAT_FLAG_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  );
}

export function isRepeatFlagSender(flaggedMessagesInWindow: number): boolean {
  return flaggedMessagesInWindow >= REPEAT_FLAG_THRESHOLD;
}
