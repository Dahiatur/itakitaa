import { describe, expect, it } from "vitest";
import { applyEmailTheme, EMAIL_TOKENS, emailTheme } from "@/lib/email/theme";
import { resetPasswordEmail, verificationEmail } from "@/lib/email/templates";
import { DEFAULT_THEME } from "@/lib/theme";

const published = { brandColor: "#000000", bandColor: "#1f2937", cornerStyle: "sharp" as const };

describe("email theme (D064)", () => {
  it("maps the published design to email colours, corners and logo", () => {
    const theme = emailTheme(published, "https://itakitaa.vercel.app");
    expect(theme).toMatchObject({
      brand: "#000000",
      brandText: "#ffffff",
      band: "#1f2937",
      radius: "4px",
      logo: "https://itakitaa.vercel.app/api/email/logo?c=000000",
      logoOnBand: "https://itakitaa.vercel.app/api/email/logo?c=ffffff",
      site: "https://itakitaa.vercel.app",
    });
  });

  it("uses dark text on a light brand colour", () => {
    expect(emailTheme({ ...published, brandColor: "#ddf54a" }, "").brandText).toBe("#141a33");
  });

  it("falls back to the default look for a bad stored value", () => {
    const theme = emailTheme({ ...published, brandColor: "nope" }, "");
    expect(theme.brand).toBe(DEFAULT_THEME.brandColor);
  });

  it("fills every placeholder in the auth emails", () => {
    const theme = emailTheme(published, "https://itakitaa.vercel.app");
    for (const email of [
      resetPasswordEmail({ name: "Farhan", url: "https://itakitaa.vercel.app/reset-password?token=x" }),
      verificationEmail({ name: "Farhan", url: "https://itakitaa.vercel.app/verify-email?token=x" }),
    ]) {
      expect(email.html).toContain(EMAIL_TOKENS.brand);
      const html = applyEmailTheme(email.html, theme);
      expect(html).not.toContain("{{email.");
      expect(html).toContain("background:#000000");
      expect(html).toContain("/api/email/logo?c=000000");
    }
  });
});
