"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { GoogleButton, OrDivider } from "@/components/auth/GoogleButton";
import { postJson } from "@/lib/client-api";

type LoginCodeResponse = {
  codeRequired: boolean;
  maskedPhone?: string;
  firstTime?: boolean;
  message?: string;
};

const codeErrors: Record<string, string> = {
  PHONE_CODE_REQUIRED: "Enter the 6-digit code from the SMS.",
  CODE_INCORRECT: "That code doesn't match. Check the SMS and try again.",
  CODE_EXPIRED: "That code has expired. Tap “Send a new code”.",
  TOO_MANY_ATTEMPTS: "Too many wrong tries. Tap “Send a new code”.",
};

const googleErrors: Record<string, string> = {
  GoogleEmailUnverified:
    "Google hasn't confirmed that email address yet, so we can't use it to log you in.",
  GoogleBlocked:
    "This account can't log in right now. Please contact support if you think that's a mistake.",
  GoogleMismatch:
    "This email is already linked to a different Google account. Log in with that one, or use your password.",
  GoogleUnavailable: "We couldn't finish the Google login just now. Please try again in a moment.",
};

export function LoginForm({
  registered,
  callbackUrl,
  googleEnabled = false,
  initialError,
}: {
  registered?: boolean;
  callbackUrl?: string;
  googleEnabled?: boolean;
  initialError?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeStep, setCodeStep] = useState<LoginCodeResponse | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    initialError
      ? (googleErrors[initialError] ??
          "That login didn't work. Please try again, or use your email and password.")
      : null,
  );

  const safeCallback =
    callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
      ? callbackUrl
      : "/dashboard";

  async function requestCode(): Promise<LoginCodeResponse | null> {
    const result = await postJson<LoginCodeResponse>("/api/auth/login-code", {
      email,
      password,
    });
    if (!result.ok) {
      setError(result.error.message);
      return null;
    }
    return result.data;
  }

  async function finishSignIn(withCode?: string) {
    const result = await signIn("credentials", {
      email,
      password,
      code: withCode ?? "",
      redirect: false,
    });

    if (!result || result.error) {
      const message = result?.error ? codeErrors[result.error] : undefined;
      setError(
        message ??
          (result?.error === "CredentialsSignin"
            ? "That email or password didn't match. Try again, or reset your password."
            : "We couldn't reach the database just now. Please try again in a moment."),
      );
      setSubmitting(false);
      return;
    }

    router.push(safeCallback);
    router.refresh();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    if (codeStep) {
      await finishSignIn(code);
      return;
    }

    const step = await requestCode();
    if (!step) {
      setSubmitting(false);
      return;
    }

    if (!step.codeRequired) {
      await finishSignIn();
      return;
    }

    setCodeStep(step);
    setNotice(step.message ?? null);
    setSubmitting(false);
  }

  async function resendCode() {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const step = await requestCode();
    if (step?.codeRequired) setNotice(step.message ?? null);
    setSubmitting(false);
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Log in to see your sessions, messages, and payments."
      footer={
        <p>
          New here?{" "}
          <Link href="/register" className="font-semibold text-brand">
            Create an account
          </Link>
        </p>
      }
    >
      {registered ? (
        <div className="success-box mb-4">
          Account created. Check your email for the verification link.
        </div>
      ) : null}

      {googleEnabled && !codeStep ? (
        <>
          <GoogleButton next={safeCallback} />
          <OrDivider />
        </>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? <div className="error-box">{error}</div> : null}

        {codeStep ? (
          <div className="space-y-3">
            {notice ? <div className="success-box">{notice}</div> : null}
            <p className="text-sm leading-6 text-muted">
              {codeStep.firstTime
                ? "This confirms your phone number. After this, you'll get a fresh code each time you log in."
                : "For your safety, students confirm each login with a code sent to their phone."}
            </p>
            <div>
              <label htmlFor="login-code" className="label">
                Code from the SMS
              </label>
              <input
                id="login-code"
                className="field tracking-[0.3em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                required
              />
            </div>
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="login-email" className="label">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                className="field"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label htmlFor="login-password" className="label">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                className="field"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="Your password"
                required
              />
            </div>
          </>
        )}

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={submitting || (codeStep !== null && code.length !== 6)}
        >
          {submitting
            ? "Logging in…"
            : codeStep
              ? "Confirm and log in"
              : "Log in"}
        </button>

        {codeStep ? (
          <button
            type="button"
            className="btn-secondary w-full"
            onClick={resendCode}
            disabled={submitting}
          >
            Send a new code
          </button>
        ) : null}

        <p className="text-center text-sm">
          <Link href="/forgot-password" className="text-muted hover:text-ink">
            Forgot your password?
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
