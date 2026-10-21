"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

export function AdminRefundAction(props: {
  refundId: string;
  amount: number;
}) {
  const router = useRouter();
  const [trxId, setTrxId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markPaid() {
    const ok = globalThis.confirm(
      `Mark the ৳${props.amount} refund as sent?\n\nOnly do this after the bKash transfer has actually gone through.`,
    );
    if (!ok) return;

    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(
      `/api/admin/refunds/${props.refundId}/pay`,
      { trxId },
    );
    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    router.refresh();
  }

  return (
    <div className="mt-3 space-y-2">
      <label htmlFor={`refund-trx-${props.refundId}`} className="label">
        bKash transaction ID for this refund
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={`refund-trx-${props.refundId}`}
          className="field flex-1 font-mono uppercase"
          placeholder="e.g. BKH8X2Q9L1"
          value={trxId}
          onChange={(event) => setTrxId(event.target.value)}
          disabled={busy}
        />
        <button
          type="button"
          className="btn-primary sm:w-auto"
          disabled={busy || trxId.trim().length < 4}
          onClick={() => void markPaid()}
        >
          {busy ? "Saving…" : `Mark ৳${props.amount} paid`}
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
