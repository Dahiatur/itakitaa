"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/**
 * Record one bKash refund transfer for a booking (D062): copy the number,
 * send the total in the bKash app, paste the TrxID here.
 */
export function AdminRefundSend({
  bookingId,
  refundIds,
  total,
  sendTo,
}: {
  bookingId: string;
  refundIds: string[];
  total: number;
  sendTo: string | null;
}) {
  const router = useRouter();
  const [trxId, setTrxId] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function copy(value: string, what: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }

  async function record() {
    const ok = globalThis.confirm(
      `Record ৳${total} as sent${sendTo ? ` to ${sendTo}` : ""}?\n\nOnly do this after the bKash transfer has gone through.`,
    );
    if (!ok) return;

    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(
      `/api/admin/bookings/${bookingId}/refunds/pay`,
      { trxId, refundIds },
    );
    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap gap-2">
        {sendTo ? (
          <button
            type="button"
            className="btn-secondary min-h-10 px-3 py-2 font-mono text-sm"
            onClick={() => void copy(sendTo, "number")}
          >
            {copied === "number" ? "Copied" : `Copy ${sendTo}`}
          </button>
        ) : null}
        <button
          type="button"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
          onClick={() => void copy(String(total), "amount")}
        >
          {copied === "amount" ? "Copied" : `Copy ৳${total}`}
        </button>
      </div>

      <div>
        <label htmlFor={`refund-trx-${bookingId}`} className="label">
          bKash TrxID of the transfer you sent
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={`refund-trx-${bookingId}`}
            className="field flex-1 font-mono uppercase placeholder:normal-case"
            placeholder="e.g. BKH8X2Q9L1"
            autoComplete="off"
            value={trxId}
            onChange={(event) => setTrxId(event.target.value)}
            disabled={busy}
          />
          <button
            type="button"
            className="btn-primary sm:w-auto"
            disabled={busy || trxId.trim().length < 4}
            onClick={() => void record()}
          >
            {busy ? "Saving…" : `Record ৳${total} sent`}
          </button>
        </div>
      </div>

      {error ? (
        <p className="error-box" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
