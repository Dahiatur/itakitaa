import { describe, expect, it } from "vitest";
import {
  decideGoogleSignIn,
  parseGoogleProfile,
  safeNextPath,
  sessionCutoff,
  type GoogleIdentity,
  type GoogleLinkCandidate,
} from "@/lib/google-auth";
import { googleSignupSchema } from "@/lib/validation/auth";

const now = new Date("2026-12-10T12:00:00.500Z");

const identity: GoogleIdentity = {
  sub: "google-123",
  email: "rafi@example.test",
  emailVerified: true,
  name: "Rafi",
};

function candidate(overrides: Partial<GoogleLinkCandidate> = {}): GoogleLinkCandidate {
  return {
    id: "user-1",
    googleId: null,
    emailVerifiedAt: new Date("2026-12-01T00:00:00Z"),
    isBanned: false,
    suspendedUntil: null,
    ...overrides,
  };
}

describe("parseGoogleProfile", () => {
  it("reads and lower-cases the Google profile", () => {
    expect(
      parseGoogleProfile({
        sub: "abc",
        email: "Rafi@Example.TEST",
        email_verified: true,
        name: " Rafi Islam ",
      }),
    ).toEqual({ sub: "abc", email: "rafi@example.test", emailVerified: true, name: "Rafi Islam" });
  });

  it("treats a missing email_verified as unverified and falls back to the email name", () => {
    expect(parseGoogleProfile({ sub: "abc", email: "x@example.test" })).toEqual({
      sub: "abc",
      email: "x@example.test",
      emailVerified: false,
      name: "x",
    });
  });

  it("rejects profiles without an id or email", () => {
    expect(parseGoogleProfile(null)).toBeNull();
    expect(parseGoogleProfile({ email: "x@example.test" })).toBeNull();
    expect(parseGoogleProfile({ sub: "abc" })).toBeNull();
  });
});

describe("decideGoogleSignIn", () => {
  it("refuses an email Google has not verified", () => {
    expect(
      decideGoogleSignIn({ ...identity, emailVerified: false }, null, candidate(), now),
    ).toEqual({ kind: "reject", reason: "GoogleEmailUnverified" });
  });

  it("asks a new person to finish signing up", () => {
    expect(decideGoogleSignIn(identity, null, null, now)).toEqual({ kind: "signup" });
  });

  it("signs in an account already linked to this Google id", () => {
    const linked = candidate({ googleId: "google-123" });
    expect(decideGoogleSignIn(identity, linked, linked, now)).toEqual({
      kind: "signIn",
      userId: "user-1",
    });
  });

  it("links an existing account with the same email", () => {
    expect(decideGoogleSignIn(identity, null, candidate(), now)).toEqual({
      kind: "link",
      userId: "user-1",
      claimUnverified: false,
    });
  });

  it("claims an unverified account so a squatter's password stops working", () => {
    expect(
      decideGoogleSignIn(identity, null, candidate({ emailVerifiedAt: null }), now),
    ).toEqual({ kind: "link", userId: "user-1", claimUnverified: true });
  });

  it("refuses when the email belongs to an account linked to another Google id", () => {
    expect(
      decideGoogleSignIn(identity, null, candidate({ googleId: "google-999" }), now),
    ).toEqual({ kind: "reject", reason: "GoogleMismatch" });
  });

  it("keeps banned and suspended accounts out", () => {
    expect(
      decideGoogleSignIn(identity, null, candidate({ isBanned: true }), now),
    ).toEqual({ kind: "reject", reason: "GoogleBlocked" });
    expect(
      decideGoogleSignIn(
        identity,
        candidate({ googleId: "google-123", suspendedUntil: new Date("2026-12-11T00:00:00Z") }),
        null,
        now,
      ),
    ).toEqual({ kind: "reject", reason: "GoogleBlocked" });
    expect(
      decideGoogleSignIn(
        identity,
        null,
        candidate({ suspendedUntil: new Date("2026-12-09T00:00:00Z") }),
        now,
      ),
    ).toMatchObject({ kind: "link" });
  });
});

describe("session helpers", () => {
  it("rounds the session cutoff down to a whole second", () => {
    expect(sessionCutoff(now).toISOString()).toBe("2026-12-10T12:00:00.000Z");
  });

  it("only allows same-site next paths", () => {
    expect(safeNextPath("/book/rafi")).toBe("/book/rafi");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath(undefined)).toBe("/dashboard");
  });
});

describe("googleSignupSchema", () => {
  it("accepts a student with a Bangladeshi number", () => {
    const parsed = googleSignupSchema("rafi@gmail.com").parse({
      role: "STUDENT",
      name: "Rafi",
      phone: "+8801712345678",
    });
    expect(parsed.phone).toBe("01712345678");
  });

  it("needs a university Google account to tutor", () => {
    const result = googleSignupSchema("rafi@gmail.com").safeParse({
      role: "TUTOR",
      name: "Rafi",
      phone: "01712345678",
      gender: "MALE",
      department: "EEE",
      year: 3,
    });
    expect(result.success).toBe(false);
  });

  it("accepts a tutor with a university email and study details", () => {
    const result = googleSignupSchema("rafi@student.sust.edu.bd").safeParse({
      role: "TUTOR",
      name: "Rafi",
      phone: "01712345678",
      gender: "MALE",
      department: "EEE",
      year: 3,
    });
    expect(result.success).toBe(true);
  });
});
