"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { postJson } from "@/lib/client-api";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    setError(null);

    const result = await postJson<{ message: string }>(
      "/api/auth/forgot-password",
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
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a reset link. The link is valid for one hour."
      footer={
        <p>
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-brand">
            Back to log in
          </Link>
        </p>
      }
    >
      {message ? <div className="success-box mb-4">{message}</div> : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? <div className="error-box">{error}</div> : null}

        <div>
          <label htmlFor="forgot-email" className="label">
            Email
          </label>
          <input
            id="forgot-email"
            type="email"
            className="field"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </div>

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={submitting}
        >
          {submitting ? "Sending…" : "Send reset link"}
        </button>
      </form>
    </AuthCard>
  );
}
