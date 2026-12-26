"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CopyButton } from "@/components/kit";
import { postJson } from "@/lib/client-api";

/**
 * One tutor's row in a weekly batch (D081): copy the number and amount for
 * the bKash app, then record the TrxID, or mark the send as failed.
 */
export function AdminTransferActions(props: {
  transferId: string;
  amount: number;
  toNumber: string;
  accountName: string;
  needsNameCheck: boolean;
  numberChanged: boolean;
  holdLabel: string | null;
}) {
  const router = useRouter();
  const [trxId, setTrxId] = useState("");
  // The tick belongs to the name it was made against.
  const [checkedName, setCheckedName] = useState<string | null>(null);
  const nameChecked = checkedName === props.accountName;
  // The label that was ticked: a new hold starts unticked.
  const [tickedHold, setTickedHold] = useState<string | null>(null);
  const overrideHold = tickedHold !== null && tickedHold === props.holdLabel;
  const [failing, setFailing] = useState(props.numberChanged);
  const [reason, setReason] = useState(
    props.numberChanged ? "Tutor changed their payout number after the batch was built" : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markSent() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(
      `/api/admin/payouts/transfers/${props.transferId}/sent`,
      {
        trxId,
        amount: props.amount,
        nameChecked,
        accountName: props.accountName,
        overrideHold,
        seenHold: tickedHold ?? undefined,
      },
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      // Show the current name and any new hold.
      router.refresh();
      return;
    }
    router.refresh();
  }

  async function markFailed() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(
      `/api/admin/payouts/transfers/${props.transferId}/failed`,
      { reason },
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    router.refresh();
  }

  const id = `transfer-${props.transferId}`;
  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap gap-2">
        <CopyButton value={props.toNumber} label="Copy number" />
        <CopyButton value={String(props.amount)} label={`Copy ৳${props.amount}`} />
      </div>

      {props.numberChanged ? (
        <p className="error-box">
          The tutor changed their payout number after this batch was built. Don&apos;t send to the old number: mark
          this row as not sent, and it goes to the new number next week.
        </p>
      ) : (
        <>
          {props.needsNameCheck ? (
            <label className="flex items-start gap-3 rounded-card border border-rule bg-highlighter-soft p-3 text-small leading-6">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-ballpoint"
                checked={nameChecked}
                onChange={(e) => setCheckedName(e.target.checked ? props.accountName : null)}
                disabled={busy}
              />
              <span>
                <strong>New number or account name.</strong> Before you press send in bKash, check the name it shows
                matches <strong>{props.accountName}</strong>. Tick when it does.
              </span>
            </label>
          ) : null}
          {props.holdLabel ? (
            <label className="flex items-start gap-3 text-small leading-6">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-ballpoint"
                checked={overrideHold}
                onChange={(e) => setTickedHold(e.target.checked ? props.holdLabel : null)}
                disabled={busy}
              />
              <span>
                On hold: {props.holdLabel.toLowerCase()}. <strong>I already sent this, record it anyway.</strong>
              </span>
            </label>
          ) : null}
          <div>
            <label htmlFor={id} className="label">
              bKash transaction ID for this send
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id={id}
                className="field flex-1 font-mono uppercase"
                placeholder="e.g. BKH8X2Q9L1"
                value={trxId}
                onChange={(e) => setTrxId(e.target.value)}
                disabled={busy}
                autoComplete="off"
              />
              <button
                type="button"
                className="btn-primary sm:w-auto"
                disabled={
                  busy ||
                  trxId.trim().length < 4 ||
                  (props.needsNameCheck && !nameChecked) ||
                  (props.holdLabel !== null && !overrideHold)
                }
                onClick={() => void markSent()}
              >
                {busy && !failing ? "Saving…" : `Mark ৳${props.amount} sent`}
              </button>
            </div>
          </div>
        </>
      )}

      {error ? (
        <p className="error-box" role="alert">
          {error}
        </p>
      ) : null}

      {failing ? (
        <div className="space-y-2">
          <label htmlFor={`${id}-reason`} className="label">
            What went wrong?
          </label>
          <textarea
            id={`${id}-reason`}
            className="field min-h-20 resize-y"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="Wrong number, wallet limit reached, bKash refused…"
            disabled={busy}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="btn mt-0 w-full bg-margin text-white hover:bg-margin-text sm:w-auto"
              disabled={busy || reason.trim().length < 5}
              onClick={() => void markFailed()}
            >
              {busy ? "Saving…" : "Mark not sent, retry next week"}
            </button>
            {props.numberChanged ? null : (
              <button
                type="button"
                className="btn-secondary w-full sm:w-auto"
                onClick={() => setFailing(false)}
                disabled={busy}
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="text-small font-semibold text-margin-text underline-offset-2 hover:underline"
          onClick={() => setFailing(true)}
        >
          The send didn&apos;t go through
        </button>
      )}
    </div>
  );
}
