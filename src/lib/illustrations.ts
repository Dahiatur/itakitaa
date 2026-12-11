import { normalizeHex } from "@/lib/color";
import { DEFAULT_THEME } from "@/lib/theme";

/**
 * The hand-drawn illustrations (D054) are drawn in exactly two colours: the
 * brand blue and the highlighter. When the Design section changes either
 * colour (D060), they are served recoloured from /api/illustrations so they
 * match the rest of the site.
 */
export const ILLUSTRATION_SIZES = {
  "hero-study": [1215, 681],
  "group-class": [1239, 784],
  "verified-badge": [758, 765],
  "payment-lock": [859, 746],
  "empty-notebook": [715, 553],
  "exam-crunch": [818, 540],
  doodles: [1002, 764],
} as const;

export type IllustrationName = keyof typeof ILLUSTRATION_SIZES;

export type IllustrationColors = { brand: string; highlight: string };

const SOURCE_BRAND = "#2337c6";
const SOURCE_HIGHLIGHT = "#ddf54a";

export function isIllustrationName(value: string): value is IllustrationName {
  return Object.prototype.hasOwnProperty.call(ILLUSTRATION_SIZES, value);
}

/** Static file for the original colours, a recoloured URL otherwise. */
export function illustrationSrc(name: IllustrationName, colors?: IllustrationColors | null): string {
  const brand = normalizeHex(colors?.brand) ?? DEFAULT_THEME.brandColor;
  const highlight = normalizeHex(colors?.highlight) ?? DEFAULT_THEME.highlightColor;
  if (brand === SOURCE_BRAND && highlight === SOURCE_HIGHLIGHT) {
    return `/illustrations/${name}.svg`;
  }
  return `/api/illustrations/${name}?b=${brand.slice(1)}&h=${highlight.slice(1)}`;
}

/** Swaps the two source colours in an illustration's SVG markup. */
export function recolorIllustration(svg: string, colors: IllustrationColors): string {
  const brand = normalizeHex(colors.brand) ?? SOURCE_BRAND;
  const highlight = normalizeHex(colors.highlight) ?? SOURCE_HIGHLIGHT;
  return svg
    .replace(/#2337c6\b/gi, brand.toUpperCase())
    .replace(/#ddf54a\b/gi, highlight.toUpperCase());
}
