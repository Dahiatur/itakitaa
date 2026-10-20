"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";

export function LoginForm({
  registered,
  callbackUrl,
}: {
  registered?: boolean;
  callbackUrl?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const safeCallback =
    callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
      ? callbackUrl
      : "/dashboard";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (!result || result.error) {
      setError(
        result?.error === "CredentialsSignin"
          ? "That email or password didn't match. Try again, or reset your password."
          : "We couldn't reach the database just now. Please try again in a moment.",
      );
      setSubmitting(false);
      return;
    }

    router.push(safeCallback);
    router.refresh();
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

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? <div className="error-box">{error}</div> : null}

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

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={submitting}
        >
          {submitting ? "Logging in…" : "Log in"}
        </button>

        <p className="text-center text-sm">
          <Link href="/forgot-password" className="text-muted hover:text-ink">
            Forgot your password?
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
