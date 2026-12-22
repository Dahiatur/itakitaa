"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { adminCodeError } from "@/components/auth/adminCodeErrors";
import { updateSession } from "@/lib/session-update";

/** The admin's second login step (D080): a code from the app, or a recovery code. */
export function AdminCodeForm({ next }: { next: string }) {
  const router = useRouter();
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const ready = useRecovery ? recoveryCode.replace(/[^a-z0-9]/gi, "").length === 8 : code.length === 6;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const session = await updateSession(
      useRecovery ? { action: "verifyAdminCode", recoveryCode } : { action: "verifyAdminCode", code },
    );
    if (!session || session.updateError) {
      if (session?.updateError === "ADMIN_SESSION_ENDED") {
        await signOut({ callbackUrl: `/login?ended=admin&callbackUrl=${encodeURIComponent(next)}` });
        return;
      }
      setError(adminCodeError(session?.updateError));
      setSubmitting(false);
      return;
    }
    router.push(useRecovery ? "/admin/security?recovered=1" : next);
    router.refresh();
  }

  function switchMode() {
    setUseRecovery(!useRecovery);
    setError(null);
  }

  return (
    <AuthCard
      title="Enter your admin code"
      subtitle="Open your authenticator app and type the 6-digit code for itakitaa."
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
        {error ? (
          <div className="error-box" role="alert">
            {error}
          </div>
        ) : null}

        {useRecovery ? (
          <div>
            <label htmlFor="admin-recovery-code" className="label">
              Recovery code
            </label>
            <input
              id="admin-recovery-code"
              className="field font-mono tracking-[0.2em]"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={9}
              placeholder="abcd-2345"
              value={recoveryCode}
              onChange={(event) => setRecoveryCode(event.target.value)}
              required
            />
            <p className="mt-2 text-xs leading-5 text-muted">
              Each recovery code works once. After logging in, move your codes to a new phone on the Security page.
            </p>
          </div>
        ) : (
          <div>
            <label htmlFor="admin-code" className="label">
              6-digit code
            </label>
            <input
              id="admin-code"
              className="field tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              required
            />
          </div>
        )}

        <button type="submit" className="btn-primary w-full" disabled={submitting || !ready}>
          {submitting ? "Checking…" : "Confirm and continue"}
        </button>

        <button type="button" className="btn-secondary w-full" onClick={switchMode} disabled={submitting}>
          {useRecovery ? "Use the app code instead" : "Lost your phone? Use a recovery code"}
        </button>
      </form>
    </AuthCard>
  );
}
