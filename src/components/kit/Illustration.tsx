/* eslint-disable @next/next/no-img-element */
import { cx } from "./cx";

/**
 * Hand-drawn brand illustrations, traced to SVG in the brand blue and
 * highlighter (D054). Served from /public/illustrations. Decorative by
 * default: pass `alt` only when the picture carries meaning.
 */
const SIZES = {
  "hero-study": [1215, 681],
  "group-class": [1239, 784],
  "verified-badge": [758, 765],
  "payment-lock": [859, 746],
  "empty-notebook": [715, 553],
  "exam-crunch": [818, 540],
  doodles: [1002, 764],
} as const;

export type IllustrationName = keyof typeof SIZES;

export function Illustration({
  name,
  alt = "",
  className,
  priority = false,
}: {
  name: IllustrationName;
  alt?: string;
  className?: string;
  priority?: boolean;
}) {
  const [width, height] = SIZES[name];
  return (
    <img
      src={`/illustrations/${name}.svg`}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={cx("h-auto select-none", className)}
    />
  );
}
