import { formatTaka, seatsLeftLabel } from "@/lib/format";
import { cx } from "./cx";

/** Prices are printed on each seat only up to this many seats, so they stay readable on a phone. */
const MAX_PRICED_SEATS = 10;

/**
 * The seat ladder (D075, from the flyer-wall demo): one perforated tab per
 * seat, from real capacity. Taken seats are hatched like torn-off tabs, the
 * next seat is highlighted, and when a price ladder is passed each open seat
 * shows what it costs. Reads as "2 of 6 seats left".
 */
export function SeatMeter({
  capacity,
  taken,
  seatPrices,
  tone = "light",
  showLabel = true,
  className,
}: {
  capacity: number;
  taken: number;
  /** Price of each seat in order (seat 1 first); when set, open seats show their price. */
  seatPrices?: readonly number[];
  tone?: "light" | "dark";
  showLabel?: boolean;
  className?: string;
}) {
  const total = Math.max(0, Math.floor(capacity));
  const used = Math.min(total, Math.max(0, Math.floor(taken)));
  const label = seatsLeftLabel(total, used);
  const dark = tone === "dark";
  const priced = Boolean(seatPrices) && total <= MAX_PRICED_SEATS;

  return (
    <div className={className}>
      <div
        role="img"
        aria-label={
          seatPrices?.[used] !== undefined && used < total
            ? `${label}. Next seat ${formatTaka(seatPrices[used])}.`
            : label
        }
        className={cx(
          "flex overflow-hidden rounded-[6px] border border-dashed",
          dark ? "border-white/35" : "border-ink/45 bg-white/35",
        )}
      >
        {Array.from({ length: total }, (_, i) => {
          const isTaken = i < used;
          const isNext = i === used;
          return (
            <span
              key={i}
              className={cx(
                "flex min-w-0 flex-1 flex-col items-center justify-center border-dashed first:border-l-0",
                dark ? "border-l border-white/25" : "border-l border-ink/35",
                priced ? "h-11" : "h-3",
                isTaken && (dark ? "seat-torn text-white/30" : "seat-torn bg-transparent text-ink/30"),
                isNext && (dark ? "bg-highlighter text-ink" : "bg-ink text-white"),
              )}
            >
              {priced && !isTaken && seatPrices?.[i] !== undefined ? (
                <span className="font-display text-[0.8125rem] font-bold leading-none tabular-nums">
                  {seatPrices[i]}
                </span>
              ) : null}
            </span>
          );
        })}
      </div>
      {showLabel ? (
        <p
          aria-hidden
          className={cx("mt-1.5 text-small", dark ? "text-white/75" : "text-ink/75")}
        >
          {label}
          {priced ? ". Early seats cost less." : ""}
        </p>
      ) : null}
    </div>
  );
}
