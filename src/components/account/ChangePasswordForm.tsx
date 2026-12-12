"use client";

import Link from "next/link";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { postJson } from "@/lib/client-api";

export function ChangePasswordForm({
  email,
  usesGoogle,
}: {
  email: string;
  usesGoogle: boolean;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkState, setLinkState] = useState<"idle" | "sending" | "sent">("idle");
  const [linkMessage, setLinkMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (next.length < 8) {
      setError("Use at least 8 characters for your new password.");
      return;
    }
    if (next !== confirm) {
      setError("The new passwords don't match. Please try again.");
      return;
    }

    setSubmitting(true);
    const result = await postJson<{ message: string }>("/api/account/password", {
      currentPassword: current,
      newPassword: next,
    });

    if (!result.ok) {
      setError(result.error.message);
      setSubmitting(false);
      return;
    }

    setDone(true);
    setSubmitting(false);
  }

  async function sendResetLink() {
    setLinkState("sending");
    setLinkMessage(null);
    const result = await postJson<{ message: string }>("/api/auth/forgot-password", { email });
    if (!result.ok) {
      setLinkMessage(result.error.message);
      setLinkState("idle");
      return;
    }
    setLinkMessage(`We've sent a link to ${email}. It works for one hour. Check spam too.`);
    setLinkState("sent");
  }

  if (done) {
    return (
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">Password changed</h1>
        <p className="mt-2 text-muted">
          You&apos;ve been signed out everywhere, this device included. Log in again with your
          new password.
        </p>
        <button
          type="button"
          className="btn-primary mt-6 w-full"
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          Log in again
        </button>
      </div>
    );
  }

  return (
    <div className="card p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold tracking-tight">Change password</h1>
      <p className="mt-2 text-muted">
        After the change you&apos;ll be signed out on every device, so only someone with the new
        password can get back in.
      </p>

      {usesGoogle ? (
        <div className="mt-4 rounded-card border border-rule bg-panel p-4 text-small">
          <p>
            You sign in with Google. If you never set a password here, you don&apos;t have one
            yet. We can email you a link to set one.
          </p>
          {linkMessage ? (
            <p className={linkState === "sent" ? "success-box mt-3" : "error-box mt-3"}>
              {linkMessage}
            </p>
          ) : null}
          {linkState !== "sent" ? (
            <button
              type="button"
              className="btn-secondary mt-3 w-full"
              onClick={sendResetLink}
              disabled={linkState === "sending"}
            >
              {linkState === "sending" ? "Sending…" : "Email me a link to set a password"}
            </button>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        {error ? <div className="error-box">{error}</div> : null}

        <div>
          <label htmlFor="current-password" className="label">
            Current password
          </label>
          <input
            id="current-password"
            type="password"
            className="field"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            autoComplete="current-password"
            required
          />
          <p className="mt-1 text-small text-muted">
            Forgot it?{" "}
            <Link href="/forgot-password" className="font-semibold text-brand">
              Get a reset link
            </Link>
          </p>
        </div>

        <div>
          <label htmlFor="new-password" className="label">
            New password
          </label>
          <input
            id="new-password"
            type="password"
            className="field"
            value={next}
            onChange={(event) => setNext(event.target.value)}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            required
          />
        </div>

        <div>
          <label htmlFor="confirm-new-password" className="label">
            Confirm new password
          </label>
          <input
            id="confirm-new-password"
            type="password"
            className="field"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            placeholder="Type it again"
            required
          />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? "Changing…" : "Change password"}
        </button>
      </form>
    </div>
  );
}
