/**
 * Advisory chat keyword detection (M6). These flags never punish anyone
 * automatically; an admin reads the flagged message in context.
 */

export type DetectedFlagType = "PHONE_NUMBER" | "BKASH" | "WHATSAPP";

export type DetectedFlag = {
  type: DetectedFlagType;
  matchedText: string;
};

type FlagRule = {
  type: DetectedFlagType;
  pattern: RegExp;
};

/**
 * BD mobile numbers, with or without +880/880, and with optional spaces or
 * dashes between digits. The digit boundaries stop a number inside a longer
 * code from matching. Operator prefixes are 013–019.
 */
const BD_PHONE_PATTERN =
  /(?<!\d)(?:\+?880|0)1[3-9](?:[\s-]?\d){8}(?!\d)/;

const RULES: FlagRule[] = [
  { type: "PHONE_NUMBER", pattern: BD_PHONE_PATTERN },
  // Bangla "বিকাশ" is included because that is how many students write it.
  { type: "BKASH", pattern: /\bbkash\b|বিকাশ/i },
  {
    type: "WHATSAPP",
    pattern: /\bwhats\s*app\b/i,
  },
];

const BANGLA_WHATSAPP = /হোয়াটস[অ্যা]*প|হোয়াটস[অ্যা]*প/;

/**
 * Returns at most one match per flag type, in a stable order. This keeps a
 * message with the same number three times from creating three identical rows.
 */
export function detectChatFlags(content: string): DetectedFlag[] {
  const found: DetectedFlag[] = [];

  for (const rule of RULES) {
    const match = content.match(rule.pattern);
    if (match?.[0]) {
      found.push({ type: rule.type, matchedText: match[0] });
    }
  }

  const whatsapp = content.match(BANGLA_WHATSAPP);
  if (whatsapp?.[0] && !found.some((flag) => flag.type === "WHATSAPP")) {
    found.push({ type: "WHATSAPP", matchedText: whatsapp[0] });
  }

  return found;
}

/** Human summary stored on `Message.flagReason`. */
export function flagReasonFor(flags: DetectedFlag[]): string | null {
  if (flags.length === 0) return null;

  return flags
    .map((flag) => {
      if (flag.type === "PHONE_NUMBER") return "phone number";
      if (flag.type === "BKASH") return "bKash";
      return "WhatsApp";
    })
    .join(", ");
}
