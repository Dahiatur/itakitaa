import { PAYMENT_REVIEW_HOURS } from "@/config/payments";

/**
 * How much of a submitted payment's review window is left (D061). The cron
 * expires the booking and queues a full refund when the window closes, so the
 * queue shows this clock on every row.
 */

export type ReviewTimerState = "ok" | "soon" | "overdue";

export type ReviewTimer = {
  state: ReviewTimerState;
  /** "7h 12m left", "42m left", "Overdue by 1h 5m". */
  label: string;
  /** 0 when just submitted, 1 when the window has closed. */
  elapsed: number;
  expiresAt: Date;
};

/** Under this many minutes left, the row turns margin red. */
export const REVIEW_SOON_MINUTES = 120;

function duration(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function paymentReviewTimer(input: {
  submittedAt: Date | null;
  expiresAt: Date | null;
  now?: Date;
}): ReviewTimer | null {
  const now = input.now ?? new Date();
  const windowMs = PAYMENT_REVIEW_HOURS * 3_600_000;
  const expiresAt =
    input.expiresAt ??
    (input.submittedAt ? new Date(input.submittedAt.getTime() + windowMs) : null);
  if (!expiresAt) return null;

  const left = expiresAt.getTime() - now.getTime();
  const elapsed = Math.min(1, Math.max(0, 1 - left / windowMs));

  if (left <= 0) {
    return { state: "overdue", label: `Overdue by ${duration(-left)}`, elapsed: 1, expiresAt };
  }
  return {
    state: left <= REVIEW_SOON_MINUTES * 60_000 ? "soon" : "ok",
    label: `${duration(left)} left`,
    elapsed,
    expiresAt,
  };
}
