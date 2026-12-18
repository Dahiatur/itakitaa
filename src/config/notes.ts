/**
 * Session notes and parent updates (D069). Plain data so the rules can be
 * tested without a database.
 */

/** The tutor can edit a note for this many days after the session ends. */
export const NOTE_EDIT_DAYS = 7;

/** Field limits, in characters. */
export const NOTE_LIMITS = {
  topics: { min: 10, max: 1000 },
  progress: { max: 1000 },
  homework: { max: 600 },
  nextSteps: { max: 600 },
} as const;

/** A parent confirmation link works for this many days. */
export const PARENT_CONFIRM_DAYS = 7;

/** Parent invites a student can send per day (stops the form being used to spam). */
export const PARENT_INVITES_PER_DAY = 3;
