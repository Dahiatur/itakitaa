/**
 * Admin login rules (D080), kept free of database and crypto imports so the
 * proxy, the session check and the tests all share them.
 *
 * An admin login lasts 12 hours from the moment the two-factor code was
 * accepted (or from the password/Google step while the code is still owed),
 * however active the admin is. Students and tutors keep the 7-day login.
 */

export const ADMIN_SESSION_HOURS = 12;
export const ADMIN_SESSION_MS = ADMIN_SESSION_HOURS * 60 * 60 * 1000;

/** Wrong codes in a row before the code step pauses. */
export const ADMIN_CODE_MAX_FAILURES = 5;
export const ADMIN_CODE_LOCK_MINUTES = 15;

export const RECOVERY_CODE_COUNT = 10;

export const ADMIN_SESSION_ENDED_MESSAGE =
  "For safety, admin logins last 12 hours. Please log in again.";

export type AdminSessionClaims = {
  role?: string;
  /** When the password or Google step finished, in ms. */
  authAt?: number;
  /** When the two-factor code was accepted, in ms. */
  adminVerifiedAt?: number;
};

export type AdminSessionState = "not-admin" | "verified" | "needs-code" | "expired";

export function adminSessionState(claims: AdminSessionClaims, now: number): AdminSessionState {
  if (claims.role !== "ADMIN") return "not-admin";
  // Sessions from before D080 carry no login time: they end once.
  const startedAt = claims.adminVerifiedAt ?? claims.authAt;
  if (typeof startedAt !== "number" || now - startedAt >= ADMIN_SESSION_MS) return "expired";
  return typeof claims.adminVerifiedAt === "number" ? "verified" : "needs-code";
}

/** When the admin login ends, for the Security page. */
export function adminSessionEndsAt(claims: AdminSessionClaims): Date | null {
  const startedAt = claims.adminVerifiedAt ?? claims.authAt;
  return typeof startedAt === "number" ? new Date(startedAt + ADMIN_SESSION_MS) : null;
}

/** Where an admin who still owes a code or whose login ended is sent. */
export function adminCodePath(next: string): string {
  return `/login/admin?next=${encodeURIComponent(next)}`;
}

/** Recovery codes look like "k7dq-m3xa": lower case, no 0/o/1/l/i. */
export const RECOVERY_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function normalizeRecoveryCode(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function formatRecoveryCode(raw: string): string {
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function looksLikeRecoveryCode(input: string): boolean {
  const clean = normalizeRecoveryCode(input);
  return clean.length === 8 && [...clean].every((c) => RECOVERY_CODE_ALPHABET.includes(c));
}

/** The state of a NextAuth session right now. */
export function adminStateNow(session: {
  user?: { role?: string };
  authAt?: number;
  adminVerifiedAt?: number;
}): AdminSessionState {
  return adminSessionState(
    { role: session.user?.role, authAt: session.authAt, adminVerifiedAt: session.adminVerifiedAt },
    Date.now(),
  );
}
