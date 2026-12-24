/**
 * Password lockout rules (D079). Ten wrong passwords lock the password login
 * for 15 minutes. Google sign-in and a password reset still work, so the
 * owner always has a way in.
 */

export const LOGIN_LOCK_FAILURES = 10;
export const LOGIN_LOCK_MINUTES = 15;
/** Failures older than this stop counting, so slow guessing never adds up. */
export const LOGIN_FAILURE_WINDOW_MINUTES = 60;

export const ACCOUNT_LOCKED_MESSAGE =
  "Too many wrong passwords, so password login is paused for 15 minutes. Wait, reset your password, or log in with Google.";

/** Failures from before this moment no longer count. */
export function failureWindowStart(now: Date): Date {
  return new Date(now.getTime() - LOGIN_FAILURE_WINDOW_MINUTES * 60_000);
}

export function lockEnd(now: Date): Date {
  return new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60_000);
}

export function isLoginLocked(
  user: { lockedUntil: Date | null },
  now: Date,
): boolean {
  return Boolean(user.lockedUntil && user.lockedUntil.getTime() > now.getTime());
}
