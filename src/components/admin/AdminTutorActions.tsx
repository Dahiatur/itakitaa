"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";
import { TUTOR_REVIEW_CHECKS } from "@/lib/people";

type DecisionResponse = {
  tutorId: string;
  status: string;
  message: string;
};

/**
 * Review a submitted tutor (D065): the automatic blockers, then the checks a
 * person makes by eye. Approve unlocks only when both are clear; the server
 * checks the same. Sending a profile back is AskForChanges (D091).
 */
export function AdminTutorActions(props: {
  tutorId: string;
  version: string;
  canApprove: boolean;
  blockers: string[];
}) {
  const router = useRouter();
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allTicked = TUTOR_REVIEW_CHECKS.every((check) => ticked.has(check.key));

  function toggle(key: string) {
    setTicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function approve() {
    setBusy(true);
    setError(null);
    const result = await postJson<DecisionResponse>(
      `/api/admin/tutors/${props.tutorId}/approve`,
      { checks: [...ticked], version: props.version },
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    router.push("/admin/tutors?approved=1");
    router.refresh();
  }

  return (
    <div className="card p-5">
      <h2 className="text-base font-bold">Your checks</h2>
      <p className="mt-1 text-xs leading-5 text-muted">
        Tick each one after you have looked. Your ticks are saved with the approval.
      </p>

      {error ? <div className="error-box mt-3">{error}</div> : null}

      <ul className="mt-3 space-y-2">
        {TUTOR_REVIEW_CHECKS.map((check) => (
          <li key={check.key}>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2.5 text-sm has-checked:border-ballpoint has-checked:bg-ballpoint-soft/40">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-ballpoint"
                checked={ticked.has(check.key)}
                onChange={() => toggle(check.key)}
                disabled={busy}
              />
              <span>
                <span className="block font-semibold">{check.label}</span>
                <span className="block text-xs leading-5 text-muted">{check.hint}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      {props.blockers.length > 0 ? (
        <div className="mt-4 rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
          <p className="font-semibold text-ink">Not ready to approve yet</p>
          <ul className="mt-1 space-y-1">
            {props.blockers.map((blocker) => (
              <li key={blocker}>• {blocker}</li>
            ))}
          </ul>
          <p className="mt-2">Use Ask for changes at the top so the tutor knows what to fix.</p>
        </div>
      ) : null}

      <button
        type="button"
        className="btn-primary mt-4 w-full sm:w-auto"
        disabled={!props.canApprove || !allTicked || busy}
        onClick={() => void approve()}
      >
        {busy ? "Approving…" : "Approve this tutor"}
      </button>
      {props.canApprove && !allTicked ? (
        <p className="mt-2 text-xs text-muted">
          {TUTOR_REVIEW_CHECKS.length - ticked.size} check
          {TUTOR_REVIEW_CHECKS.length - ticked.size === 1 ? "" : "s"} left before you can approve.
        </p>
      ) : null}

    </div>
  );
}
