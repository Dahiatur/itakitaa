"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminRescheduleForm } from "@/components/admin/AdminRescheduleForm";
import { postJson } from "@/lib/client-api";
import {
  NO_SHOW_OVERRIDE_NOTE_MIN_LENGTH,
  type NoShowParty,
} from "@/lib/no-show";

type Choice = "STUDENT" | "TUTOR_REFUND" | "TUTOR_MOVE" | "CLASS_REFUND";

export type NoShowMoney = {
  amountDue: number;
  goodwill: number;
  /** Tutor payout on a student no-show (normal completed payout). */
  tutorPayout: number;
};

export type NoShowClass = {
  id: string;
  confirmedSeats: number;
  started: boolean;
};

/**
 * The admin's half of the guided no-show decision (D062). The records pick
 * the starting option; anything else needs a reason, which the server checks
 * again.
 */
export function AdminNoShowDecision({
  bookingId,
  suggestedParty,
  money,
  studentName,
  tutorName,
  cohort,
  minDate,
}: {
  bookingId: string;
  suggestedParty: NoShowParty | null;
  money: NoShowMoney;
  studentName: string;
  tutorName: string;
  cohort: NoShowClass | null;
  minDate: string;
}) {
  const [choice, setChoice] = useState<Choice | null>(
    suggestedParty === "STUDENT"
      ? "STUDENT"
      : suggestedParty === "TUTOR"
        ? "TUTOR_REFUND"
        : null,
  );
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const party: NoShowParty | null =
    choice === null ? null : choice === "STUDENT" ? "STUDENT" : "TUTOR";
  const needsReason =
    choice === "CLASS_REFUND" || (party !== null && party !== suggestedParty);
  const noteOk = !needsReason || note.trim().length >= NO_SHOW_OVERRIDE_NOTE_MIN_LENGTH;

  const studentBack = money.amountDue + money.goodwill;

  const options: { key: Choice; title: string; detail: string; suggested: boolean; hidden?: boolean }[] = [
    {
      key: "STUDENT",
      title: "Student didn't join, tutor was there",
      detail: `${studentName} gets ৳0 back. ${tutorName} is paid ৳${money.tutorPayout}, as for a completed session.`,
      suggested: suggestedParty === "STUDENT",
    },
    {
      key: "TUTOR_REFUND",
      title: "Tutor didn't join: refund in full",
      detail: `${studentName} gets ৳${money.amountDue} back plus ৳${money.goodwill} goodwill (৳${studentBack}). ${tutorName} gets ৳0 and a no-show strike.`,
      suggested: suggestedParty === "TUTOR",
    },
    {
      key: "TUTOR_MOVE",
      title: "Tutor didn't join: move to a new time",
      detail: cohort
        ? "Moves the whole group class. Use it when the students agreed to a new time instead of a refund."
        : `Use it when ${studentName} agreed to a new time instead of a refund. ${tutorName} still gets a no-show strike.`,
      suggested: false,
    },
    {
      key: "CLASS_REFUND",
      title: "Tutor missed the whole class: refund every seat",
      detail: cohort
        ? `Every confirmed seat (${cohort.confirmedSeats}) gets a full refund plus goodwill. ${tutorName} gets one no-show strike for the class.`
        : "",
      suggested: false,
      hidden: !cohort || !cohort.started,
    },
  ];

  async function submit() {
    if (!choice || choice === "TUTOR_MOVE") return;

    const summary =
      choice === "STUDENT"
        ? `Record a student no-show?\n\n${studentName} gets ৳0 back and ${tutorName} is paid ৳${money.tutorPayout}.`
        : choice === "TUTOR_REFUND"
          ? `Record a tutor no-show?\n\n${studentName} gets ৳${studentBack} back and ${tutorName} gets a no-show strike.`
          : `Refund every confirmed seat in this class (${cohort?.confirmedSeats ?? 0})?\n\nEach student gets a full refund plus goodwill.`;
    if (!globalThis.confirm(summary)) return;

    setBusy(true);
    setError(null);
    const result =
      choice === "CLASS_REFUND" && cohort
        ? await postJson<{ message: string }>(
            `/api/admin/cohorts/${cohort.id}/tutor-no-show`,
            { note },
          )
        : await postJson<{ message: string }>(
            `/api/admin/bookings/${bookingId}/no-show`,
            { party, note },
          );
    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    // No refresh here: the page would swap this card for "No decision to
    // make" and hide the confirmation. The links below lead on.
    setDone(result.data.message);
  }

  if (done) {
    return (
      <section className="card p-5">
        <h2 className="text-base font-bold">Decision recorded</h2>
        <p className="success-box mt-3">{done}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/admin/bookings/${bookingId}`} className="btn-secondary min-h-10 px-3 py-2 text-sm">
            Back to booking
          </Link>
          <Link href="/admin/refunds" className="btn-secondary min-h-10 px-3 py-2 text-sm">
            Refund queue
          </Link>
          <Link href="/admin/payouts" className="btn-secondary min-h-10 px-3 py-2 text-sm">
            Payout queue
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="card p-5">
      <h2 className="text-base font-bold">Your decision</h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        {suggestedParty
          ? "The records point to the option marked Suggested. Check the chat, then confirm."
          : "The records don't settle it. Ask both people, then choose and write what they told you."}
      </p>

      <fieldset className="mt-4 space-y-2">
        <legend className="sr-only">What happened</legend>
        {options
          .filter((o) => !o.hidden)
          .map((option) => (
            <label
              key={option.key}
              className={`flex cursor-pointer gap-3 rounded-xl border px-3 py-3 text-sm ${
                choice === option.key ? "border-brand bg-brand-soft/40" : "border-line bg-paper"
              }`}
            >
              <input
                type="radio"
                name="no-show-choice"
                className="mt-1"
                checked={choice === option.key}
                onChange={() => {
                  setChoice(option.key);
                  setError(null);
                }}
              />
              <span>
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {option.title}
                  {option.suggested ? (
                    <span className="pill bg-brand-soft text-brand-dark">Suggested</span>
                  ) : null}
                </span>
                <span className="mt-1 block leading-6 text-muted">{option.detail}</span>
              </span>
            </label>
          ))}
      </fieldset>

      {choice === "TUTOR_MOVE" ? (
        <div className="mt-4">
          {cohort ? (
            <Link href={`/admin/cohorts/${cohort.id}`} className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Move the class from its page
            </Link>
          ) : (
            <AdminRescheduleForm
              endpoint={`/api/admin/bookings/${bookingId}/reschedule`}
              minDate={minDate}
              label="Pick the new time"
            />
          )}
        </div>
      ) : choice ? (
        <>
          <label htmlFor="no-show-note" className="label mt-4">
            {needsReason ? "Reason (required)" : "Note for the record (optional)"}
          </label>
          <textarea
            id="no-show-note"
            className="field min-h-20 resize-y"
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={
              needsReason
                ? "What did each of them tell you? For example: tutor sent a screenshot of the empty Meet room at 7:10."
                : "Anything worth keeping with the decision."
            }
          />
          {needsReason ? (
            <p className="mt-1 text-xs text-muted">
              {choice === "CLASS_REFUND"
                ? "Refunding a whole class always needs a reason."
                : suggestedParty
                  ? "This goes against the records, so a reason is required."
                  : "There are no records to go on, so a reason is required."}
            </p>
          ) : null}

          {error ? (
            <p className="error-box mt-3" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            className="btn-primary mt-4 w-full"
            disabled={busy || !noteOk}
            onClick={() => void submit()}
          >
            {busy ? "Recording…" : "Confirm decision"}
          </button>
        </>
      ) : null}
    </section>
  );
}
