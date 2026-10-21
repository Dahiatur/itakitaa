/** Chat rules from the M6 plan. No database access lives here. */

/** A single message is capped so one paste cannot fill the transcript. */
export const CHAT_MESSAGE_MAX_LENGTH = 2000;

/** A report note is optional; keep it short and human. */
export const CHAT_REPORT_MAX_LENGTH = 1000;

export const chatReportCategories = [
  "HARASSMENT",
  "INAPPROPRIATE",
  "ACADEMIC_DISHONESTY",
  "SPAM",
  "OTHER",
] as const;

export type ChatReportCategory = (typeof chatReportCategories)[number];

/** Friendly labels used by the dialog and admin queue. */
export const chatReportCategoryLabels: Record<ChatReportCategory, string> = {
  HARASSMENT: "Harassment or threats",
  INAPPROPRIATE: "Inappropriate messages",
  ACADEMIC_DISHONESTY: "Academic dishonesty",
  SPAM: "Spam or advertising",
  OTHER: "Something else",
};

/** 20 messages per minute per user, checked in memory and against timestamps. */
export const CHAT_RATE_LIMIT = 20;
export const CHAT_RATE_WINDOW_MS = 60_000;

/** Polling fallback when Pusher is not configured. */
export const CHAT_POLL_INTERVAL_MS = 8_000;

/** Participants can read a terminal booking's transcript for seven days. */
export const CHAT_READ_ONLY_DAYS = 7;

/** Most recent messages returned to the chat panel. */
export const CHAT_MESSAGE_LIMIT = 200;
