import { describe, expect, it } from "vitest";
import { getSmtpConfig } from "@/lib/env";
import { smtpFromAddress } from "@/lib/email/provider";
import { evaluateLaunchReadiness } from "@/lib/launch-readiness";
import { changePasswordSchema } from "@/lib/validation/auth";

describe("SMTP email provider (D063)", () => {
  it("defaults to Gmail on 465 and strips spaces from an app password", () => {
    const config = getSmtpConfig({
      SMTP_USER: "itakitaa.com@gmail.com",
      SMTP_PASS: "abcd efgh ijkl mnop",
    });
    expect(config).toEqual({
      host: "smtp.gmail.com",
      port: 465,
      user: "itakitaa.com@gmail.com",
      pass: "abcdefghijklmnop",
    });
  });

  it("throws when the user or password is missing", () => {
    expect(() =>
      getSmtpConfig({ SMTP_USER: "a@gmail.com" }),
    ).toThrow(/SMTP_USER and SMTP_PASS/);
  });

  it("keeps the display name but sends from the SMTP account on another domain", () => {
    expect(smtpFromAddress("itakitaa <hello@itakitaa.com>", "itakitaa.com@gmail.com")).toBe(
      '"itakitaa" <itakitaa.com@gmail.com>',
    );
    expect(
      smtpFromAddress("itakitaa <itakitaa.com@gmail.com>", "itakitaa.com@gmail.com"),
    ).toBe("itakitaa <itakitaa.com@gmail.com>");
    expect(smtpFromAddress("hello@itakitaa.com", "x@gmail.com")).toBe('"itakitaa" <x@gmail.com>');
  });

  it("accepts smtp with credentials in the launch check, and fails without them", () => {
    const base = {
      EMAIL_PROVIDER: "smtp",
      EMAIL_FROM: "itakitaa <itakitaa.com@gmail.com>",
    };
    const ok = evaluateLaunchReadiness(
      { ...base, SMTP_USER: "itakitaa.com@gmail.com", SMTP_PASS: "abcdefghijklmnop" },
      { production: true },
    );
    expect(ok.checks.find((c) => c.id === "email-provider")?.status).toBe("pass");
    expect(ok.checks.find((c) => c.id === "smtp-credentials")?.status).toBe("pass");
    expect(ok.checks.find((c) => c.id === "resend-key")).toBeUndefined();

    const missing = evaluateLaunchReadiness(base, { production: true });
    expect(missing.checks.find((c) => c.id === "smtp-credentials")?.status).toBe("fail");
  });
});

describe("change password validation", () => {
  it("needs the current password and an 8+ character new one", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "", newPassword: "longenough" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "short" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "longenough" }).success).toBe(true);
  });
});
