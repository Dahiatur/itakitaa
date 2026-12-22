"use client";

import Link from "next/link";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/** The button on the page the emailed confirm link opens (D081). */
export function ConfirmPayoutNumberButton({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>("/api/payout-number/confirm", { token });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setDone(result.data.message);
  }

  if (done) {
    return (
      <div className="space-y-4">
        <p className="success-box" role="status">{done}</p>
        <Link href="/tutor/payouts" className="btn-secondary w-full">
          Go to my payouts
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error ? <p className="error-box" role="alert">{error}</p> : null}
      <button type="button" className="btn-primary w-full" onClick={() => void confirm()} disabled={busy}>
        {busy ? "Confirming…" : "Yes, this is my number"}
      </button>
    </div>
  );
}
