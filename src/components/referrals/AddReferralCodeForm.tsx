"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/** Add a friend's code after signing up (D070). */
export function AddReferralCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>("/api/account/referral", { code });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.fields?.code ?? result.error.message);
      return;
    }
    setDone(result.data.message);
    router.refresh();
  }

  if (done) return <p className="success-box" role="status">{done}</p>;

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <div className="flex-1">
        <label htmlFor="friend-code" className="sr-only">
          Friend&apos;s invite code
        </label>
        <input
          id="friend-code"
          className="field uppercase"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="e.g. RAFIQ-7K2Q"
          autoComplete="off"
          autoCapitalize="characters"
          aria-invalid={error ? true : undefined}
        />
        {error ? <p className="mt-1 text-sm text-danger">{error}</p> : null}
      </div>
      <button type="submit" className="btn-secondary" disabled={busy || code.trim().length < 4}>
        {busy ? "Checking..." : "Add code"}
      </button>
    </form>
  );
}
