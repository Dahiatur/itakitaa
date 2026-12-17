"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { NOTE_LIMITS } from "@/config/notes";
import { postJson } from "@/lib/client-api";

type Draft = {
  topics: string;
  progress: string;
  homework: string;
  nextSteps: string;
};

const FIELDS: Array<{
  key: keyof Draft;
  label: string;
  hint: string;
  placeholder: string;
  max: number;
  rows: number;
  required?: boolean;
}> = [
  {
    key: "topics",
    label: "What you covered",
    hint: "Topics, chapters or problems you worked through.",
    placeholder: "Integration by parts, then 6 past-paper questions from 2023.",
    max: NOTE_LIMITS.topics.max,
    rows: 3,
    required: true,
  },
  {
    key: "progress",
    label: "How it went (optional)",
    hint: "One strength and one thing to work on. Keep it kind and specific.",
    placeholder: "Quick with the setup now. Still mixing up signs when choosing u and dv.",
    max: NOTE_LIMITS.progress.max,
    rows: 3,
  },
  {
    key: "homework",
    label: "Homework (optional)",
    hint: "What to do before next time.",
    placeholder: "Exercise 7.2, questions 4 to 10.",
    max: NOTE_LIMITS.homework.max,
    rows: 2,
  },
  {
    key: "nextSteps",
    label: "Next time (optional)",
    hint: "What you plan to cover next.",
    placeholder: "Partial fractions, then a timed practice set.",
    max: NOTE_LIMITS.nextSteps.max,
    rows: 2,
  },
];

/** The tutor's note form on the booking page (D069). */
export function SessionNoteForm(props: {
  bookingId: string;
  studentFirstName: string;
  initial: Draft | null;
  isGroupClass: boolean;
  closesAtLabel: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(
    props.initial ?? { topics: "", progress: "", homework: "", nextSteps: "" },
  );
  const [wholeClass, setWholeClass] = useState(props.isGroupClass && !props.initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);
  const editing = Boolean(props.initial);

  async function submit() {
    setBusy(true);
    setError(null);
    setFields({});
    setDone(null);
    const result = await postJson<{ message: string }>(
      `/api/bookings/${props.bookingId}/notes`,
      { ...draft, wholeClass },
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      setFields(result.error.fields ?? {});
      return;
    }
    setDone(result.data.message);
    router.refresh();
  }

  return (
    <section id="notes" className="card scroll-mt-24 p-5 sm:p-6">
      <h2 className="text-base font-bold">
        {editing ? "Your session notes" : "Write session notes"}
      </h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        {editing
          ? `${props.studentFirstName} has these. You can fix them until ${props.closesAtLabel}; edits don't send another email.`
          : `Two minutes now saves ${props.studentFirstName} guessing later. We email the notes to ${props.studentFirstName}, and to a parent if they've added one.`}
      </p>

      <div className="mt-4 space-y-4">
        {FIELDS.map((field) => (
          <div key={field.key}>
            <label htmlFor={`note-${field.key}`} className="label">
              {field.label}
            </label>
            <textarea
              id={`note-${field.key}`}
              className="field resize-y"
              rows={field.rows}
              maxLength={field.max}
              value={draft[field.key]}
              placeholder={field.placeholder}
              required={field.required}
              aria-invalid={fields[field.key] ? true : undefined}
              onChange={(event) =>
                setDraft((current) => ({ ...current, [field.key]: event.target.value }))
              }
              disabled={busy}
            />
            <p className="mt-1 flex justify-between gap-2 text-xs text-muted">
              <span>{fields[field.key] ?? field.hint}</span>
              <span className="tabular-nums">
                {draft[field.key].length}/{field.max}
              </span>
            </p>
          </div>
        ))}

        {props.isGroupClass ? (
          <label className="flex items-start gap-3 rounded-xl border border-rule bg-cream/60 p-3 text-sm leading-6">
            <input
              type="checkbox"
              className="mt-1 size-4"
              checked={wholeClass}
              onChange={(event) => setWholeClass(event.target.checked)}
              disabled={busy}
            />
            <span>
              <strong>Send to the whole class.</strong> Every student in this
              group class gets the same notes. Untick to write for{" "}
              {props.studentFirstName} only.
            </span>
          </label>
        ) : null}
      </div>

      {error ? (
        <p className="error-box mt-3" role="alert">
          {error}
        </p>
      ) : null}
      {done ? (
        <p className="success-box mt-3" role="status">
          {done}
        </p>
      ) : null}

      <button
        type="button"
        className="btn-primary mt-4 w-full sm:w-auto"
        disabled={busy || draft.topics.trim().length === 0}
        onClick={() => void submit()}
      >
        {busy ? "Saving..." : editing ? "Save changes" : "Save and send notes"}
      </button>
    </section>
  );
}
