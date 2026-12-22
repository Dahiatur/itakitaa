"use client";

import { useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { adminCodeError } from "@/components/auth/adminCodeErrors";
import { QrSetup } from "@/components/admin/security/QrSetup";
import { RecoveryCodesList } from "@/components/admin/security/RecoveryCodesList";
import { postJson } from "@/lib/client-api";
import { updateSession } from "@/lib/session-update";

type SetupResponse = { qrDataUrl: string; secretForTyping: string; recoveryCodes: string[] };

/**
 * First-time two-factor setup for an admin (D080): scan, save the recovery
 * codes, then prove it works with the first code.
 */
export function AdminTwoFactorSetup({ next }: { next: string }) {
  const router = useRouter();
  const [setup, setSetup] = useState<SetupResponse | null>(null);
  const [saved, setSaved] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    void (async () => {
      const result = await postJson<SetupResponse>("/api/auth/admin-two-factor/setup", {});
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setSetup(result.data);
    })();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const session = await updateSession({ action: "verifyAdminCode", code });
    if (!session || session.updateError) {
      setError(adminCodeError(session?.updateError));
      setSubmitting(false);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <AuthCard
      title="Protect the admin account"
      subtitle="Admin logins now need a code from an authenticator app as well as your password. This takes about 3 minutes, once."
      footer={
        <p>
          Not now?{" "}
          <button
            type="button"
            className="font-semibold text-brand"
            onClick={() => void signOut({ callbackUrl: "/login" })}
          >
            Log out
          </button>{" "}
          — the admin area stays closed until this is done.
        </p>
      }
    >
      {error ? (
        <div className="error-box mb-4" role="alert">
          {error}
        </div>
      ) : null}

      {!setup ? (
        <p className="text-sm text-muted">{error ? "" : "Preparing your QR code…"}</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <section className="space-y-2">
            <h2 className="text-base font-bold">1. Install an authenticator app</h2>
            <p className="text-sm leading-6 text-muted">
              Google Authenticator, Microsoft Authenticator or 2FAS. All are free on Android and iPhone.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold">2. Add itakitaa to the app</h2>
            <QrSetup qrDataUrl={setup.qrDataUrl} secretForTyping={setup.secretForTyping} />
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold">3. Save your recovery codes</h2>
            <p className="text-sm leading-6 text-muted">
              If you lose your phone, each of these lets you in once. Keep them off your phone: print them or put them
              in a password manager. They are shown only now.
            </p>
            <RecoveryCodesList codes={setup.recoveryCodes} />
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={saved}
                onChange={(event) => setSaved(event.target.checked)}
              />
              <span>I&apos;ve saved my recovery codes somewhere safe.</span>
            </label>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold">4. Type the code the app shows</h2>
            <div>
              <label htmlFor="admin-setup-code" className="label">
                6-digit code
              </label>
              <input
                id="admin-setup-code"
                className="field tracking-[0.3em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                required
              />
            </div>
            <button type="submit" className="btn-primary w-full" disabled={submitting || !saved || code.length !== 6}>
              {submitting ? "Checking…" : "Turn on and continue"}
            </button>
          </section>
        </form>
      )}
    </AuthCard>
  );
}
