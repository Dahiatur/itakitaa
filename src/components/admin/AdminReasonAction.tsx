"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/**
 * One admin action that needs a written reason: a short explanation, a
 * reason box and a button. Used for pausing a tutor, fraud watch and phone
 * resets (D063).
 */
export function AdminReasonAction(props: {
  title: string;
  description: string;
  url: string;
  buttonLabel: string;
  placeholder: string;
  /** Extra JSON sent with the reason. */
  extra?: Record<string, unknown>;
  tone?: "primary" | "danger";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(props.url, { ...props.extra, reason });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setDone(result.data.message);
    setReason("");
    setOpen(false);
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold">{props.title}</h3>
          <p className="mt-0.5 text-xs leading-5 text-muted">{props.description}</p>
        </div>
        <button
          type="button"
          className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          {open ? "Cancel" : props.buttonLabel}
        </button>
      </div>
      {error ? <p className="error-box mt-2" role="alert">{error}</p> : null}
      {done ? <p className="success-box mt-2">{done}</p> : null}
      {open ? (
        <div className="mt-2">
          <textarea
            className="field min-h-20 resize-y"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={600}
            placeholder={props.placeholder}
            aria-label={`Reason: ${props.title}`}
            disabled={busy}
          />
          <button
            type="button"
            className={props.tone === "danger" ? "btn mt-2 w-full bg-margin text-white hover:bg-margin-text sm:w-auto" : "btn-primary mt-2 w-full sm:w-auto"}
            disabled={busy || reason.trim().length < 10}
            onClick={() => void submit()}
          >
            {busy ? "Saving…" : `Confirm: ${props.buttonLabel.toLowerCase()}`}
          </button>
          <p className="mt-1 text-xs text-muted">A reason of at least 10 characters goes to the audit log.</p>
        </div>
      ) : null}
    </div>
  );
}
