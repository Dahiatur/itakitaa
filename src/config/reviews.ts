/**
 * Review and moderation policy. Kept as plain data so the API, admin UI, and
 * tests cannot drift apart.
 */

export const REVIEW_MIN_RATING = 1;
export const REVIEW_MAX_RATING = 5;

/** Optional written note. Long enough for a real story, short enough to read. */
export const REVIEW_COMMENT_MAX_LENGTH = 1000;

/** A visible rating at or below this is surfaced in the admin warning queue. */
export const LOW_RATING_THRESHOLD = 3;

/** How many visible reviews a public profile shows. */
export const PUBLIC_REVIEW_LIMIT = 20;

/** Only ask for a review within this window after completion. */
export const REVIEW_REQUEST_WINDOW_DAYS = 30;

export const REVIEW_HIDDEN_REASON_MAX_LENGTH = 600;

/** Maximum suspension length an admin can set in one action. */
export const SUSPENSION_MAX_DAYS = 365;
export const SUSPENSION_DEFAULT_DAYS = 7;

export const strikeTypes = [
  "WARNING",
  "NO_SHOW",
  "HARASSMENT",
  "ACADEMIC_DISHONESTY",
  "OTHER",
] as const;

export type StrikeTypeValue = (typeof strikeTypes)[number];

export const strikeTypeLabels: Record<StrikeTypeValue, string> = {
  WARNING: "Warning",
  NO_SHOW: "No-show",
  HARASSMENT: "Harassment",
  ACADEMIC_DISHONESTY: "Academic dishonesty",
  OTHER: "Other",
};

/** D097: set on a review held for a phone number. The student is not told. */
export const REVIEW_HELD_PHONE_REASON = "Held automatically: phone number in the note.";
