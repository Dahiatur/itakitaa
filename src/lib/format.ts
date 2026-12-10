/**
 * Display formatting for the UI edge. Money stays integer taka everywhere
 * else; only this layer turns it into text.
 */

export type UiLocale = "en" | "bn";

/** Star ratings stay hidden until a tutor has this many visible reviews. */
export const MIN_REVIEWS_FOR_RATING = 3;

const numberFormats: Record<UiLocale, Intl.NumberFormat> = {
  en: new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }),
  bn: new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 0 }),
};

export function formatTaka(amount: number, locale: UiLocale = "en"): string {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error(
      `formatTaka expects whole, non-negative taka, got ${amount}`,
    );
  }
  return `৳${numberFormats[locale].format(amount)}`;
}

export function shouldShowRating(reviewCount: number): boolean {
  return reviewCount >= MIN_REVIEWS_FOR_RATING;
}

export function seatsLeftLabel(capacity: number, taken: number): string {
  const total = Math.max(0, Math.floor(capacity));
  const used = Math.min(total, Math.max(0, Math.floor(taken)));
  const left = total - used;
  if (left === 0) return `Full · ${used} of ${total} seats taken`;
  return `${left} of ${total} seat${total === 1 ? "" : "s"} left`;
}
