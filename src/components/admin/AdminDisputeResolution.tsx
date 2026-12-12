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
import {
  DISPUTE_TEMPLATES,
  DISPUTE_TEMPLATES_BY_KEY,
  type DisputeTemplateKey,
} from "@/config/dispute-templates";
import { defaultDisputeAmounts, templateAmounts } from "@/lib/disputes";
import { postJson } from "@/lib/client-api";

type ResolveResult = {
  message: string;
};

export function AdminDisputeResolution({
  disputeId,
  amountDue,
  tutorPayout,
  suggestedTemplate,
}: {
  disputeId: string;
  amountDue: number;
  tutorPayout: number;
  /** The ready-made outcome the evidence points to (D062). */
  suggestedTemplate: DisputeTemplateKey | null;
}) {
  const router = useRouter();
  const start = suggestedTemplate
    ? DISPUTE_TEMPLATES_BY_KEY[suggestedTemplate]
    : null;
  const [templateKey, setTemplateKey] = useState<DisputeTemplateKey | null>(
    suggestedTemplate,
  );
  const [outcome, setOutcome] = useState<DisputeOutcomeValue>(
    start?.outcome ?? "RELEASE_FULL",
  );
  const initial = start
    ? templateAmounts(start, amountDue, tutorPayout)
    : defaultDisputeAmounts("RELEASE_FULL", amountDue, tutorPayout);
  const [refundAmount, setRefundAmount] = useState(String(initial.refundAmount));
  const [payoutAmount, setPayoutAmount] = useState(String(initial.payoutAmount));
  const [note, setNote] = useState(start?.note ?? "");

  function chooseTemplate(key: DisputeTemplateKey) {
    const template = DISPUTE_TEMPLATES_BY_KEY[key];
    const amounts = templateAmounts(template, amountDue, tutorPayout);
    setTemplateKey(key);
    setOutcome(template.outcome);
    setRefundAmount(String(amounts.refundAmount));
    setPayoutAmount(String(amounts.payoutAmount));
    setNote(template.note);
    setDone(null);
    setError(null);
  }
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function chooseOutcome(next: DisputeOutcomeValue) {
    setTemplateKey(null);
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
        templateKey: templateKey ?? undefined,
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

      <h3 className="mt-4 text-sm font-semibold">Ready-made outcomes</h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {DISPUTE_TEMPLATES.map((template) => (
          <button
            key={template.key}
            type="button"
            onClick={() => chooseTemplate(template.key)}
            aria-pressed={templateKey === template.key}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
              templateKey === template.key
                ? "border-brand bg-brand-soft text-brand-dark"
                : "border-line bg-paper text-ink"
            }`}
          >
            {template.label}
            {template.key === suggestedTemplate ? " · suggested" : ""}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs leading-5 text-muted">
        A template fills in the outcome, amounts and note below. Edit any of
        them before closing.
      </p>

      <h3 className="mt-4 text-sm font-semibold">Outcome</h3>
      <div className="mt-2 space-y-1.5">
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
            onChange={(event) => {
              setTemplateKey(null);
              setRefundAmount(event.target.value);
            }}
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
            onChange={(event) => {
              setTemplateKey(null);
              setPayoutAmount(event.target.value);
            }}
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
