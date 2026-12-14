/**
 * Admin panel step 4 (D065): people and safety. Pure rules and helpers, so the
 * pages, route handlers and tests share one source.
 */

import { chatReportCategoryLabels, type ChatReportCategory } from "@/config/chat";
import { LOW_RATING_THRESHOLD, strikeTypeLabels, type StrikeTypeValue } from "@/config/reviews";
import { REPEAT_FLAG_THRESHOLD } from "@/lib/flags";

/* ------------------------------------------------------------------ */
/* Tutor verification                                                  */
/* ------------------------------------------------------------------ */

/**
 * What a person checks by eye before approving a tutor. The automatic checks
 * (photo, bio, rate, email verified...) stay in `getTutorApprovalBlockers`;
 * these are the judgement calls the server can't make, so the admin ticks
 * each one and the ticks go into the audit row.
 */
export const TUTOR_REVIEW_CHECKS = [
  {
    key: "identity",
    label: "Photo and name look like a real student",
    hint: "A clear face, the same name as the university email.",
  },
  {
    key: "university",
    label: "University email matches the university and department",
    hint: "The email domain belongs to the university they chose.",
  },
  {
    key: "demo",
    label: "Demo video watched",
    hint: "Clear sound, they explain a topic from their courses.",
  },
  {
    key: "courses",
    label: "Courses fit their department and year",
    hint: "No courses they can't have taken yet.",
  },
  {
    key: "contact",
    label: "No outside contact details in the bio or video",
    hint: "No phone, WhatsApp, bKash or social handles.",
  },
] as const;

export type TutorReviewCheckKey = (typeof TUTOR_REVIEW_CHECKS)[number]["key"];

export const TUTOR_REVIEW_CHECK_KEYS = TUTOR_REVIEW_CHECKS.map(
  (check) => check.key,
) as unknown as readonly [TutorReviewCheckKey, ...TutorReviewCheckKey[]];

/** Labels of the checks not ticked yet, in display order. */
export function missingReviewChecks(
  ticked: readonly string[],
): string[] {
  const set = new Set(ticked);
  return TUTOR_REVIEW_CHECKS.filter((check) => !set.has(check.key)).map(
    (check) => check.label,
  );
}

/**
 * Ready-made notes for "Ask for changes". The admin picks one, edits it if
 * needed, and the tutor receives exactly the final text.
 */
export const TUTOR_CHANGE_TEMPLATES = [
  {
    key: "photo",
    label: "Photo unclear",
    text: "Your profile photo is too unclear for students to recognise you. Please upload a clear, well-lit photo of your face and submit again.",
  },
  {
    key: "demo",
    label: "Demo video",
    text: "We couldn't follow your demo video. Please record 2 to 5 minutes explaining one topic from your courses, with clear sound, and submit again.",
  },
  {
    key: "courses",
    label: "Courses don't fit",
    text: "Some of the courses you listed don't match your department or year. Please keep only courses you have completed and submit again.",
  },
  {
    key: "contact",
    label: "Contact details",
    text: "Your profile includes contact details (phone, WhatsApp, bKash or social media). For everyone's safety all contact stays on itakitaa. Please remove them and submit again.",
  },
  {
    key: "bio",
    label: "Bio too thin",
    text: "Your bio doesn't yet tell students how you teach. Please add a few lines on your experience and how a session with you works, then submit again.",
  },
  {
    key: "university",
    label: "University email",
    text: "Your sign-up email doesn't match the university you selected. Please make sure your university and department are correct, then submit again.",
  },
] as const;

/* ------------------------------------------------------------------ */
/* Account list filters                                                */
/* ------------------------------------------------------------------ */

export const USER_LIST_PAGE_SIZE = 30;

export type UserStatusFilter = "active" | "suspended" | "banned" | "fraud";
export type PhoneFilter = "verified" | "unverified";

export type UserListFilters = {
  q: string;
  role: "STUDENT" | "TUTOR" | "ADMIN" | null;
  status: UserStatusFilter | null;
  phone: PhoneFilter | null;
  university: string;
  from: string | null;
  to: string | null;
  page: number;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function pick<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

export function parseUserListFilters(
  params: Record<string, string | string[] | undefined>,
): UserListFilters {
  const one = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const date = (key: string) => {
    const value = one(key)?.trim() ?? "";
    return DATE_RE.test(value) ? value : null;
  };
  const page = Number.parseInt(one("page") ?? "1", 10);

  return {
    q: (one("q") ?? "").trim().slice(0, 100),
    role: pick(one("role"), ["STUDENT", "TUTOR", "ADMIN"] as const),
    status: pick(one("status"), ["active", "suspended", "banned", "fraud"] as const),
    phone: pick(one("phone"), ["verified", "unverified"] as const),
    university: (one("university") ?? "").trim().slice(0, 100),
    from: date("from"),
    to: date("to"),
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
  };
}

/* ------------------------------------------------------------------ */
/* Account timeline                                                    */
/* ------------------------------------------------------------------ */

export type TimelineTone = "neutral" | "brand" | "warning" | "highlight";

export type TimelineEvent = {
  at: Date;
  kind:
    | "account"
    | "booking"
    | "payment"
    | "refund"
    | "report"
    | "flag"
    | "strike"
    | "review"
    | "note"
    | "admin";
  title: string;
  detail?: string | null;
  href?: string | null;
  tone: TimelineTone;
};

export type TimelineSource = {
  createdAt: Date;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  bookings: {
    id: string;
    code: string;
    courseName: string;
    createdAt: Date;
    withName: string;
    asTutor: boolean;
    payment: {
      status: string;
      amountDue: number;
      submittedAt: Date | null;
      confirmedAt: Date | null;
    } | null;
    refunds: { amount: number; status: string; createdAt: Date; processedAt: Date | null }[];
  }[];
  reportsMade: { id: string; category: string; createdAt: Date; againstName: string; bookingId: string }[];
  reportsAgainst: { id: string; category: string; createdAt: Date; byName: string; bookingId: string }[];
  flags: { id: string; type: string; createdAt: Date; bookingId: string | null }[];
  strikes: { id: string; type: string; reason: string; createdAt: Date }[];
  reviews: { id: string; rating: number; createdAt: Date; aboutName: string }[];
  notes: { id: string; body: string; createdAt: Date; authorName: string | null }[];
  audit: { id: string; action: string; createdAt: Date; actorName: string | null }[];
};

/** Audit actions already shown by a richer event above, so they aren't doubled. */
const AUDIT_SHOWN_ELSEWHERE = new Set(["STRIKE_ISSUED", "ADMIN_NOTE_ADDED"]);

export function humanizeAction(action: string): string {
  const words = action.toLowerCase().replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function taka(amount: number): string {
  return `৳${amount.toLocaleString("en-US")}`;
}

/**
 * Everything that happened to one account, newest first: sign-up and
 * verifications, bookings, payments and refunds, reports, flags, strikes,
 * reviews, private notes and admin actions.
 */
export function buildUserTimeline(source: TimelineSource, limit = 40): TimelineEvent[] {
  const events: TimelineEvent[] = [
    { at: source.createdAt, kind: "account", title: "Signed up", tone: "neutral" },
  ];
  if (source.emailVerifiedAt) {
    events.push({ at: source.emailVerifiedAt, kind: "account", title: "Email verified", tone: "brand" });
  }
  if (source.phoneVerifiedAt) {
    events.push({ at: source.phoneVerifiedAt, kind: "account", title: "Phone verified", tone: "brand" });
  }

  for (const b of source.bookings) {
    const href = `/admin/bookings/${b.id}`;
    events.push({
      at: b.createdAt,
      kind: "booking",
      title: b.asTutor ? `Booked by ${b.withName}` : `Booked ${b.withName}`,
      detail: `${b.code} · ${b.courseName}`,
      href,
      tone: "neutral",
    });
    if (b.payment?.submittedAt) {
      events.push({
        at: b.payment.submittedAt,
        kind: "payment",
        title: `Payment sent, ${taka(b.payment.amountDue)}`,
        detail: b.code,
        href,
        tone: "neutral",
      });
    }
    if (b.payment?.confirmedAt) {
      events.push({
        at: b.payment.confirmedAt,
        kind: "payment",
        title: `Payment confirmed, ${taka(b.payment.amountDue)}`,
        detail: b.code,
        href,
        tone: "brand",
      });
    }
    for (const r of b.refunds) {
      events.push({
        at: r.processedAt ?? r.createdAt,
        kind: "refund",
        title: r.processedAt ? `Refund sent, ${taka(r.amount)}` : `Refund due, ${taka(r.amount)}`,
        detail: b.code,
        href,
        tone: r.processedAt ? "neutral" : "highlight",
      });
    }
  }

  for (const r of source.reportsMade) {
    events.push({
      at: r.createdAt,
      kind: "report",
      title: `Reported ${r.againstName}`,
      detail: chatReportCategoryLabels[r.category as ChatReportCategory] ?? r.category,
      href: `/admin/bookings/${r.bookingId}#chat`,
      tone: "neutral",
    });
  }
  for (const r of source.reportsAgainst) {
    events.push({
      at: r.createdAt,
      kind: "report",
      title: `Reported by ${r.byName}`,
      detail: chatReportCategoryLabels[r.category as ChatReportCategory] ?? r.category,
      href: `/admin/bookings/${r.bookingId}#chat`,
      tone: "warning",
    });
  }
  for (const f of source.flags) {
    events.push({
      at: f.createdAt,
      kind: "flag",
      title: "Chat message flagged",
      detail: humanizeAction(f.type),
      href: f.bookingId ? `/admin/bookings/${f.bookingId}#chat` : null,
      tone: "warning",
    });
  }
  for (const s of source.strikes) {
    events.push({ at: s.createdAt, kind: "strike", title: `Strike: ${strikeTypeLabels[s.type as StrikeTypeValue] ?? s.type}`, detail: s.reason, tone: "warning" });
  }
  for (const r of source.reviews) {
    events.push({
      at: r.createdAt,
      kind: "review",
      title: `Rated ${r.aboutName} ${r.rating} / 5`,
      tone: r.rating <= LOW_RATING_THRESHOLD ? "highlight" : "neutral",
    });
  }
  for (const n of source.notes) {
    events.push({
      at: n.createdAt,
      kind: "note",
      title: `Note by ${n.authorName ?? "a former admin"}`,
      detail: n.body,
      tone: "highlight",
    });
  }
  for (const a of source.audit) {
    if (AUDIT_SHOWN_ELSEWHERE.has(a.action)) continue;
    events.push({
      at: a.createdAt,
      kind: "admin",
      title: humanizeAction(a.action),
      detail: a.actorName ? `by ${a.actorName}` : "automatic",
      tone: "neutral",
    });
  }

  return events
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Safety inbox                                                        */
/* ------------------------------------------------------------------ */

export type SafetyCaseCounts = {
  openFlags: number;
  /** Flagged messages in the repeat window, any status. */
  recentFlags: number;
  openReports: number;
  lowRatings: number;
  activeStrikes: number;
  fraudWatch: boolean;
};

/**
 * Who to look at first. Fraud watch, then repeat flaggers, then by weight:
 * a report counts most, then a low rating, then an open flag; active strikes
 * break ties. Pure so the order is tested.
 */
export function safetyCaseScore(c: SafetyCaseCounts): number {
  const repeat = c.recentFlags >= REPEAT_FLAG_THRESHOLD;
  return (
    (c.fraudWatch ? 10_000 : 0) +
    (repeat ? 1_000 : 0) +
    c.openReports * 30 +
    c.lowRatings * 20 +
    c.openFlags * 10 +
    c.activeStrikes * 5
  );
}

export function isRepeatCase(c: SafetyCaseCounts): boolean {
  return c.recentFlags >= REPEAT_FLAG_THRESHOLD;
}

export function hasOpenSafetyWork(c: SafetyCaseCounts): boolean {
  return c.openFlags + c.openReports + c.lowRatings > 0;
}

/** A low rating stays in the safety inbox this long unless it's hidden. */
export const SAFETY_LOW_RATING_DAYS = 30;

export function safetyLowRatingSince(now: Date): Date {
  return new Date(now.getTime() - SAFETY_LOW_RATING_DAYS * 24 * 60 * 60 * 1000);
}

/* ------------------------------------------------------------------ */
/* Tutor list views                                                    */
/* ------------------------------------------------------------------ */

export const TUTOR_VIEWS = {
  waiting: { label: "Waiting for review", statuses: ["PENDING_REVIEW"] },
  live: { label: "Live", statuses: ["APPROVED"] },
  changes: { label: "Changes asked", statuses: ["REJECTED"] },
  paused: { label: "Paused", statuses: ["SUSPENDED"] },
  drafts: { label: "Drafts", statuses: ["DRAFT"] },
} as const;

export type TutorView = keyof typeof TUTOR_VIEWS;

export function parseTutorView(value: unknown): TutorView {
  return typeof value === "string" && Object.hasOwn(TUTOR_VIEWS, value) ? (value as TutorView) : "waiting";
}
