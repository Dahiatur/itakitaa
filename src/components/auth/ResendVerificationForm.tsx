"use client";

import { useState } from "react";
import { postJson } from "@/lib/client-api";

type ResendResponse = {
  sent: boolean;
  cooldown: boolean;
  message: string;
};

export function ResendVerificationForm({
  defaultEmail = "",
  lockedEmail = false,
}: {
  defaultEmail?: string;
  lockedEmail?: boolean;
}) {
  const [email, setEmail] = useState(defaultEmail);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);

    const result = await postJson<ResendResponse>(
      "/api/auth/resend-verification",
      { email },
    );

    if (!result.ok) {
      setError(result.error.message);
      setSubmitting(false);
      return;
    }

    setMessage(result.data.message);
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {!lockedEmail ? (
        <div>
          <label htmlFor="resend-email" className="label">
            Your email
          </label>
          <input
            id="resend-email"
            type="email"
            className="field"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </div>
      ) : null}

      {message ? <div className="success-box">{message}</div> : null}
      {error ? <div className="error-box">{error}</div> : null}

      <button
        type="submit"
        className="btn-secondary w-full"
        disabled={submitting}
      >
        {submitting ? "Sending…" : "Send a fresh verification link"}
      </button>
    </form>
  );
}
