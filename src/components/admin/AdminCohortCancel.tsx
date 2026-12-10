"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/**
 * Cancel a group class and refund every paid seat. Two clicks (arm, then
 * confirm) instead of a browser confirm dialog.
 */
export function AdminCohortCancel({
  cohortId,
  paidSeats,
  rerun = false,
}: {
  cohortId: string;
  paidSeats: number;
  rerun?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(
    rerun ? "Finishing refunds for the cancelled class." : "Not enough students joined, so the class can't run. You'll get a full refund.",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(
      `/api/admin/cohorts/${cohortId}/cancel`,
      { note },
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setDone(result.data.message);
    setOpen(false);
    router.refresh();
  }

  if (done) {
    return <p role="status" className="text-sm text-brand-dark">{done}</p>;
  }

  if (!open) {
    return (
      <button
        type="button"
        className="btn-secondary min-h-10 px-3 py-2 text-sm"
        onClick={() => setOpen(true)}
      >
        {rerun ? "Retry refunds" : "Cancel class and refund"}
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      <label className="label" htmlFor={`cohort-note-${cohortId}`}>
        Reason students will see
      </label>
      <textarea
        id={`cohort-note-${cohortId}`}
        className="field min-h-20"
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
      />
      <p className="text-xs text-muted">
        {paidSeats} paid seat{paidSeats === 1 ? "" : "s"} will get a 100% refund
        in the refund queue. Unpaid holds are released. This can&apos;t be undone.
      </p>
      {error ? <p role="alert" className="error-box">{error}</p> : null}
      <div className="flex gap-2">
        <button type="button" className="btn-primary min-h-10 px-3 py-2 text-sm" disabled={busy} onClick={run}>
          {busy ? "Cancelling…" : "Confirm cancel"}
        </button>
        <button type="button" className="btn-ghost min-h-10 px-3 py-2 text-sm" disabled={busy} onClick={() => setOpen(false)}>
          Keep class
        </button>
      </div>
    </div>
  );
}
