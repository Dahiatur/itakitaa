import { Timer } from "@phosphor-icons/react/dist/ssr";
import { cx } from "@/components/kit/cx";
import { paymentReviewTimer } from "@/lib/payment-review-timer";

const tone = {
  ok: { text: "text-ballpoint-dark", bar: "bg-ballpoint", track: "bg-ballpoint-soft" },
  soon: { text: "text-margin-text", bar: "bg-margin", track: "bg-margin-soft" },
  overdue: { text: "text-margin-text", bar: "bg-margin", track: "bg-margin-soft" },
} as const;

/**
 * The 12-hour review clock for a submitted payment (D061). When it runs out,
 * the cron expires the booking and queues a full refund.
 */
export function ReviewTimerBadge({
  submittedAt,
  expiresAt,
  now,
  className,
}: {
  submittedAt: Date | string | null;
  expiresAt: Date | string | null;
  now?: Date;
  className?: string;
}) {
  const timer = paymentReviewTimer({
    submittedAt: submittedAt ? new Date(submittedAt) : null,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    now,
  });
  if (!timer) return null;
  const t = tone[timer.state];

  return (
    <span className={cx("inline-flex min-w-28 flex-col gap-1", className)}>
      <span className={cx("inline-flex items-center gap-1 text-xs font-semibold", t.text)}>
        <Timer aria-hidden size={14} weight="bold" />
        {timer.label}
      </span>
      <span
        className={cx("block h-1 w-full overflow-hidden rounded-full", t.track)}
        role="meter"
        aria-label="Review time used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(timer.elapsed * 100)}
      >
        <span
          className={cx("block h-full rounded-full", t.bar)}
          style={{ width: `${Math.max(4, Math.round(timer.elapsed * 100))}%` }}
        />
      </span>
    </span>
  );
}
