import type { ReactNode } from "react";
import { formatTaka } from "@/lib/format";
import { CopyButton } from "./CopyButton";
import { Highlight } from "./Highlight";

/**
 * Manual bKash Send Money steps. The amount is the one highlighted thing on
 * the screen, and the refund promise sits beside the money. The TrxID form
 * goes in `children`; a hold countdown can go in `countdown`.
 */
export function PayPanel({
  amount,
  bkashNumber,
  countdown,
  refundNote,
  children,
}: {
  amount: number;
  /** null when the platform number is not configured: steps stay visible, copy is hidden. */
  bkashNumber: string | null;
  countdown?: ReactNode;
  refundNote?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="pay-title"
      className="rounded-card border border-rule bg-paper p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="pay-title" className="text-title font-bold">
          Pay with bKash
        </h2>
        {countdown}
      </div>
      <ol className="mt-3 space-y-3">
        <Step n={1}>
          Open bKash and choose <b>Send Money</b>.
        </Step>
        <Step n={2}>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            Send exactly <Highlight>{formatTaka(amount)}</Highlight>
            <CopyButton value={String(amount)} label="Copy amount" />
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            to{" "}
            {bkashNumber ? (
              <>
                <b className="font-display tracking-wide">{bkashNumber}</b>
                <CopyButton value={bkashNumber} label="Copy number" />
              </>
            ) : (
              <span className="text-margin-text">
                our number, shown here once payments open
              </span>
            )}
          </span>
        </Step>
        <Step n={3}>
          Paste the transaction ID (TrxID) from the bKash message below.
        </Step>
      </ol>
      {children ? <div className="mt-4">{children}</div> : null}
      {refundNote ? (
        <div className="mt-4 rounded-card bg-panel p-3 text-small text-muted">
          {refundNote}
        </div>
      ) : null}
    </section>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2">
      <span
        aria-hidden
        className="flex size-7 items-center justify-center rounded-full border-[1.5px] border-ballpoint font-display text-small font-bold text-ballpoint"
      >
        {n}
      </span>
      <span className="pt-0.5">{children}</span>
    </li>
  );
}
