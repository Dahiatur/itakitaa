"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";
import {
  CHANGE_MESSAGE_MAX,
  CHANGE_NOTE_MAX,
  TUTOR_CHANGE_SECTIONS,
  tutorChangeRequestSchema,
  type TutorChangeItem,
  type TutorChangeSection,
} from "@/lib/tutor-changes";

/** Tick the sections that need work; each comes with a note you can edit (D091). */
export function AskForChanges(props: {
  tutorId: string;
  live: boolean;
  /** An open request being replaced. */
  previous: TutorChangeItem[];
  previousMessage: string | null;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState<Partial<Record<TutorChangeSection, string>>>(() =>
    Object.fromEntries(props.previous.map((i) => [i.section, i.note])),
  );
  const [message, setMessage] = useState(props.previousMessage ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const picked = TUTOR_CHANGE_SECTIONS.filter((s) => notes[s.key] !== undefined);
  const page = `/admin/tutors/${props.tutorId}`;

  async function send() {
    const input = tutorChangeRequestSchema.safeParse({
      items: picked.map((s) => ({ section: s.key, note: notes[s.key] })),
      message: message.trim() || undefined,
    });
    if (!input.success) {
      setError(input.error.issues[0]?.message ?? "Check the notes.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await postJson(`/api/admin/tutors/${props.tutorId}/changes`, input.data);
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    router.replace(`${page}?sent=1`);
    router.refresh();
  }

  return (
    <section id="ask" className="card mt-6 scroll-mt-6 p-5" aria-labelledby="ask-heading">
      <h2 id="ask-heading" className="text-lg font-bold">
        Which parts need changes?
      </h2>
      <p className="mt-1 text-sm text-muted">
        {props.live
          ? "The profile stays live while the tutor fixes it."
          : "It goes back to the tutor and returns to the queue when they submit again."}{" "}
        They get an email and see your notes on their profile page.
      </p>

      <ul className="mt-4 grid gap-2 lg:grid-cols-2">
        {TUTOR_CHANGE_SECTIONS.map((section) => {
          const on = notes[section.key] !== undefined;
          return (
            <li
              key={section.key}
              className="rounded-xl border border-rule px-3 py-1 has-checked:border-ballpoint has-checked:pb-3"
            >
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-ballpoint"
                  checked={on}
                  disabled={busy}
                  onChange={() =>
                    setNotes((current) => {
                      const next = { ...current };
                      if (on) delete next[section.key];
                      else next[section.key] = section.note;
                      return next;
                    })
                  }
                />
                {section.label}
              </label>
              {on ? (
                <textarea
                  className="field min-h-20 resize-y text-sm"
                  aria-label={`What to fix: ${section.label}`}
                  value={notes[section.key]}
                  maxLength={CHANGE_NOTE_MAX}
                  disabled={busy}
                  onChange={(event) => setNotes((current) => ({ ...current, [section.key]: event.target.value }))}
                />
              ) : null}
            </li>
          );
        })}
      </ul>

      <label htmlFor="ask-message" className="label mt-4">
        Anything else? (optional)
      </label>
      <textarea
        id="ask-message"
        className="field min-h-20 resize-y"
        value={message}
        maxLength={CHANGE_MESSAGE_MAX}
        disabled={busy}
        onChange={(event) => setMessage(event.target.value)}
      />

      {error ? (
        <p className="error-box mt-3" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="btn-primary w-full sm:w-auto"
          disabled={busy || picked.length === 0}
          onClick={() => void send()}
        >
          {busy ? "Sending…" : "Send to tutor"}
        </button>
        <Link href={page} className="btn-secondary w-full justify-center sm:w-auto">
          Cancel
        </Link>
      </div>
    </section>
  );
}

export function CancelChangeRequest({ tutorId }: { tutorId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        className="btn-secondary min-h-11 px-3 py-2 text-sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const result = await postJson(`/api/admin/tutors/${tutorId}/changes/cancel`, {});
          setBusy(false);
          if (!result.ok) setError(result.error.message);
          else {
            router.replace(`/admin/tutors/${tutorId}`);
            router.refresh();
          }
        }}
      >
        {busy ? "Cancelling…" : "Cancel request"}
      </button>
      {error ? <p className="error-box w-full" role="alert">{error}</p> : null}
    </>
  );
}
