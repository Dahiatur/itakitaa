"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export type AdminNoteView = {
  id: string;
  body: string;
  createdAtIso: string;
  authorName: string | null;
};

/** Private team notes on an account (D063). Notes are kept, never edited. */
export function AdminNotes({ userId, notes }: { userId: string; notes: AdminNoteView[] }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(`/api/admin/users/${userId}/notes`, { body });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setBody("");
    router.refresh();
  }

  return (
    <section className="card p-5" aria-labelledby="notes-heading">
      <div className="flex items-center justify-between gap-2">
        <h2 id="notes-heading" className="text-base font-bold">
          Team notes
        </h2>
        <span className="text-xs text-muted">Only admins see these</span>
      </div>
      <textarea
        className="field mt-3 min-h-20 resize-y"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={2000}
        placeholder="Called her on 12 Dec, she will reschedule the Physics session herself."
        aria-label="New note"
        disabled={busy}
      />
      {error ? <p className="error-box mt-2" role="alert">{error}</p> : null}
      <button
        type="button"
        className="btn-primary mt-2 w-full sm:w-auto"
        disabled={busy || body.trim().length < 3}
        onClick={() => void save()}
      >
        {busy ? "Saving…" : "Add note"}
      </button>

      {notes.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No notes yet.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {notes.map((note) => (
            <li key={note.id} className="rounded-xl border border-highlighter/40 bg-highlighter-soft/40 px-3 py-2 text-sm">
              <p className="whitespace-pre-wrap wrap-break-word leading-6">{note.body}</p>
              <p className="mt-1 text-xs text-muted">
                {note.authorName ?? "Former admin"} · {dateTime.format(new Date(note.createdAtIso))}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
