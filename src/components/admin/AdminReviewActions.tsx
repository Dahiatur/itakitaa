"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

type ReviewActionResponse = {
  reviewId: string;
  isHidden: boolean;
  ratingAvg: number;
  ratingCount: number;
  message: string;
};

export function AdminReviewActions(props: {
  reviewId: string;
  isHidden: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "hide">("idle");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function hide() {
    setBusy(true);
    setError(null);
    const result = await postJson<ReviewActionResponse>(
      `/api/admin/reviews/${props.reviewId}/hide`,
      { reason },
    );
    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setDone(result.data.message);
    setMode("idle");
    router.refresh();
  }

  async function unhide() {
    if (
      !globalThis.confirm(
        "Make this review public again? The tutor's rating will be recalculated immediately.",
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    const result = await postJson<ReviewActionResponse>(
      `/api/admin/reviews/${props.reviewId}/unhide`,
      {},
    );
    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setDone(result.data.message);
    router.refresh();
  }

  return (
    <div className="mt-3 border-t border-line pt-3">
      {error ? (
        <p className="error-box mb-2" role="alert">
          {error}
        </p>
      ) : null}
      {done ? <p className="success-box mb-2">{done}</p> : null}

      {props.isHidden ? (
        <button
          type="button"
          className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
          disabled={busy}
          onClick={() => void unhide()}
        >
          {busy ? "Working..." : "Make visible again"}
        </button>
      ) : mode === "idle" ? (
        <button
          type="button"
          className="btn-secondary min-h-9 px-3 py-1.5 text-sm text-danger hover:bg-danger-soft"
          disabled={busy}
          onClick={() => setMode("hide")}
        >
          Hide review
        </button>
      ) : (
        <div>
          <label htmlFor={`hide-reason-${props.reviewId}`} className="label">
            Why should this review be hidden?
          </label>
          <textarea
            id={`hide-reason-${props.reviewId}`}
            className="field min-h-20 resize-y"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={600}
            placeholder="The review names a third person and shares their phone number."
            disabled={busy}
          />
          <p className="mt-1 text-xs leading-5 text-muted">
            This note stays in the audit log and is shown to the student on
            their booking page.
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="btn-primary w-full bg-danger hover:bg-danger/90 sm:w-auto"
              disabled={busy || reason.trim().length < 10}
              onClick={() => void hide()}
            >
              {busy ? "Hiding..." : "Hide review"}
            </button>
            <button
              type="button"
              className="btn-secondary w-full sm:w-auto"
              disabled={busy}
              onClick={() => {
                setMode("idle");
                setError(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
