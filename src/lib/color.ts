/**
 * Small colour helpers for the admin Design section (D060). Pure, so the
 * same maths runs on the server (theme CSS, save checks) and in the live
 * preview. Contrast follows WCAG 2.1.
 */

export type Rgb = { r: number; g: number; b: number };

const HEX = /^#[0-9a-f]{6}$/;

/** "#2337C6", "2337c6" or "#23c" → "#2337c6"; null if it isn't a colour. */
export function normalizeHex(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let value = input.trim().toLowerCase();
  if (!value.startsWith("#")) value = `#${value}`;
  if (/^#[0-9a-f]{3}$/.test(value)) {
    value = `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  return HEX.test(value) ? value : null;
}

export function hexToRgb(hex: string): Rgb {
  const value = normalizeHex(hex);
  if (!value) throw new Error(`Not a colour: ${hex}`);
  return {
    r: parseInt(value.slice(1, 3), 16),
    g: parseInt(value.slice(3, 5), 16),
    b: parseInt(value.slice(5, 7), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const part = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n)))
      .toString(16)
      .padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** Mix `amount` (0–1) of `other` into `hex`. */
export function mix(hex: string, other: string, amount: number): string {
  const a = hexToRgb(hex);
  const b = hexToRgb(other);
  return rgbToHex({
    r: a.r + (b.r - a.r) * amount,
    g: a.g + (b.g - a.g) * amount,
    b: a.b + (b.b - a.b) * amount,
  });
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export const WHITE = "#ffffff";
export const BLACK = "#000000";
/** The site's text colour (`--color-ink`). */
export const INK = "#141a33";
/** WCAG AA for normal text. */
export const AA = 4.5;

/** Brand colour → hover shade and tinted fill, like the hand-picked defaults. */
export function brandShades(base: string) {
  return {
    base,
    dark: mix(base, BLACK, 0.25),
    soft: mix(base, WHITE, 0.9),
  };
}

/**
 * Highlighter colour → pale fill and a dark text colour that stays readable
 * on that fill (darkened until it passes AA).
 */
export function highlightShades(base: string) {
  const soft = mix(base, WHITE, 0.7);
  let ink = mix(base, BLACK, 0.6);
  for (let amount = 0.6; contrast(ink, soft) < AA && amount < 0.95; amount += 0.05) {
    ink = mix(base, BLACK, amount);
  }
  return { base, soft, ink };
}
