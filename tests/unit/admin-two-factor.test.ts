import { describe, expect, it } from "vitest";
import {
  ADMIN_SESSION_MS,
  adminCodePath,
  adminSessionEndsAt,
  adminSessionState,
  formatRecoveryCode,
  looksLikeRecoveryCode,
  normalizeRecoveryCode,
} from "@/lib/admin-session";
import { ADMIN_PERMISSIONS, roleCan } from "@/lib/admin-roles";
import {
  base32Decode,
  base32Encode,
  generateTotpSecret,
  hotp,
  totpCode,
  totpStep,
  totpUri,
  verifyTotp,
} from "@/lib/totp";
import { keyedHash, openSecret, sealSecret } from "@/server/secret-box";

// RFC 4226 appendix D and RFC 6238 appendix B use this ASCII secret.
const RFC_SECRET = Buffer.from("12345678901234567890", "ascii");
const RFC_SECRET_BASE32 = base32Encode(RFC_SECRET);

describe("TOTP codes (D080)", () => {
  it("matches the RFC 4226 HOTP test values", () => {
    const expected = ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"];
    expected.forEach((code, counter) => expect(hotp(RFC_SECRET, counter)).toBe(code));
  });

  it("matches the RFC 6238 SHA-1 values, cut to 6 digits", () => {
    // RFC values are 8 digits: 94287082, 07081804, 14050471, 89005924.
    expect(totpCode(RFC_SECRET_BASE32, new Date(59 * 1000))).toBe("287082");
    expect(totpCode(RFC_SECRET_BASE32, new Date(1111111109 * 1000))).toBe("081804");
    expect(totpCode(RFC_SECRET_BASE32, new Date(1111111111 * 1000))).toBe("050471");
    expect(totpCode(RFC_SECRET_BASE32, new Date(1234567890 * 1000))).toBe("005924");
  });

  it("round-trips base32 and makes 160-bit secrets", () => {
    expect(base32Decode(RFC_SECRET_BASE32).equals(RFC_SECRET)).toBe(true);
    expect(RFC_SECRET_BASE32).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Decode(secret)).toHaveLength(20);
  });

  it("accepts one step of drift either side and no more", () => {
    const now = new Date(1_800_000_000_000);
    const step = totpStep(now);
    const at = (offset: number) => new Date(now.getTime() + offset * 30_000);
    expect(verifyTotp(RFC_SECRET_BASE32, totpCode(RFC_SECRET_BASE32, now), now)).toBe(step);
    expect(verifyTotp(RFC_SECRET_BASE32, totpCode(RFC_SECRET_BASE32, at(-1)), now)).toBe(step - 1);
    expect(verifyTotp(RFC_SECRET_BASE32, totpCode(RFC_SECRET_BASE32, at(1)), now)).toBe(step + 1);
    expect(verifyTotp(RFC_SECRET_BASE32, totpCode(RFC_SECRET_BASE32, at(-2)), now)).toBeNull();
    expect(verifyTotp(RFC_SECRET_BASE32, totpCode(RFC_SECRET_BASE32, at(2)), now)).toBeNull();
  });

  it("refuses a code that was already used, and malformed input", () => {
    const now = new Date(1_800_000_000_000);
    const code = totpCode(RFC_SECRET_BASE32, now);
    const step = verifyTotp(RFC_SECRET_BASE32, code, now);
    expect(verifyTotp(RFC_SECRET_BASE32, code, now, step)).toBeNull();
    expect(verifyTotp(RFC_SECRET_BASE32, "12345", now)).toBeNull();
    expect(verifyTotp(RFC_SECRET_BASE32, "abcdef", now)).toBeNull();
  });

  it("builds the otpauth link apps read", () => {
    const uri = totpUri({ secret: "ABC", account: "admin@example.test" });
    expect(uri).toBe(
      "otpauth://totp/itakitaa%3Aadmin%40example.test?secret=ABC&issuer=itakitaa&algorithm=SHA1&digits=6&period=30",
    );
  });
});

describe("secret box (D080)", () => {
  const key = Buffer.alloc(32, 1);

  it("encrypts and decrypts, with a fresh IV each time", () => {
    const a = sealSecret("JBSWY3DPEHPK3PXP", key);
    const b = sealSecret("JBSWY3DPEHPK3PXP", key);
    expect(a).not.toBe(b);
    expect(a).not.toContain("JBSWY3DP");
    expect(openSecret(a, key)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("refuses a changed value or another key", () => {
    const sealed = sealSecret("JBSWY3DPEHPK3PXP", key);
    const parts = sealed.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(openSecret(parts.join("."), key)).toBeNull();
    expect(openSecret(sealed, Buffer.alloc(32, 2))).toBeNull();
    expect(openSecret("garbage", key)).toBeNull();
  });

  it("hashes recovery codes with the key", () => {
    expect(keyedHash("abcd2345", key)).toBe(keyedHash("abcd2345", key));
    expect(keyedHash("abcd2345", key)).not.toBe(keyedHash("abcd2345", Buffer.alloc(32, 2)));
  });
});

describe("admin session rules (D080)", () => {
  const t0 = 1_800_000_000_000;

  it("leaves students and tutors alone", () => {
    expect(adminSessionState({ role: "STUDENT" }, t0)).toBe("not-admin");
    expect(adminSessionState({ role: "TUTOR", authAt: 0 }, t0)).toBe("not-admin");
  });

  it("asks an admin for the code after the password step", () => {
    expect(adminSessionState({ role: "ADMIN", authAt: t0 }, t0 + 60_000)).toBe("needs-code");
  });

  it("lets a verified admin in for 12 hours, then ends the login", () => {
    const claims = { role: "ADMIN", authAt: t0, adminVerifiedAt: t0 + 60_000 };
    expect(adminSessionState(claims, t0 + 60_000 + ADMIN_SESSION_MS - 1)).toBe("verified");
    expect(adminSessionState(claims, t0 + 60_000 + ADMIN_SESSION_MS)).toBe("expired");
    expect(adminSessionEndsAt(claims)?.getTime()).toBe(t0 + 60_000 + ADMIN_SESSION_MS);
  });

  it("does not extend the login with activity or let a code-less login wait forever", () => {
    expect(adminSessionState({ role: "ADMIN", authAt: t0 }, t0 + ADMIN_SESSION_MS)).toBe("expired");
  });

  it("ends admin sessions issued before D080 once", () => {
    expect(adminSessionState({ role: "ADMIN" }, t0)).toBe("expired");
  });

  it("sends admins to the code page with where they were going", () => {
    expect(adminCodePath("/admin/payments?tab=1")).toBe("/login/admin?next=%2Fadmin%2Fpayments%3Ftab%3D1");
  });
});

describe("recovery codes and permissions (D080)", () => {
  it("normalises what people type", () => {
    expect(normalizeRecoveryCode(" ABCD-2345 ")).toBe("abcd2345");
    expect(formatRecoveryCode("abcd2345")).toBe("abcd-2345");
    expect(looksLikeRecoveryCode("abcd-2345")).toBe(true);
    expect(looksLikeRecoveryCode("abcd-234")).toBe(false);
    expect(looksLikeRecoveryCode("abcd-01l5")).toBe(false);
  });

  it("lets only owners reset another admin's two-factor", () => {
    expect(ADMIN_PERMISSIONS).toContain("security.manage");
    expect(roleCan("OWNER", "security.manage")).toBe(true);
    for (const role of ["OPERATIONS", "FINANCE", "SUPPORT"] as const) {
      expect(roleCan(role, "security.manage")).toBe(false);
    }
  });
});
