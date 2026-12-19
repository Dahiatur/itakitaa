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

export type FailedLoginState =
  | { locked: false; failedLoginCount: number }
  | { locked: true; failedLoginCount: 0; lockedUntil: Date };

/**
 * What to store after one more wrong password. `lastChangeAt` is the row's
 * updatedAt: if nothing touched the account within the window, earlier
 * failures are stale and the count starts again.
 */
export function nextFailedLoginState(
  user: { failedLoginCount: number; updatedAt: Date },
  now: Date,
): FailedLoginState {
  const windowStart = now.getTime() - LOGIN_FAILURE_WINDOW_MINUTES * 60_000;
  const previous = user.updatedAt.getTime() < windowStart ? 0 : user.failedLoginCount;
  const failedLoginCount = previous + 1;

  if (failedLoginCount >= LOGIN_LOCK_FAILURES) {
    return {
      locked: true,
      failedLoginCount: 0,
      lockedUntil: new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60_000),
    };
  }
  return { locked: false, failedLoginCount };
}

export function isLoginLocked(
  user: { lockedUntil: Date | null },
  now: Date,
): boolean {
  return Boolean(user.lockedUntil && user.lockedUntil.getTime() > now.getTime());
}
