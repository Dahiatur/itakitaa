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
  /** Past the 12-hour release and held for a check (D074). */
  held?: boolean;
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
      <h2 className="text-base font-bold">
        {props.isStudent ? "Did your class happen?" : "How did the session go?"}
      </h2>
      {props.held ? (
        <p className="mt-1 text-sm leading-6 text-muted">
          {props.isStudent
            ? "We're holding the payment until you tell us. If the class happened, tap yes. If it didn't, tell us and we'll sort out a refund or a new time."
            : "We didn't see you open the class with the Join button, so the payout is waiting for a quick check. Our team may get in touch with the student."}
        </p>
      ) : props.isStudent ? (
        <p className="mt-1 text-sm leading-6 text-muted">
          Tell us whether {props.otherName} taught your class. If we don&apos;t
          hear from you by {deadline}, we&apos;ll take it as a yes and pay your
          tutor.
        </p>
      ) : (
        <p className="mt-1 text-sm leading-6 text-muted">
          Please confirm the session so your payout can be released. It
          completes automatically on {deadline} if you opened the class with
          the Join button here, or once the student says it happened.
        </p>
      )}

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
          {confirming
            ? "Saving…"
            : props.isStudent
              ? "Yes, the class happened"
              : "Confirm the session took place"}
        </button>
      ) : (
        <p className="mt-4 rounded-xl border border-brand/20 bg-brand-soft px-3.5 py-3 text-sm leading-6 text-brand-dark">
          Thank you. The session will be completed once {props.otherName} also
          confirms.
        </p>
      )}

      {completed ? null : !disputeOpen ? (
        <button
          type="button"
          className="btn-secondary mt-2 w-full text-danger hover:bg-danger-soft"
          onClick={() => setDisputeOpen(true)}
          disabled={confirming || reporting}
        >
          {props.isStudent ? "No, there was a problem" : "Report a problem"}
        </button>
      ) : (
        <div className="mt-4 rounded-xl border border-danger/20 bg-danger-soft/40 p-4">
          <h3 className="text-sm font-bold">Tell us what happened</h3>
          <p className="mt-1 text-xs leading-5 text-muted">
            The payment will be held while our team reviews what happened.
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
              {reporting ? "Sending…" : "Submit report"}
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
