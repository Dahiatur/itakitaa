/**
 * Referral programme rules (D070). The two amounts and the on/off switch are
 * admin settings; these are the defaults and the fixed guard rails.
 *
 * Shape follows the common double-sided pattern (Airbnb, Uber, Preply): the
 * friend gets money off their first session, and the inviter is rewarded only
 * after the friend has paid for and finished a real session.
 */

/** Default discount for the invited friend's first session, in taka. */
export const DEFAULT_FRIEND_DISCOUNT = 50;

/** Default reward for the inviter, taken off their next session, in taka. */
export const DEFAULT_REFERRER_REWARD = 50;

/** Admin range for both amounts. */
export const REFERRAL_AMOUNT_RANGE = { min: 0, max: 150 } as const;

/** A discount never takes more than this share off a session's price. */
export const MAX_DISCOUNT_PERCENT_OF_FEE = 50;

/** The friend's welcome discount lasts this long after signup. */
export const WELCOME_VALID_DAYS = 90;

/** The inviter's reward lasts this long after it is earned. */
export const REWARD_VALID_DAYS = 180;

/** A code can be added to an account up to this many days after signup. */
export const LATE_CODE_DAYS = 14;

/** Most rewards one person can earn. Further friends still get their discount. */
export const MAX_REWARDS_PER_PERSON = 20;

/** Cancellations where the student did not get a full refund: the discount stays used. */
export const DISCOUNT_KEPT_REASONS = [
  "STUDENT_4_24H",
  "STUDENT_1_4H",
  "STUDENT_LATE",
  "STUDENT_NO_SHOW",
] as const;
