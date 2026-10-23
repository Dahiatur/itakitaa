"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  DISPUTE_RESOLUTION_NOTE_MAX_LENGTH,
  disputeOutcomeDescriptions,
  disputeOutcomeLabels,
  disputeOutcomes,
  type DisputeOutcomeValue,
} from "@/config/completion";
import { defaultDisputeAmounts } from "@/lib/disputes";
import { postJson } from "@/lib/client-api";

type ResolveResult = {
  message: string;
};

export function AdminDisputeResolution({
  disputeId,
  amountDue,
  tutorPayout,
}: {
  disputeId: string;
  amountDue: number;
  tutorPayout: number;
}) {
  const router = useRouter();
  const [outcome, setOutcome] = useState<DisputeOutcomeValue>("RELEASE_FULL");
  const initial = defaultDisputeAmounts("RELEASE_FULL", amountDue, tutorPayout);
  const [refundAmount, setRefundAmount] = useState(String(initial.refundAmount));
  const [payoutAmount, setPayoutAmount] = useState(String(initial.payoutAmount));
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function chooseOutcome(next: DisputeOutcomeValue) {
    setOutcome(next);
    const amounts = defaultDisputeAmounts(next, amountDue, tutorPayout);
    setRefundAmount(String(amounts.refundAmount));
    setPayoutAmount(String(amounts.payoutAmount));
    setDone(null);
    setError(null);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    setDone(null);

    const result = await postJson<ResolveResult>(
      `/api/admin/disputes/${disputeId}/resolve`,
      {
        outcome,
        refundAmount: Number(refundAmount),
        payoutAmount: Number(payoutAmount),
        resolutionNote: note,
      },
    );

    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setDone(result.data.message);
    router.refresh();
  }

  const previewRefund = Number(refundAmount);
  const previewPayout = Number(payoutAmount);
  const previewRetained =
    Number.isFinite(previewRefund) && Number.isFinite(previewPayout)
      ? amountDue - previewRefund - previewPayout
      : null;

  return (
    <section className="card border-danger/30 p-5">
      <h2 className="text-base font-bold">Resolve the money</h2>
      <p className="mt-1 text-xs leading-5 text-muted">
        This closes the dispute once. Refunds and payouts move to their queues
        for the actual bKash transfer.
      </p>

      <div className="mt-4 space-y-1.5">
        {disputeOutcomes.map((value) => (
          <label
            key={value}
            className={`flex cursor-pointer gap-2 rounded-xl border p-3 text-sm ${
              outcome === value
                ? "border-brand bg-brand-soft/40"
                : "border-line bg-paper"
            }`}
          >
            <input
              type="radio"
              name="outcome"
              value={value}
              checked={outcome === value}
              onChange={() => chooseOutcome(value)}
              className="mt-1"
            />
            <span>
              <span className="block font-semibold">
                {disputeOutcomeLabels[value]}
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-muted">
                {disputeOutcomeDescriptions[value]}
              </span>
            </span>
          </label>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="text-xs font-semibold text-muted">
          Refund to student (৳)
          <input
            type="number"
            min={0}
            max={amountDue}
            step={1}
            value={refundAmount}
            onChange={(event) => setRefundAmount(event.target.value)}
            className="input mt-1 min-h-10 w-full"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Payout to tutor (৳)
          <input
            type="number"
            min={0}
            max={tutorPayout}
            step={1}
            value={payoutAmount}
            onChange={(event) => setPayoutAmount(event.target.value)}
            className="input mt-1 min-h-10 w-full"
          />
        </label>
      </div>

      <p className="mt-2 text-xs leading-5 text-muted">
        Student paid ৳{amountDue} · normal tutor payout ৳{tutorPayout}
        {previewRetained !== null ? (
          <>
            {" "}
            · itakitaa keeps ৳{Math.max(0, previewRetained)}
          </>
        ) : null}
      </p>

      <label className="mt-4 block text-xs font-semibold text-muted">
        Resolution note (admin only)
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={DISPUTE_RESOLUTION_NOTE_MAX_LENGTH}
          rows={4}
          placeholder="What did you check, and why is this the fair outcome?"
          className="input mt-1 w-full"
        />
      </label>

      <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
          className="mt-0.5"
        />
        <span>
          I read the confirmations, Meet-link clicks, chat transcript, and
          payment before choosing this outcome.
        </span>
      </label>

      {error ? (
        <p className="mt-3 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm leading-6 text-danger">
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="success-box mt-3">{done}</p>
      ) : (
        <button
          type="button"
          onClick={submit}
          disabled={busy || !checked || note.trim().length < 10}
          className="btn-primary mt-4 w-full"
        >
          {busy ? "Closing dispute…" : "Close dispute and move money"}
        </button>
      )}
    </section>
  );
}
