import { seatsLeftLabel } from "@/lib/format";
import { cx } from "./cx";

/**
 * One block per seat, from real capacity. Open seats are highlighter,
 * taken seats are dark. Reads as "2 of 6 seats left".
 */
export function SeatMeter({
  capacity,
  taken,
  tone = "light",
  showLabel = true,
  className,
}: {
  capacity: number;
  taken: number;
  tone?: "light" | "dark";
  showLabel?: boolean;
  className?: string;
}) {
  const total = Math.max(0, Math.floor(capacity));
  const used = Math.min(total, Math.max(0, Math.floor(taken)));
  const label = seatsLeftLabel(total, used);
  return (
    <div className={className}>
      <div role="img" aria-label={label} className="flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cx(
              "h-2 flex-1 rounded-[3px]",
              i < used
                ? tone === "dark"
                  ? "bg-white/25"
                  : "bg-ink/80"
                : "bg-highlighter",
              tone === "light" && i >= used && "ring-1 ring-inset ring-ink/10",
            )}
          />
        ))}
      </div>
      {showLabel ? (
        <p
          aria-hidden
          className={cx(
            "mt-1.5 text-small",
            tone === "dark" ? "text-white/75" : "text-muted",
          )}
        >
          {label}
        </p>
      ) : null}
    </div>
  );
}
