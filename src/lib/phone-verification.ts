import { createHash, randomInt, timingSafeEqual } from "crypto";

/** Rules for SMS phone verification (D048). Pure, so they are unit tested. */
export const PHONE_CODE_LENGTH = 6;
export const PHONE_CODE_TTL_MINUTES = 10;
export const PHONE_CODE_MAX_ATTEMPTS = 5;
export const PHONE_CODE_COOLDOWN_SECONDS = 60;
export const PHONE_CODE_DAILY_LIMIT = 10;

export function generatePhoneCode(): string {
  return randomInt(0, 10 ** PHONE_CODE_LENGTH)
    .toString()
    .padStart(PHONE_CODE_LENGTH, "0");
}

/** Bound to the user so a code hash can't be replayed for another account. */
export function hashPhoneCode(userId: string, code: string): string {
  return createHash("sha256").update(`${userId}:${code}`).digest("hex");
}

export function phoneCodeMatches(
  userId: string,
  code: string,
  codeHash: string,
): boolean {
  const actual = Buffer.from(hashPhoneCode(userId, code), "hex");
  const expected = Buffer.from(codeHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function phoneCodeExpiry(now: Date): Date {
  return new Date(now.getTime() + PHONE_CODE_TTL_MINUTES * 60_000);
}

export function isPhoneCodeCoolingDown(lastSentAt: Date | null, now: Date): boolean {
  if (!lastSentAt) return false;
  return now.getTime() - lastSentAt.getTime() < PHONE_CODE_COOLDOWN_SECONDS * 1000;
}

export function phoneCodeText(code: string): string {
  return `${code} is your itakitaa login code. It expires in ${PHONE_CODE_TTL_MINUTES} minutes. Never share it with anyone.`;
}

/** Show 01712-345678 as 017••••5678 so the number isn't exposed on screen. */
export function maskPhone(phone: string): string {
  if (phone.length < 7) return phone;
  return `${phone.slice(0, 3)}••••${phone.slice(-4)}`;
}
