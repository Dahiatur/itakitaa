"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import { postJson } from "@/lib/client-api";

type VerifyResponse = { email: string; message: string };

export function VerifyEmailPanel({ token }: { token?: string }) {
  const [submitting, setSubmitting] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleVerify() {
    if (!token) return;
    setSubmitting(true);
    setError(null);

    const result = await postJson<VerifyResponse>("/api/auth/verify-email", {
      token,
    });

    if (!result.ok) {
      setError(result.error.message);
      setSubmitting(false);
      return;
    }

    setVerifiedEmail(result.data.email);
    setSubmitting(false);
  }

  if (verifiedEmail) {
    return (
      <AuthCard
        title="Email verified ✓"
        subtitle={`${verifiedEmail} is confirmed. You're ready to use itakitaa.`}
      >
        <div className="success-box">
          Thanks for confirming. Now go find someone who gets the chapter.
        </div>
        <Link href="/login" className="btn-primary mt-5 w-full">
          Log in to continue
        </Link>
      </AuthCard>
    );
  }

  if (!token) {
    return (
      <AuthCard
        title="Check your inbox"
        subtitle="Open the verification link we emailed you. It works for 24 hours."
      >
        <div className="rounded-xl border border-line bg-cream p-4 text-sm leading-6 text-muted">
          Can&apos;t find it? Check spam, then send yourself a fresh link below.
        </div>
        <div className="mt-4">
          <ResendVerificationForm />
        </div>
        <p className="mt-5 text-center text-sm text-muted">
          Already verified?{" "}
          <Link href="/login" className="font-semibold text-brand">
            Log in
          </Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="One quick click"
      subtitle="Confirm your email so we know it's really you."
    >
      {error ? <div className="error-box mb-4">{error}</div> : null}

      <button
        type="button"
        onClick={handleVerify}
        className="btn-primary w-full"
        disabled={submitting}
      >
        {submitting ? "Verifying…" : "Verify my email"}
      </button>

      {error ? (
        <div className="mt-5">
          <ResendVerificationForm />
        </div>
      ) : null}
    </AuthCard>
  );
}
