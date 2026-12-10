import type { ReactNode } from "react";
import { cx } from "./cx";

/**
 * A slow, endless ticker (pauses on hover/focus). The list is rendered twice
 * for a seamless loop; the copy is hidden from screen readers. With reduced
 * motion it is a plain wrapped row.
 */
export function Marquee({
  items,
  label,
  className,
  durationSeconds = 40,
}: {
  items: ReactNode[];
  label: string;
  className?: string;
  durationSeconds?: number;
}) {
  return (
    <div
      className={cx(
        "marquee overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]",
        className,
      )}
    >
      <div
        className="marquee-track flex w-max gap-3"
        style={{ ["--marquee-duration" as string]: `${durationSeconds}s` }}
      >
        <ul className="flex gap-3" aria-label={label}>
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
        <ul className="flex gap-3 motion-reduce:hidden" aria-hidden>
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
