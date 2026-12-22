import { Star } from "@phosphor-icons/react/dist/ssr";
import { cx } from "./cx";

/** Five stars, filled in proportion to the rating (4.7 fills 4 and most of the fifth). */
export function RatingStars({
  value,
  className,
  size = "size-4",
}: {
  value: number;
  className?: string;
  size?: string;
}) {
  return (
    <span
      role="img"
      aria-label={`${Number.isInteger(value) ? value : value.toFixed(1)} out of 5`}
      className={cx("inline-flex shrink-0 gap-0.5", className)}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={cx("relative block", size)}>
          <Star aria-hidden weight="fill" className={cx("absolute inset-0 text-ink/15", size)} />
          <span
            className="absolute inset-y-0 left-0 overflow-hidden"
            style={{ width: `${Math.round(Math.max(0, Math.min(1, value - i)) * 100)}%` }}
          >
            <Star aria-hidden weight="fill" className={cx("max-w-none text-star", size)} />
          </span>
        </span>
      ))}
    </span>
  );
}
