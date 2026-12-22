"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/kit";
import { postJson, type ApiFieldErrors } from "@/lib/client-api";

/**
 * Add or change the tutor's bKash payout number (D081). Saving only sends a
 * confirm link to the tutor's email; the number counts once that's clicked.
 */
export function PayoutNumberForm({
  hasNumber,
  defaultName,
}: {
  hasNumber: boolean;
  defaultName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!hasNumber);
  const [number, setNumber] = useState("");
  const [confirmNumber, setConfirmNumber] = useState("");
  const [accountName, setAccountName] = useState(defaultName);
  const [personalAccount, setPersonalAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<ApiFieldErrors>({});
  const [done, setDone] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    const result = await postJson<{ message: string }>("/api/account/payout-number", {
      number,
      confirmNumber,
      accountName,
      personalAccount,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      setFields(result.error.fields ?? {});
      return;
    }
    setDone(result.data.message);
    setNumber("");
    setConfirmNumber("");
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <div className="space-y-3">
        {done ? <p className="success-box" role="status">{done}</p> : null}
        <button type="button" className="btn-secondary min-h-10 px-4 text-sm" onClick={() => setOpen(true)}>
          {hasNumber ? "Change payout number" : "Add payout number"}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error ? <p className="error-box" role="alert">{error}</p> : null}
      <Field
        id="payout-number"
        label="bKash number"
        inputMode="tel"
        autoComplete="off"
        placeholder="01XXXXXXXXX"
        value={number}
        onChange={(e) => setNumber(e.target.value)}
        error={fields.number}
        disabled={busy}
      />
      <Field
        id="payout-number-again"
        label="Type it again"
        inputMode="tel"
        autoComplete="off"
        placeholder="01XXXXXXXXX"
        value={confirmNumber}
        onChange={(e) => setConfirmNumber(e.target.value)}
        error={fields.confirmNumber}
        disabled={busy}
      />
      <Field
        id="payout-account-name"
        label="Name on this bKash account"
        autoComplete="name"
        value={accountName}
        onChange={(e) => setAccountName(e.target.value)}
        error={fields.accountName}
        hint="As bKash shows it. If the account is in a parent's name, write their name."
        disabled={busy}
      />
      <label className="flex items-start gap-3 text-small leading-6">
        <input
          type="checkbox"
          className="mt-1 size-5 shrink-0 accent-ballpoint"
          checked={personalAccount}
          onChange={(e) => setPersonalAccount(e.target.checked)}
          disabled={busy}
        />
        <span>
          This is a personal bKash account, not an agent or merchant account.
          {fields.personalAccount ? (
            <span className="mt-1 block text-margin-text">{fields.personalAccount}</span>
          ) : null}
        </span>
      </label>
      <p className="text-small leading-6 text-muted">
        We&apos;ll email you a link to confirm. {hasNumber
          ? "Your current number keeps working until you click it, and payouts then wait 72 hours to keep your earnings safe."
          : "Payouts start from the next Sunday after you click it."}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" className="btn-primary sm:w-auto" disabled={busy}>
          {busy ? "Sending link…" : "Email me a confirm link"}
        </button>
        {hasNumber ? (
          <button type="button" className="btn-secondary sm:w-auto" onClick={() => setOpen(false)} disabled={busy}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
