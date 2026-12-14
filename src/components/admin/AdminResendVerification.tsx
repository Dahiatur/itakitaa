"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

export function AdminResendVerification({ userId }: { userId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(`/api/admin/users/${userId}/resend-verification`, {});
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setDone(result.data.message);
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold">Email not verified</h3>
          <p className="mt-0.5 text-xs leading-5 text-muted">Send a fresh verification link to their inbox.</p>
        </div>
        <button
          type="button"
          className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
          disabled={busy}
          onClick={() => void send()}
        >
          {busy ? "Sending…" : "Resend link"}
        </button>
      </div>
      {error ? <p className="error-box mt-2" role="alert">{error}</p> : null}
      {done ? <p className="success-box mt-2">{done}</p> : null}
    </div>
  );
}
