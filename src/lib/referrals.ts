import type { BookingStatus, CancellationReason } from "@prisma/client";
import {
  DISCOUNT_KEPT_REASONS,
  MAX_DISCOUNT_PERCENT_OF_FEE,
} from "@/config/referrals";
import { percentOfTaka } from "@/lib/money";

/**
 * Pure referral rules (D070). Everything that decides money or eligibility
 * lives here so it can be tested without a database.
 */

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

/** "Rafiq Hasan" + random → "RAFIQ-7K2Q". Letters only from the first name. */
export function makeReferralCode(name: string, random: () => number = Math.random): string {
  const first =
    name
      .normalize("NFKD")
      .replace(/[^A-Za-z]/g, " ")
      .trim()
      .split(/\s+/)[0]
      ?.toUpperCase()
      .slice(0, 8) ?? "";
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return `${first.length >= 2 ? first : "FRIEND"}-${suffix}`;
}

/** What people type: spaces, lower case and missing dashes are forgiven. */
export function normalizeReferralCode(input: string): string {
  const cleaned = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const match = /^([A-Z]{2,8})([A-Z0-9]{4})$/.exec(cleaned);
  return match ? `${match[1]}-${match[2]}` : cleaned;
}

/**
 * The same inbox written differently: Gmail ignores dots and anything after
 * "+", and most providers ignore "+tags". Used only to spot self-referrals.
 */
export function canonicalEmail(email: string): string {
  const [rawLocal = "", rawDomain = ""] = email.trim().toLowerCase().split("@");
  const domain = rawDomain === "googlemail.com" ? "gmail.com" : rawDomain;
  let local = rawLocal.split("+")[0] ?? "";
  if (domain === "gmail.com") local = local.replaceAll(".", "");
  return `${local}@${domain}`;
}

export type AttachCheck =
  | { ok: true }
  | { ok: false; code: string; message: string };

/**
 * Can this new account use this inviter's code? Mirrors the usual rules:
 * new accounts only, one inviter per person, no inviting yourself.
 */
export function checkReferralAttach(input: {
  referee: {
    id: string;
    role: string;
    email: string;
    phone: string | null;
    createdAt: Date;
    alreadyReferred: boolean;
    hasPaidBooking: boolean;
  };
  referrer: {
    id: string;
    role: string;
    email: string;
    phone: string | null;
    blocked: boolean;
  } | null;
  programmeOn: boolean;
  lateCodeDays: number;
  now: Date;
}): AttachCheck {
  const { referee, referrer } = input;
  if (!input.programmeOn) {
    return { ok: false, code: "REFERRALS_OFF", message: "Invite codes aren't running right now." };
  }
  if (!referrer || referrer.blocked || referrer.role !== "STUDENT") {
    return {
      ok: false,
      code: "REFERRAL_CODE_UNKNOWN",
      message: "We couldn't find that invite code. Check it with your friend and try again.",
    };
  }
  if (referee.role !== "STUDENT") {
    return { ok: false, code: "REFERRAL_STUDENTS_ONLY", message: "Invite codes are for student accounts." };
  }
  if (referee.alreadyReferred) {
    return { ok: false, code: "REFERRAL_ALREADY_USED", message: "Your account already has an invite code." };
  }
  const sameEmail = canonicalEmail(referee.email) === canonicalEmail(referrer.email);
  const samePhone = Boolean(referee.phone) && referee.phone === referrer.phone;
  if (referee.id === referrer.id || sameEmail || samePhone) {
    return {
      ok: false,
      code: "REFERRAL_SELF",
      message: "That's your own code. Share it with a friend instead.",
    };
  }
  const ageDays = (input.now.getTime() - referee.createdAt.getTime()) / 86_400_000;
  if (referee.hasPaidBooking || ageDays > input.lateCodeDays) {
    return {
      ok: false,
      code: "REFERRAL_TOO_LATE",
      message: `Invite codes work for new accounts, within ${input.lateCodeDays} days of signing up and before the first paid session.`,
    };
  }
  return { ok: true };
}

/** Configured discount, capped so a session never drops below half price. */
export function discountForFee(fee: number, configured: number): number {
  if (configured <= 0 || fee <= 0) return 0;
  return Math.min(configured, percentOfTaka(fee, MAX_DISCOUNT_PERCENT_OF_FEE));
}

/**
 * A discount stays used unless the session never happened and the student got
 * everything back (hold expired, payment rejected, tutor or team cancelled,
 * an early student cancellation with a full refund).
 */
export function discountReleased(booking: {
  status: BookingStatus;
  cancellationReason: CancellationReason | null;
}): boolean {
  if (booking.status !== "CANCELLED" && booking.status !== "EXPIRED") return false;
  return !(DISCOUNT_KEPT_REASONS as readonly string[]).includes(
    booking.cancellationReason ?? "",
  );
}

/**
 * Reasons to hold a reward for a person to check instead of granting it at
 * once (Uber and Airbnb hold rewards on matching devices or payment details;
 * the nearest thing here is the bKash number money came from).
 */
export function referralHoldReasons(input: {
  refereePaidFrom: ReadonlyArray<string | null>;
  referrerPhone: string | null;
  referrerPaidFrom: ReadonlyArray<string | null>;
  refereeOnWatch: boolean;
  referrerOnWatch: boolean;
}): string[] {
  const reasons: string[] = [];
  const theirs = new Set(
    [input.referrerPhone, ...input.referrerPaidFrom].filter(
      (value): value is string => Boolean(value),
    ),
  );
  if (input.refereePaidFrom.some((phone) => phone && theirs.has(phone))) {
    reasons.push("The friend paid from a bKash number the inviter uses.");
  }
  if (input.refereeOnWatch || input.referrerOnWatch) {
    reasons.push("One of the two accounts is on fraud watch.");
  }
  return reasons;
}
