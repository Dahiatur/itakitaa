import { brandShades, highlightShades, normalizeHex } from "@/lib/color";

/**
 * Turns the Design section's choices into CSS custom properties (D060).
 * Tailwind's theme utilities read these variables, so overriding them on
 * :root (or on a preview wrapper) re-colours the whole site.
 */

export type ThemeChoices = {
  brandColor: string;
  highlightColor: string;
  bandColor: string;
  cornerStyle: "sharp" | "soft" | "round";
};

export const DEFAULT_THEME: ThemeChoices = {
  brandColor: "#2337c6",
  highlightColor: "#ddf54a",
  bandColor: "#12307f",
  cornerStyle: "soft",
};

export const CORNER_RADIUS: Record<ThemeChoices["cornerStyle"], string> = {
  sharp: "0.25rem",
  soft: "0.75rem",
  round: "1.25rem",
};

/** Only the variables that differ from the hand-tuned defaults in tokens.css. */
export function themeVariables(theme: ThemeChoices): Record<string, string> {
  const vars: Record<string, string> = {};
  const brand = normalizeHex(theme.brandColor);
  if (brand && brand !== DEFAULT_THEME.brandColor) {
    const shades = brandShades(brand);
    vars["--color-ballpoint"] = shades.base;
    vars["--color-ballpoint-dark"] = shades.dark;
    vars["--color-ballpoint-soft"] = shades.soft;
  }
  const highlight = normalizeHex(theme.highlightColor);
  if (highlight && highlight !== DEFAULT_THEME.highlightColor) {
    const shades = highlightShades(highlight);
    vars["--color-highlighter"] = shades.base;
    vars["--color-highlighter-soft"] = shades.soft;
    vars["--color-highlighter-ink"] = shades.ink;
  }
  const band = normalizeHex(theme.bandColor);
  if (band && band !== DEFAULT_THEME.bandColor) {
    vars["--color-blueprint"] = band;
  }
  if (theme.cornerStyle !== DEFAULT_THEME.cornerStyle && CORNER_RADIUS[theme.cornerStyle]) {
    vars["--radius-card"] = CORNER_RADIUS[theme.cornerStyle];
    vars["--radius-xl2"] = CORNER_RADIUS[theme.cornerStyle];
  }
  return vars;
}

/** A :root rule for the layout, or "" when nothing changed. */
export function themeCss(theme: ThemeChoices): string {
  const entries = Object.entries(themeVariables(theme));
  if (entries.length === 0) return "";
  return `:root{${entries.map(([name, value]) => `${name}:${value}`).join(";")}}`;
}

/** The tokens.css values the defaults stand for, so a preview can reset them. */
const DEFAULT_VARIABLES: Record<string, string> = {
  "--color-ballpoint": "#2337c6",
  "--color-ballpoint-dark": "#1a2a99",
  "--color-ballpoint-soft": "#e9ecfb",
  "--color-highlighter": "#ddf54a",
  "--color-highlighter-soft": "#f4fbc9",
  "--color-highlighter-ink": "#4d5a00",
  "--color-blueprint": "#12307f",
  "--radius-card": CORNER_RADIUS.soft,
  "--radius-xl2": CORNER_RADIUS.soft,
};

/** Every themed variable, for a preview that must not inherit the live theme. */
export function previewVariables(theme: ThemeChoices): Record<string, string> {
  return { ...DEFAULT_VARIABLES, ...themeVariables(theme) };
}
