"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { QrSetup } from "@/components/admin/security/QrSetup";
import { RecoveryCodesList } from "@/components/admin/security/RecoveryCodesList";
import { postJson } from "@/lib/client-api";

function CodeInput(props: { id: string; label: string; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  return (
    <div>
      <label htmlFor={props.id} className="label">
        {props.label}
      </label>
      <input
        id={props.id}
        className="field max-w-48 tracking-[0.3em]"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={props.value}
        disabled={props.disabled}
        onChange={(event) => props.onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
      />
    </div>
  );
}

/** New recovery codes, after a current code (D080). */
export function RegenerateRecoveryCodes() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ codes: string[] }>("/api/admin/security/recovery-codes", { code });
    setBusy(false);
    setCode("");
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setCodes(result.data.codes);
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold">Make new recovery codes</h3>
          <p className="mt-0.5 text-xs leading-5 text-muted">Your old unused codes stop working straight away.</p>
        </div>
        <button type="button" className="btn-secondary min-h-9 px-3 py-1.5 text-sm" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "Cancel" : "New codes"}
        </button>
      </div>
      {error ? <p className="error-box" role="alert">{error}</p> : null}
      {open ? (
        <div className="space-y-2">
          <CodeInput id="regen-code" label="Code from your app" value={code} onChange={setCode} disabled={busy} />
          <button type="button" className="btn-primary w-full sm:w-auto" disabled={busy || code.length !== 6} onClick={() => void submit()}>
            {busy ? "Making codes…" : "Confirm: make new codes"}
          </button>
        </div>
      ) : null}
      {codes ? (
        <div className="space-y-2">
          <p className="success-box">Here are your new codes. They are shown only now.</p>
          <RecoveryCodesList codes={codes} />
        </div>
      ) : null}
    </div>
  );
}

/** Move the authenticator to a new phone: old code, new QR, new code (D080). */
export function MoveToNewPhone({ pending }: { pending: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [qr, setQr] = useState<{ qrDataUrl: string; secretForTyping: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ qrDataUrl: string; secretForTyping: string }>("/api/admin/security/phone/start", { code });
    setBusy(false);
    setCode("");
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setQr(result.data);
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>("/api/admin/security/phone/confirm", { code });
    setBusy(false);
    setCode("");
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setDone(result.data.message);
    setQr(null);
    setOpen(false);
    router.refresh();
  }

  async function cancel() {
    setOpen(false);
    setQr(null);
    setCode("");
    setError(null);
    if (pending || qr) {
      await postJson("/api/admin/security/phone/cancel", {});
      router.refresh();
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold">Move to a new phone</h3>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Type a code from your current phone, then scan a new QR code on the new one.
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
          onClick={() => (open ? void cancel() : setOpen(true))}
          aria-expanded={open}
        >
          {open ? "Cancel" : "Move phone"}
        </button>
      </div>
      {error ? <p className="error-box" role="alert">{error}</p> : null}
      {done ? <p className="success-box">{done}</p> : null}
      {open && !qr ? (
        <div className="space-y-2">
          <CodeInput id="phone-old-code" label="Code from your current phone" value={code} onChange={setCode} disabled={busy} />
          <button type="button" className="btn-primary w-full sm:w-auto" disabled={busy || code.length !== 6} onClick={() => void start()}>
            {busy ? "Checking…" : "Show the new QR code"}
          </button>
        </div>
      ) : null}
      {open && qr ? (
        <div className="space-y-3">
          <QrSetup qrDataUrl={qr.qrDataUrl} secretForTyping={qr.secretForTyping} />
          <CodeInput id="phone-new-code" label="Code from the new phone" value={code} onChange={setCode} disabled={busy} />
          <button type="button" className="btn-primary w-full sm:w-auto" disabled={busy || code.length !== 6} onClick={() => void confirm()}>
            {busy ? "Checking…" : "Confirm the new phone"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Ends every login of this admin, this one too (D080). */
export function SignOutEverywhere() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    const result = await postJson("/api/admin/security/sign-out-everywhere", {});
    if (!result.ok) {
      setBusy(false);
      setError(result.error.message);
      return;
    }
    await signOut({ callbackUrl: "/login" });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold">Sign out everywhere</h3>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Ends this admin login on every phone and computer, this one included. Use it if a device was lost or shared.
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
          onClick={() => setConfirming(!confirming)}
          aria-expanded={confirming}
        >
          {confirming ? "Cancel" : "Sign out everywhere"}
        </button>
      </div>
      {error ? <p className="error-box" role="alert">{error}</p> : null}
      {confirming ? (
        <button
          type="button"
          className="btn w-full bg-margin text-white hover:bg-margin-text sm:w-auto"
          disabled={busy}
          onClick={() => void submit()}
        >
          {busy ? "Signing out…" : "Confirm: sign out everywhere"}
        </button>
      ) : null}
    </div>
  );
}

/** An owner resets another admin's two-factor login (D080). */
export function AdminTwoFactorReset({ userId, name }: { userId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(`/api/admin/users/${userId}/two-factor-reset`, { reason, code });
    setBusy(false);
    setCode("");
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setDone(result.data.message);
    setReason("");
    setOpen(false);
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold">Reset two-factor login</h3>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Only when {name} has lost their phone and their recovery codes. They are signed out and set up the app again
            at their next login. Both of you get an email.
          </p>
        </div>
        <button type="button" className="btn-secondary min-h-9 px-3 py-1.5 text-sm" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "Cancel" : "Reset two-factor"}
        </button>
      </div>
      {error ? <p className="error-box mt-2" role="alert">{error}</p> : null}
      {done ? <p className="success-box mt-2">{done}</p> : null}
      {open ? (
        <div className="mt-2 space-y-2">
          <textarea
            className="field min-h-20 resize-y"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={600}
            placeholder="Phone stolen on 21 Dec; recovery codes were saved on the same phone."
            aria-label="Reason: reset two-factor login"
            disabled={busy}
          />
          <CodeInput id="reset-own-code" label="Your own code, to confirm it's you" value={code} onChange={setCode} disabled={busy} />
          <button
            type="button"
            className="btn w-full bg-margin text-white hover:bg-margin-text sm:w-auto"
            disabled={busy || reason.trim().length < 10 || code.length !== 6}
            onClick={() => void submit()}
          >
            {busy ? "Resetting…" : "Confirm: reset two-factor"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
