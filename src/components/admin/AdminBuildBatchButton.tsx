"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/** Build a batch now instead of waiting for Sunday (D081). */
export function AdminBuildBatchButton({ ready, total }: { ready: number; total: number }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function build() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>("/api/admin/payouts/batches", {});
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setAsking(false);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      {asking ? (
        <div className="rounded-card border border-rule bg-panel p-3 text-small leading-6">
          <p>
            Put the {ready} payout{ready === 1 ? "" : "s"} ready now (৳{total}) into a batch today? The scheduler
            still builds Sunday&apos;s batch as usual for anything that comes after.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <button type="button" className="btn-primary sm:w-auto" onClick={() => void build()} disabled={busy}>
              {busy ? "Building…" : "Build batch now"}
            </button>
            <button type="button" className="btn-secondary sm:w-auto" onClick={() => setAsking(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
          onClick={() => setAsking(true)}
          disabled={ready === 0}
        >
          Build a batch now
        </button>
      )}
      {error ? (
        <p className="error-box" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
