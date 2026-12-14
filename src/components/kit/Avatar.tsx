/* eslint-disable @next/next/no-img-element */
import { cx } from "./cx";

const TONES = [
  "from-ballpoint-soft to-ballpoint/45 text-ballpoint-dark",
  "from-highlighter-soft to-highlighter text-highlighter-ink",
  "from-margin-soft to-margin/35 text-margin-text",
  "from-panel to-rule text-ink",
] as const;

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    // Skip labels like "(dev seed)" so they don't become an initial.
    .filter((part) => /^\p{L}/u.test(part))
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function toneFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

/** A real photo, or the person's initials on a soft colour when there isn't one. */
export function Avatar({
  name,
  photoUrl,
  className,
  alt = "",
}: {
  name: string;
  photoUrl?: string | null;
  className?: string;
  alt?: string;
}) {
  if (photoUrl) {
    return <img src={photoUrl} alt={alt} loading="lazy" className={cx("shrink-0 object-cover", className)} />;
  }
  return (
    <span
      aria-hidden={alt ? undefined : true}
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      className={cx(
        "flex shrink-0 items-center justify-center bg-linear-135 font-display font-bold select-none",
        toneFor(name),
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
