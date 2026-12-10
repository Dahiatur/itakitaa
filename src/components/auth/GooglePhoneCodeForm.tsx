"use client";

import { useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { postJson } from "@/lib/client-api";
import { updateSession } from "@/lib/session-update";

type SendResponse = { codeRequired: boolean; message?: string };

const codeErrors: Record<string, string> = {
  PHONE_CODE_REQUIRED: "Enter the 6-digit code from the SMS.",
  CODE_INCORRECT: "That code doesn't match. Check the SMS and try again.",
  CODE_EXPIRED: "That code has expired. Tap “Send a new code”.",
  TOO_MANY_ATTEMPTS: "Too many wrong tries. Tap “Send a new code”.",
};

/** The SMS step for students who logged in with Google (D048, D053). */
export function GooglePhoneCodeForm({ next }: { next: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const requested = useRef(false);

  async function sendCode() {
    setError(null);
    setNotice(null);
    const result = await postJson<SendResponse>("/api/auth/google/phone-code", {});
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    if (!result.data.codeRequired) {
      router.push(next);
      router.refresh();
      return;
    }
    setNotice(result.data.message ?? null);
  }

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    void sendCode();
    // Send one code when the page opens; resends are manual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const session = await updateSession({ action: "verifyPhoneCode", code });
    if (!session || session.updateError) {
      setError(
        (session?.updateError && codeErrors[session.updateError]) ||
          "We couldn't check that code just now. Please try again.",
      );
      setSubmitting(false);
      return;
    }

    router.push(next);
    router.refresh();
  }

  async function resend() {
    setSubmitting(true);
    await sendCode();
    setSubmitting(false);
  }

  return (
    <AuthCard
      title="Confirm it's you"
      subtitle="For your safety, students confirm each login with a code sent to their phone."
      footer={
        <p>
          Wrong account?{" "}
          <button
            type="button"
            className="font-semibold text-brand"
            onClick={() => void signOut({ callbackUrl: "/login" })}
          >
            Log out
          </button>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? <div className="error-box">{error}</div> : null}
        {notice ? <div className="success-box">{notice}</div> : null}

        <div>
          <label htmlFor="google-login-code" className="label">
            Code from the SMS
          </label>
          <input
            id="google-login-code"
            className="field tracking-[0.3em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            required
          />
        </div>

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={submitting || code.length !== 6}
        >
          {submitting ? "Checking…" : "Confirm and continue"}
        </button>

        <button
          type="button"
          className="btn-secondary w-full"
          onClick={resend}
          disabled={submitting}
        >
          Send a new code
        </button>
      </form>
    </AuthCard>
  );
}
