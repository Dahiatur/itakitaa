"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";
import { TUTOR_CHANGE_TEMPLATES, TUTOR_REVIEW_CHECKS } from "@/lib/people";

type DecisionResponse = {
  tutorId: string;
  status: string;
  message: string;
};

/**
 * Review a submitted tutor (D065): the automatic blockers, then the checks a
 * person makes by eye. Approve unlocks only when both are clear; the server
 * checks the same. "Ask for changes" starts from a ready-made note.
 */
export function AdminTutorActions(props: {
  tutorId: string;
  canApprove: boolean;
  blockers: string[];
}) {
  const router = useRouter();
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"idle" | "reject">("idle");
  const [templateKey, setTemplateKey] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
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

  function applyTemplate(key: string) {
    const template = TUTOR_CHANGE_TEMPLATES.find((t) => t.key === key);
    if (!template) return;
    setTemplateKey(key);
    setReason(template.text);
  }

  async function approve() {
    setBusy("approve");
    setError(null);
    const result = await postJson<DecisionResponse>(
      `/api/admin/tutors/${props.tutorId}/approve`,
      { checks: [...ticked] },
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
      { reason, templateKey },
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
                disabled={busy !== null}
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
          <p className="mt-2">Ask for changes so the tutor knows exactly what to fix.</p>
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="btn-primary w-full sm:w-auto"
          disabled={!props.canApprove || !allTicked || busy !== null}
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
          {mode === "reject" ? "Cancel" : "Ask for changes"}
        </button>
      </div>
      {props.canApprove && !allTicked ? (
        <p className="mt-2 text-xs text-muted">
          {TUTOR_REVIEW_CHECKS.length - ticked.size} check
          {TUTOR_REVIEW_CHECKS.length - ticked.size === 1 ? "" : "s"} left before you can approve.
        </p>
      ) : null}

      {mode === "reject" ? (
        <div className="mt-4 border-t border-line pt-4">
          <p className="label">Start from a note</p>
          <div className="flex flex-wrap gap-2">
            {TUTOR_CHANGE_TEMPLATES.map((template) => (
              <button
                key={template.key}
                type="button"
                onClick={() => applyTemplate(template.key)}
                aria-pressed={templateKey === template.key}
                className="min-h-9 rounded-full border border-rule px-3 py-1 text-sm font-semibold hover:border-ballpoint aria-pressed:border-ballpoint aria-pressed:bg-ballpoint aria-pressed:text-white"
              >
                {template.label}
              </button>
            ))}
          </div>
          <label htmlFor="rejection-reason" className="label mt-3">
            What should the tutor fix?
          </label>
          <textarea
            id="rejection-reason"
            className="field min-h-28 resize-y"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={600}
            placeholder="Pick a note above or write your own."
          />
          <p className="mt-1 text-xs leading-5 text-muted">
            The tutor gets this by email exactly as written. Edit it so it fits them.
          </p>
          <button
            type="button"
            className="btn-primary mt-3 w-full sm:w-auto"
            disabled={busy !== null || reason.trim().length < 10}
            onClick={() => void reject()}
          >
            {busy === "reject" ? "Sending…" : "Send and ask for changes"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
