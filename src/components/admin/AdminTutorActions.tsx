"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

type DecisionResponse = {
  tutorId: string;
  status: string;
  message: string;
};

export function AdminTutorActions(props: {
  tutorId: string;
  canApprove: boolean;
  blockers: string[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "reject">("idle");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function approve() {
    setBusy("approve");
    setError(null);
    const result = await postJson<DecisionResponse>(
      `/api/admin/tutors/${props.tutorId}/approve`,
      {},
    );
    setBusy(null);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    router.push("/admin/tutors?approved=1");
    router.refresh();
  }

  async function reject() {
    setBusy("reject");
    setError(null);
    const result = await postJson<DecisionResponse>(
      `/api/admin/tutors/${props.tutorId}/reject`,
      { reason },
    );
    setBusy(null);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    router.push("/admin/tutors?rejected=1");
    router.refresh();
  }

  return (
    <div className="card p-5">
      {error ? <div className="error-box mb-4">{error}</div> : null}

      {props.blockers.length > 0 ? (
        <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
          <p className="font-semibold text-ink">
            Not ready to approve yet
          </p>
          <ul className="mt-1 space-y-1">
            {props.blockers.map((blocker) => (
              <li key={blocker}>• {blocker}</li>
            ))}
          </ul>
          <p className="mt-2">
            Reject with a note so the tutor knows exactly what to fix.
          </p>
        </div>
      ) : (
        <p className="text-sm leading-6 text-muted">
          Everything we need is here. Read the bio and watch a little of the
          demo video before you decide.
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="btn-primary w-full sm:w-auto"
          disabled={!props.canApprove || busy !== null}
          onClick={() => void approve()}
        >
          {busy === "approve" ? "Approving…" : "Approve this tutor"}
        </button>
        <button
          type="button"
          className="btn-secondary w-full sm:w-auto"
          disabled={busy !== null}
          onClick={() => setMode(mode === "reject" ? "idle" : "reject")}
        >
          {mode === "reject" ? "Cancel" : "Ask for a change"}
        </button>
      </div>

      {mode === "reject" ? (
        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="rejection-reason" className="label">
            What should the tutor fix?
          </label>
          <textarea
            id="rejection-reason"
            className="field min-h-28 resize-y"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={600}
            placeholder="Your photo is too blurry to recognise you. Please upload a clear one and resubmit."
          />
          <p className="mt-1 text-xs leading-5 text-muted">
            This note is emailed to the tutor exactly as written. Be specific and
            kind — most people just need one clear pointer.
          </p>
          <button
            type="button"
            className="btn-primary mt-3 w-full sm:w-auto"
            disabled={busy !== null || reason.trim().length < 10}
            onClick={() => void reject()}
          >
            {busy === "reject" ? "Sending the note…" : "Send note & reject"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
