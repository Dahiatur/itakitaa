"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  DISPUTE_DETAILS_MAX_LENGTH,
  disputeReasonLabels,
  disputeReasons,
  type DisputeReason,
} from "@/config/completion";
import { postJson } from "@/lib/client-api";

type CompletionResponse = {
  completed: boolean;
  alreadyConfirmed: boolean;
  payoutId: string | null;
  message: string;
};

type DisputeResponse = {
  disputeId: string;
  message: string;
};

const deadlineFormat = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export function CompletionPanel(props: {
  bookingId: string;
  isStudent: boolean;
  otherName: string;
  autoReleaseAtIso: string;
  initiallyConfirmed: boolean;
}) {
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(props.initiallyConfirmed);
  const [completed, setCompleted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [reason, setReason] = useState<DisputeReason>(
    props.isStudent ? "TUTOR_NO_SHOW" : "STUDENT_NO_SHOW",
  );
  const [details, setDetails] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const deadline = deadlineFormat.format(new Date(props.autoReleaseAtIso));

  async function confirmSession() {
    setConfirming(true);
    setConfirmError(null);
    const result = await postJson<CompletionResponse>(
      `/api/bookings/${props.bookingId}/completion`,
      {},
    );
    setConfirming(false);

    if (!result.ok) {
      setConfirmError(result.error.message);
      router.refresh();
      return;
    }

    setConfirmed(true);
    setCompleted(result.data.completed);
    setConfirmation(result.data.message);
    router.refresh();
  }

  async function submitDispute() {
    setReporting(true);
    setReportError(null);
    const result = await postJson<DisputeResponse>(
      `/api/bookings/${props.bookingId}/dispute`,
      { reason, details },
    );
    setReporting(false);

    if (!result.ok) {
      setReportError(result.error.message);
      return;
    }

    router.refresh();
  }

  return (
    <section className="card border-brand/30 p-5 sm:p-6">
      <h2 className="text-base font-bold">How did the session go?</h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        Confirm the session happened so{" "}
        {props.isStudent ? "your tutor can be paid" : "you can be paid"}. If
        neither side confirms and no concern is raised, it completes
        automatically on {deadline} (Dhaka time).
      </p>

      {confirmation && completed ? (
        <div className="success-box mt-4" role="status">
          {confirmation}
        </div>
      ) : null}

      {confirmError ? (
        <p className="error-box mt-3" role="alert">
          {confirmError}
        </p>
      ) : null}

      {completed ? null : !confirmed ? (
        <button
          type="button"
          className="btn-primary mt-4 w-full"
          onClick={() => void confirmSession()}
          disabled={confirming || reporting}
        >
          {confirming ? "Saving…" : "Confirm the session happened"}
        </button>
      ) : (
        <p className="mt-4 rounded-xl border border-brand/20 bg-brand-soft px-3.5 py-3 text-sm leading-6 text-brand-dark">
          You&apos;ve confirmed. We&apos;ll finish this booking as soon as{" "}
          {props.otherName} confirms too.
        </p>
      )}

      {completed ? null : !disputeOpen ? (
        <button
          type="button"
          className="btn-secondary mt-2 w-full text-danger hover:bg-danger-soft"
          onClick={() => setDisputeOpen(true)}
          disabled={confirming || reporting}
        >
          Something went wrong
        </button>
      ) : (
        <div className="mt-4 rounded-xl border border-danger/20 bg-danger-soft/40 p-4">
          <h3 className="text-sm font-bold">Tell us what happened</h3>
          <p className="mt-1 text-xs leading-5 text-muted">
            This pauses the payout while a person reviews the booking. We
            won&apos;t tell the other person who raised it.
          </p>

          <label className="label mt-3" htmlFor="dispute-reason">
            What went wrong?
          </label>
          <select
            id="dispute-reason"
            className="field"
            value={reason}
            onChange={(event) =>
              setReason(event.target.value as DisputeReason)
            }
            disabled={reporting}
          >
            {disputeReasons.map((value) => (
              <option key={value} value={value}>
                {disputeReasonLabels[value]}
              </option>
            ))}
          </select>

          <label className="label mt-3" htmlFor="dispute-details">
            A little detail
          </label>
          <textarea
            id="dispute-details"
            className="field min-h-24 resize-y"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={DISPUTE_DETAILS_MAX_LENGTH}
            placeholder="What should our team know?"
            disabled={reporting}
          />
          <p className="mt-1 text-right text-xs text-muted">
            {details.length}/{DISPUTE_DETAILS_MAX_LENGTH}
          </p>

          {reportError ? (
            <p className="error-box mt-3" role="alert">
              {reportError}
            </p>
          ) : null}

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="btn-primary w-full bg-danger hover:bg-danger/90 sm:w-auto"
              onClick={() => void submitDispute()}
              disabled={reporting || details.trim().length < 10}
            >
              {reporting ? "Sending…" : "Send this to the team"}
            </button>
            <button
              type="button"
              className="btn-secondary w-full sm:w-auto"
              onClick={() => {
                setDisputeOpen(false);
                setReportError(null);
              }}
              disabled={reporting}
            >
              Go back
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
