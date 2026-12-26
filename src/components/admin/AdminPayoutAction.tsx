"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/**
 * Pay one payout now, outside the weekly batch (D081): for a one-off such as
 * a goodwill payment. Needs the TrxID and a written reason.
 */
export function AdminPayoutAction(props: {
  payoutId: string;
  amount: number;
  toNumber: string | null;
  holdLabel: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [trxId, setTrxId] = useState("");
  const [reason, setReason] = useState("");
  // The label that was ticked: a new hold starts unticked.
  const [tickedHold, setTickedHold] = useState<string | null>(null);
  const overrideHold = tickedHold !== null && tickedHold === props.holdLabel;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markPaid() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(`/api/admin/payouts/${props.payoutId}/pay`, {
      trxId,
      reason,
      toNumber: props.toNumber,
      overrideHold,
      seenHold: tickedHold ?? undefined,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      // Show the current number and any new hold.
      router.refresh();
      return;
    }
    router.refresh();
  }

  if (!open) {
    return (
      <button
        type="button"
        className="mt-2 text-small font-semibold text-ballpoint underline-offset-2 hover:underline"
        onClick={() => setOpen(true)}
      >
        Pay now instead of waiting for the batch
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-2 rounded-card border border-rule bg-panel p-3">
      <label htmlFor={`paynow-reason-${props.payoutId}`} className="label">
        Why can&apos;t this wait for Sunday?
      </label>
      <textarea
        id={`paynow-reason-${props.payoutId}`}
        className="field min-h-16 resize-y"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        placeholder="For example: goodwill payment agreed with the tutor"
        disabled={busy}
      />
      <label htmlFor={`paynow-trx-${props.payoutId}`} className="label">
        bKash transaction ID
      </label>
      <input
        id={`paynow-trx-${props.payoutId}`}
        className="field font-mono uppercase"
        placeholder="e.g. BKH8X2Q9L1"
        value={trxId}
        onChange={(e) => setTrxId(e.target.value)}
        disabled={busy}
        autoComplete="off"
      />
      {props.holdLabel ? (
        <label className="flex items-start gap-3 text-small leading-6">
          <input
            type="checkbox"
            className="mt-1 size-5 shrink-0 accent-ballpoint"
            checked={overrideHold}
            onChange={(e) => setTickedHold(e.target.checked ? props.holdLabel : null)}
            disabled={busy}
          />
          <span>
            On hold: {props.holdLabel.toLowerCase()}. <strong>Pay anyway.</strong>
          </span>
        </label>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="btn-primary sm:w-auto"
          disabled={
            busy ||
            trxId.trim().length < 4 ||
            reason.trim().length < 5 ||
            (props.holdLabel !== null && !overrideHold)
          }
          onClick={() => void markPaid()}
        >
          {busy ? "Saving…" : `Mark ৳${props.amount} paid`}
        </button>
        <button type="button" className="btn-secondary sm:w-auto" onClick={() => setOpen(false)} disabled={busy}>
          Cancel
        </button>
      </div>
      {error ? (
        <p className="error-box" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
