import { STUDENT_CANCELLATION_LADDER } from "@/config/payments";

const windows = ["24h+ before", "4–24h before", "1–4h before", "Under 1h"];

/** The cancellation refund split as bars, read from the real payments config. */
export function RefundLadder() {
  return (
    <dl className="grid gap-2.5">
      {STUDENT_CANCELLATION_LADDER.map((terms, index) => (
        <div
          key={terms.key}
          className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-3"
        >
          <dt className="text-small text-muted">{windows[index]}</dt>
          <dd className="relative h-9 overflow-hidden rounded-[0.5rem] bg-panel">
            <span
              aria-hidden
              className="absolute inset-y-0 left-0 rounded-[0.5rem] bg-ballpoint"
              style={{ width: `${terms.refundPercent}%` }}
            />
            <span className="relative flex h-full items-center px-3 text-small font-semibold text-white">
              {terms.refundPercent}% back
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
