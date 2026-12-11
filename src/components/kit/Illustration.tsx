"use client";
/* eslint-disable @next/next/no-img-element */
import { cx } from "./cx";
import { useIllustrationColors } from "./IllustrationColors";
import { ILLUSTRATION_SIZES, illustrationSrc, type IllustrationName } from "@/lib/illustrations";

export type { IllustrationName };

/**
 * Hand-drawn brand illustrations, traced to SVG in the brand blue and
 * highlighter (D054), recoloured to the published design (D060).
 * Decorative by default: pass `alt` only when the picture carries meaning.
 */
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
  const colors = useIllustrationColors();
  const [width, height] = ILLUSTRATION_SIZES[name];
  return (
    <img
      src={illustrationSrc(name, colors)}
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
