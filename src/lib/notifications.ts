import type { EmailType } from "@prisma/client";
import { DateTime } from "luxon";

/**
 * The navbar bell (D093). Nothing is written when an event happens: the feed
 * is read from what the platform already records (the email log, chat,
 * disputes, tutor reviews, admin queues). These are the pure rules.
 */

export type NotificationKind = "booking" | "money" | "chat" | "alert" | "account" | "todo";

export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string | null;
  href: string;
  /** ISO time shown to the reader; null for a to-do, which is a live state. */
  at: string | null;
  unread: boolean;
};

export type NotificationFeed = {
  items: NotificationItem[];
  unread: number;
  /** Server time of this read; sent back when the reader opens the bell. */
  asOf: string;
};

export const NOTIFICATION_DAYS = 30;
export const NOTIFICATION_LIMIT = 20;

type EmailRule = { kind: NotificationKind; title: string; href?: string; hash?: string };

/**
 * Types left out on purpose: sign-up and password links, the parent's consent
 * email, and the team's alerts (admins get live queue counts instead).
 */
const EMAIL_RULES: Partial<Record<EmailType, EmailRule>> = {
  PAYMENT_CONFIRMED: { kind: "booking", title: "Session confirmed" },
  PAYMENT_REJECTED: { kind: "alert", title: "Your payment couldn't be verified" },
  BOOKING_CANCELLED: { kind: "alert", title: "Session cancelled" },
  BOOKING_RESCHEDULED: { kind: "booking", title: "Session moved to a new time" },
  REMINDER_24H: { kind: "booking", title: "Session reminder" },
  REMINDER_2H: { kind: "booking", title: "Session reminder: starting soon" },
  COMPLETION_PROMPT: { kind: "booking", title: "Confirm your session happened" },
  REVIEW_REQUEST: { kind: "booking", title: "Leave a review" },
  SESSION_NOTES: { kind: "booking", title: "Session notes are ready", hash: "#notes" },
  MATERIALS_ADDED: { kind: "booking", title: "New class materials" },
  REFUND_ISSUED: { kind: "money", title: "Refund sent" },
  PAYOUT_SENT: { kind: "money", title: "Payout sent", href: "/tutor/payouts" },
  PAYOUT_BATCH_SENT: { kind: "money", title: "Payout sent", href: "/tutor/payouts" },
  PAYOUT_NUMBER_CONFIRM: { kind: "account", title: "Check your email to confirm your payout number", href: "/tutor/payouts" },
  PAYOUT_NUMBER_CHANGED: { kind: "alert", title: "Your payout number changed", href: "/tutor/payouts" },
  PAYOUT_NUMBER_MISSING: { kind: "alert", title: "Add your bKash number to get paid", href: "/tutor/payouts" },
  REFERRAL_REWARD: { kind: "money", title: "You earned a referral reward", href: "/account/invite" },
  TUTOR_WARNING: { kind: "alert", title: "A warning from the itakitaa team", href: "/dashboard" },
};

export const NOTIFICATION_EMAIL_TYPES = Object.keys(EMAIL_RULES) as EmailType[];

export function emailNotification(log: {
  type: EmailType;
  dedupeKey: string;
  bookingId: string | null;
}): { kind: NotificationKind; title: string; href: string } | null {
  const rule = EMAIL_RULES[log.type];
  // The parent's copy of session notes is logged under the student (D069).
  if (!rule || log.dedupeKey.endsWith("_parent")) return null;
  // A group-class tutor's reminder carries one seat's booking; send them to the class list.
  const classReminder = log.dedupeKey.startsWith("cohort:") && log.dedupeKey.endsWith("_tutor");
  const href =
    rule.href ??
    (classReminder
      ? "/tutor/classes"
      : log.bookingId
        ? `/bookings/${log.bookingId}${rule.hash ?? ""}`
        : "/dashboard");
  return { kind: rule.kind, title: rule.title, href };
}

export function notificationTime(at: Date): string {
  return DateTime.fromJSDate(at, { zone: "Asia/Dhaka" }).setLocale("en").toFormat("d LLL, h:mm a");
}

/** Newest first, capped; to-dos stay on top. */
export function sortNotifications(items: NotificationItem[]): NotificationItem[] {
  const todos = items.filter((item) => item.at === null);
  const events = items
    .filter((item) => item.at !== null)
    .sort((a, b) => (b.at as string).localeCompare(a.at as string))
    .slice(0, NOTIFICATION_LIMIT);
  return [...todos, ...events];
}
