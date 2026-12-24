/**
 * Pure rules for "Continue with Google" (D053). The service and NextAuth
 * callbacks do the database work; these functions decide what should happen.
 */

export type GoogleIdentity = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
};

export function parseGoogleProfile(profile: unknown): GoogleIdentity | null {
  if (!profile || typeof profile !== "object") return null;
  const value = profile as Record<string, unknown>;
  const sub = typeof value.sub === "string" ? value.sub.trim() : "";
  const email =
    typeof value.email === "string" ? value.email.trim().toLowerCase() : "";
  if (!sub || !email) return null;

  const name =
    typeof value.name === "string" && value.name.trim()
      ? value.name.trim().slice(0, 80)
      : email.split("@")[0];

  return {
    sub,
    email,
    // Google sends a boolean; older tokens sometimes send the string "true".
    emailVerified: value.email_verified === true || value.email_verified === "true",
    name,
  };
}

export type GoogleLinkCandidate = {
  id: string;
  googleId: string | null;
  emailVerifiedAt: Date | null;
  isBanned: boolean;
  suspendedUntil: Date | null;
};

export type GoogleRejectReason =
  | "GoogleEmailUnverified"
  | "GoogleBlocked"
  | "GoogleMismatch";

export type GoogleDecision =
  | { kind: "reject"; reason: GoogleRejectReason }
  | { kind: "signIn"; userId: string }
  | { kind: "link"; userId: string; claimUnverified: boolean }
  | { kind: "signup" };

/**
 * byGoogleId is the account already linked to this Google id; byEmail is the
 * account with the same email address. Linking by email is only safe because
 * Google has verified the address.
 */
export function decideGoogleSignIn(
  identity: GoogleIdentity,
  byGoogleId: GoogleLinkCandidate | null,
  byEmail: GoogleLinkCandidate | null,
  now: Date = new Date(),
): GoogleDecision {
  if (!identity.emailVerified) {
    return { kind: "reject", reason: "GoogleEmailUnverified" };
  }

  const target = byGoogleId ?? byEmail;
  if (!target) return { kind: "signup" };

  if (
    target.isBanned ||
    (target.suspendedUntil && target.suspendedUntil.getTime() > now.getTime())
  ) {
    return { kind: "reject", reason: "GoogleBlocked" };
  }

  if (byGoogleId) return { kind: "signIn", userId: byGoogleId.id };

  if (target.googleId && target.googleId !== identity.sub) {
    return { kind: "reject", reason: "GoogleMismatch" };
  }

  // Someone may have signed up with this address without owning it. The real
  // owner just proved it through Google, so the account becomes theirs and any
  // password or session set by the other person stops working.
  return {
    kind: "link",
    userId: target.id,
    claimUnverified: !target.emailVerifiedAt,
  };
}

/**
 * Sessions issued before this moment stop working. JWT `iat` is in whole
 * seconds, so round down to keep the session being issued right now valid.
 */
export function sessionCutoff(now: Date): Date {
  return new Date(Math.floor(now.getTime() / 1000) * 1000);
}

export function safeNextPath(value: string | null | undefined): string {
  // Browsers drop tabs and newlines and read "\" as "/", so any of them can
  // turn a path into another site's address (D096).
  if (value && value.startsWith("/") && !value.startsWith("//") && !/[\\\t\r\n]/.test(value)) {
    return value;
  }
  return "/dashboard";
}
