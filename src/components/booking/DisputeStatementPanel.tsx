"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DISPUTE_DETAILS_MAX_LENGTH } from "@/config/completion";
import { postJson } from "@/lib/client-api";

const dueFormat = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

/**
 * Lets either person on a disputed booking give their side (D062). Each
 * person sees only what they wrote; our team reads both.
 */
export function DisputeStatementPanel({
  bookingId,
  isOpener,
  replyDueIso,
  mine,
  limit,
}: {
  bookingId: string;
  isOpener: boolean;
  replyDueIso: string;
  mine: { id: string; body: string; at: string }[];
  limit: number;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const canWrite = mine.length < limit;
  const heading = isOpener
    ? "Add anything else"
    : mine.length === 0
      ? "Tell us your side"
      : "Add more to your side";

  async function send() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(
      `/api/bookings/${bookingId}/dispute/statement`,
      { body },
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setBody("");
    setDone(result.data.message);
    router.refresh();
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      {mine.length > 0 ? (
        <>
          <h3 className="text-sm font-semibold">What you&apos;ve told us</h3>
          <ul className="mt-2 space-y-2">
            {mine.map((s) => (
              <li
                key={s.id}
                className="rounded-xl border border-line bg-cream/60 px-3 py-2 text-sm leading-6"
              >
                <p className="text-xs text-muted">{s.at}</p>
                <p className="whitespace-pre-wrap wrap-break-word">{s.body}</p>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {canWrite ? (
        <>
          <label htmlFor="dispute-statement" className="label mt-3">
            {heading}
          </label>
          {!isOpener && mine.length === 0 ? (
            <p className="mb-2 text-xs leading-5 text-muted">
              Our team decides fairly once both sides are in. Please write by{" "}
              {dueFormat.format(new Date(replyDueIso))}.
            </p>
          ) : null}
          <textarea
            id="dispute-statement"
            className="field min-h-24 resize-y"
            maxLength={DISPUTE_DETAILS_MAX_LENGTH}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="What happened, in your words. Times and screenshots you can describe help."
          />
          {error ? (
            <p className="error-box mt-2" role="alert">
              {error}
            </p>
          ) : null}
          {done ? <p className="success-box mt-2">{done}</p> : null}
          <button
            type="button"
            className="btn-primary mt-3"
            disabled={busy || body.trim().length < 10}
            onClick={() => void send()}
          >
            {busy ? "Sending…" : "Send to the itakitaa team"}
          </button>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted">
          Our team has everything from you and will be in touch.
        </p>
      )}
    </div>
  );
}
