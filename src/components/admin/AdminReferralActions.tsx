"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/** Approve a held reward or void a referral, with a reason (D070). */
export function AdminReferralActions(props: { referralId: string; canApprove: boolean }) {
  const router = useRouter();
  const [action, setAction] = useState<"APPROVE" | "VOID" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!action) return;
    setBusy(true);
    setError(null);
    const result = await postJson(`/api/admin/referrals/${props.referralId}`, { action, reason });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.fields?.reason ?? result.error.message);
      return;
    }
    setAction(null);
    setReason("");
    router.refresh();
  }

  if (!action) {
    return (
      <div className="flex flex-wrap gap-2">
        {props.canApprove ? (
          <button type="button" className="btn-primary min-h-9 px-3 py-1 text-sm" onClick={() => setAction("APPROVE")}>
            Release reward
          </button>
        ) : null}
        <button type="button" className="btn-secondary min-h-9 px-3 py-1 text-sm" onClick={() => setAction("VOID")}>
          Void
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label className="label" htmlFor={`reason-${props.referralId}`}>
        {action === "APPROVE" ? "Why is this fine?" : "Why void it?"}
      </label>
      <input
        id={`reason-${props.referralId}`}
        className="field py-2 text-sm"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder={action === "APPROVE" ? "Siblings sharing a bKash number; spoke to both." : "Same person, two accounts."}
      />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="flex gap-2">
        <button type="button" className="btn-primary min-h-9 px-3 py-1 text-sm" disabled={busy} onClick={() => void submit()}>
          {busy ? "Saving..." : action === "APPROVE" ? "Release reward" : "Void referral"}
        </button>
        <button type="button" className="btn-secondary min-h-9 px-3 py-1 text-sm" disabled={busy} onClick={() => setAction(null)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
