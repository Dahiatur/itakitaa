"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

type DecisionResponse = {
  paymentId: string;
  alreadyConfirmed?: boolean;
  message: string;
};

export function AdminPaymentActions(props: {
  paymentId: string;
  amount: number;
  claimedAmount: number | null;
  /** Other records with the same TrxID (D061). */
  otherUses: string[];
  /** Set when the tutor is banned, suspended or paused. */
  tutorRestriction: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "reject">("idle");
  const [reason, setReason] = useState("");
  const [moneyReceived, setMoneyReceived] = useState(false);
  const [receivedAmount, setReceivedAmount] = useState(String(props.amount));
  const received = Number(receivedAmount);
  const receivedValid =
    Number.isInteger(received) && received >= 1 && received <= props.amount;
  const [acknowledgeDuplicate, setAcknowledgeDuplicate] = useState(false);
  const duplicate = props.otherUses.length > 0;
  const [acknowledgeRestricted, setAcknowledgeRestricted] = useState(false);
  const [busy, setBusy] = useState<"confirm" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    const ok = globalThis.confirm(
      `Confirm ৳${props.amount} received and mark this booking confirmed?\n\nCheck the bKash statement first. A confirmed payment becomes a held escrow and the Meet link is released.`,
    );
    if (!ok) return;

    setBusy("confirm");
    setError(null);
    const result = await postJson<DecisionResponse>(
      `/api/admin/payments/${props.paymentId}/confirm`,
      {
        ...(duplicate ? { acknowledgeDuplicate } : {}),
        ...(props.tutorRestriction ? { acknowledgeRestrictedTutor: acknowledgeRestricted } : {}),
      },
    );
    setBusy(null);

    if (!result.ok) {
      setError(result.error.message);
      // The tutor or TrxID may have changed since the page loaded.
      router.refresh();
      return;
    }

    router.push("/admin/payments?confirmed=1");
    router.refresh();
  }

  async function reject() {
    setBusy("reject");
    setError(null);
    const result = await postJson<DecisionResponse>(
      `/api/admin/payments/${props.paymentId}/reject`,
      {
        reason,
        moneyReceived,
        ...(moneyReceived ? { receivedAmount: received } : {}),
      },
    );
    setBusy(null);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    router.push("/admin/payments?rejected=1");
    router.refresh();
  }

  return (
    <div className="card p-5">
      {error ? <div className="error-box mb-4">{error}</div> : null}

      {duplicate ? (
        <div className="error-box mb-4 leading-6">
          <p className="font-semibold">This TrxID is already used on:</p>
          <ul className="mt-1 list-disc pl-5">
            {props.otherUses.map((use) => (
              <li key={use}>{use}</li>
            ))}
          </ul>
          <p className="mt-2">
            One bKash transfer can only pay for one booking. Reject unless the
            statement shows a separate payment.
          </p>
          <label className="mt-3 flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4"
              checked={acknowledgeDuplicate}
              onChange={(event) => setAcknowledgeDuplicate(event.target.checked)}
            />
            <span>I checked the statement and this is a separate payment.</span>
          </label>
        </div>
      ) : null}

      {props.tutorRestriction ? (
        <div className="error-box mb-4 leading-6">
          <p className="font-semibold">{props.tutorRestriction}.</p>
          <label className="mt-3 flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4"
              checked={acknowledgeRestricted}
              onChange={(event) => setAcknowledgeRestricted(event.target.checked)}
            />
            <span>Confirm this booking anyway.</span>
          </label>
        </div>
      ) : null}

      {props.claimedAmount !== null && props.claimedAmount !== props.amount ? (
        <div className="mb-4 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm leading-6">
          The student claimed <strong>৳{props.claimedAmount}</strong>, but the
          booking is <strong>৳{props.amount}</strong>. Confirm only an exact
          match; otherwise reject and create a refund.
        </div>
      ) : (
        <p className="text-sm leading-6 text-muted">
          Match the sender number, transaction ID, and exact amount against the
          bKash statement before confirming. Nothing is paid to the tutor yet.
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="btn-primary w-full sm:w-auto"
          disabled={
            busy !== null ||
            (duplicate && !acknowledgeDuplicate) ||
            (props.tutorRestriction !== null && !acknowledgeRestricted)
          }
          onClick={() => void confirm()}
        >
          {busy === "confirm" ? "Confirming…" : `Confirm ৳${props.amount} received`}
        </button>
        <button
          type="button"
          className="btn-secondary w-full sm:w-auto"
          disabled={busy !== null}
          onClick={() => setMode(mode === "reject" ? "idle" : "reject")}
        >
          {mode === "reject" ? "Cancel" : "Reject payment"}
        </button>
      </div>

      {mode === "reject" ? (
        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="reject-reason" className="label">
            Why can&apos;t this payment be confirmed?
          </label>
          <textarea
            id="reject-reason"
            className="field min-h-24 resize-y"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={600}
            placeholder="The transaction ID doesn't appear in our bKash statement, and the sender number is different."
          />
          <p className="mt-1 text-xs leading-5 text-muted">
            This is emailed to the student exactly as written. Be specific and
            kind.
          </p>

          <label className="mt-4 flex items-start gap-2 text-sm leading-6">
            <input
              type="checkbox"
              className="mt-1"
              checked={moneyReceived}
              onChange={(event) => setMoneyReceived(event.target.checked)}
            />
            <span>
              Money <strong>did</strong> reach our bKash account. Create a
              refund task.
            </span>
          </label>

          {moneyReceived ? (
            <div className="mt-3">
              <label htmlFor="received-amount" className="label">
                Amount received (৳)
              </label>
              <input
                id="received-amount"
                type="number"
                inputMode="numeric"
                className="field"
                min={1}
                max={props.amount}
                step={1}
                value={receivedAmount}
                onChange={(event) => setReceivedAmount(event.target.value)}
              />
              <p className="mt-1 text-xs leading-5 text-muted">
                This is what gets refunded. Enter a whole number from 1 to{" "}
                {props.amount}.
              </p>
            </div>
          ) : null}

          <button
            type="button"
            className="btn-primary mt-3 w-full sm:w-auto"
            disabled={
              busy !== null ||
              reason.trim().length < 10 ||
              (moneyReceived && !receivedValid)
            }
            onClick={() => void reject()}
          >
            {busy === "reject" ? "Rejecting…" : "Reject payment"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
