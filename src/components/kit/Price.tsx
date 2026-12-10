import { formatTaka, type UiLocale } from "@/lib/format";
import { cx } from "./cx";

/** Whole-taka price in the display face, with an optional unit. */
export function Price({
  amount,
  per,
  locale = "en",
  className,
}: {
  amount: number;
  per?: "hour" | "seat" | "session";
  locale?: UiLocale;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "whitespace-nowrap font-display font-bold text-ink",
        className,
      )}
    >
      {formatTaka(amount, locale)}
      {per ? (
        <span className="ml-0.5 font-sans text-small font-normal text-muted">
          /{per === "hour" ? "hr" : per}
        </span>
      ) : null}
    </span>
  );
}
