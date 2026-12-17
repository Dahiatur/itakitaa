"use client";

import { useState } from "react";
import { postJson } from "@/lib/client-api";

export function ParentLinkButton(props: { token: string; action: "confirm" | "stop" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function press() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>("/api/parent-link", { token: props.token });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setDone(result.data.message);
  }

  if (done) return <p className="success-box" role="status">{done}</p>;
  return (
    <div className="space-y-3">
      {error ? <p className="error-box" role="alert">{error}</p> : null}
      <button
        type="button"
        className={props.action === "confirm" ? "btn-primary w-full" : "btn-secondary w-full"}
        disabled={busy}
        onClick={() => void press()}
      >
        {busy ? "One moment..." : props.action === "confirm" ? "Yes, send me the notes" : "Stop these emails"}
      </button>
    </div>
  );
}
