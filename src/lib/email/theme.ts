import { AA, INK, WHITE, contrast, normalizeHex } from "@/lib/color";
import { CORNER_RADIUS, DEFAULT_THEME, type ThemeChoices } from "@/lib/theme";

/**
 * Emails follow the published Design settings (D060, D064). Templates are
 * rendered with these placeholders, and `applyEmailTheme` fills them in when
 * the email is sent, so a design change reaches every email without
 * re-rendering templates. Stored EmailLog payloads keep the placeholders, so a
 * retried email also gets the current design.
 */
export const EMAIL_TOKENS = {
  brand: "{{email.brand}}",
  brandText: "{{email.brandText}}",
  band: "{{email.band}}",
  radius: "{{email.radius}}",
  logo: "{{email.logo}}",
  logoOnBand: "{{email.logoOnBand}}",
  site: "{{email.site}}",
} as const;

export type EmailTheme = Record<keyof typeof EMAIL_TOKENS, string>;

const RADIUS_PX: Record<ThemeChoices["cornerStyle"], string> = {
  sharp: "4px",
  soft: "12px",
  round: "20px",
};

export function emailTheme(
  design: Pick<ThemeChoices, "brandColor" | "bandColor" | "cornerStyle">,
  appUrl: string,
): EmailTheme {
  const brand = normalizeHex(design.brandColor) ?? DEFAULT_THEME.brandColor;
  const band = normalizeHex(design.bandColor) ?? DEFAULT_THEME.bandColor;
  const corner = design.cornerStyle in CORNER_RADIUS ? design.cornerStyle : DEFAULT_THEME.cornerStyle;
  const logo = (color: string) => `${appUrl}/api/email/logo?c=${color.slice(1)}`;
  return {
    brand,
    // The Design section keeps brand colours dark enough for white text; this
    // is a guard for anything stored before that check.
    brandText: contrast(brand, WHITE) >= AA ? WHITE : INK,
    band,
    radius: RADIUS_PX[corner],
    logo: logo(brand),
    logoOnBand: logo("#ffffff"),
    site: appUrl,
  };
}

export function applyEmailTheme(html: string, theme: EmailTheme): string {
  let out = html;
  for (const key of Object.keys(EMAIL_TOKENS) as (keyof typeof EMAIL_TOKENS)[]) {
    out = out.replaceAll(EMAIL_TOKENS[key], theme[key]);
  }
  return out;
}
