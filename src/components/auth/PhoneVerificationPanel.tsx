"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { postJson } from "@/lib/client-api";

type SendResponse = {
  sent: boolean;
  cooldown: boolean;
  alreadyVerified: boolean;
  message: string;
};

export function PhoneVerificationPanel({ maskedPhone }: { maskedPhone: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function requestCode() {
    setBusy(true);
    setMessage(null);
    setError(null);

    const result = await postJson<SendResponse>("/api/auth/phone/send", {});
    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    if (result.data.alreadyVerified) {
      router.refresh();
      return;
    }

    setCodeSent(true);
    setMessage(result.data.message);
  }

  async function submitCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);

    const result = await postJson<{ verified: boolean; message: string }>(
      "/api/auth/phone/verify",
      { code },
    );
    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setMessage(result.data.message);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm leading-6 text-muted">
        We&apos;ll text a 6-digit code to <strong>{maskedPhone}</strong>. You
        only do this once.
      </p>

      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      {codeSent ? (
        <form onSubmit={submitCode} className="space-y-3">
          <div>
            <label htmlFor="phone-code" className="label">
              Code from the SMS
            </label>
            <input
              id="phone-code"
              className="field tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              required
            />
          </div>
          <button
            type="submit"
            className="btn-primary w-full"
            disabled={busy || code.length !== 6}
          >
            {busy ? "Checking…" : "Confirm my phone"}
          </button>
          <button
            type="button"
            className="btn-secondary w-full"
            onClick={requestCode}
            disabled={busy}
          >
            Send a new code
          </button>
        </form>
      ) : (
        <button
          type="button"
          className="btn-primary w-full"
          onClick={requestCode}
          disabled={busy}
        >
          {busy ? "Sending…" : "Text me a code"}
        </button>
      )}
    </div>
  );
}
