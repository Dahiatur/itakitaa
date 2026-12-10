"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

type AdminAction = {
  key: string;
  label: string;
  endpoint: "cancel" | "no-show";
  payload: Record<string, unknown>;
  confirmText: string;
  danger?: boolean;
};

export function AdminBookingActions({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const actions: AdminAction[] = [
    {
      key: "cancel-student",
      label: "Cancel — student asked",
      endpoint: "cancel",
      payload: { cancelledBy: "STUDENT", note },
      confirmText:
        "Cancel as a student request and apply the time-based cancellation table?",
    },
    {
      key: "cancel-tutor",
      label: "Cancel — tutor can't join",
      endpoint: "cancel",
      payload: { cancelledBy: "TUTOR", note },
      confirmText:
        "Cancel because the tutor can't join? This gives the student a 100% refund and no tutor payout.",
    },
    {
      key: "cancel-admin",
      label: "Cancel — team decision",
      endpoint: "cancel",
      payload: { cancelledBy: "ADMIN", note },
      confirmText:
        "Cancel on behalf of the itakitaa team with a 100% refund and no tutor payout?",
    },
    {
      key: "no-show-student",
      label: "Student no-show",
      endpoint: "no-show",
      payload: { party: "STUDENT", note },
      confirmText:
        "Record a student no-show? The student gets 0% back and the tutor is paid as for a completed session.",
      danger: true,
    },
    {
      key: "no-show-tutor",
      label: "Tutor no-show — refund",
      endpoint: "no-show",
      payload: { party: "TUTOR", note },
      confirmText:
        "Record a tutor no-show and refund? This creates a 100% refund, ৳20 goodwill, no payout, and a NO_SHOW strike. If the student would rather have a new time, use Reschedule instead.",
      danger: true,
    },
  ];

  async function run(action: AdminAction) {
    if (!globalThis.confirm(action.confirmText)) return;

    setBusy(action.key);
    setError(null);
    setDone(null);

    const result = await postJson<{ message: string }>(
      `/api/admin/bookings/${bookingId}/${action.endpoint}`,
      action.payload,
    );
    setBusy(null);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setDone(result.data.message);
    router.refresh();
  }

  return (
    <div className="card p-5">
      <h2 className="text-base font-bold">Cancellation &amp; no-show</h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        Only use these after checking the join logs, chat, and any report. Every
        action writes an audit row and creates the money rows immediately.
      </p>

      <label htmlFor="admin-booking-note" className="label mt-4">
        Note for the record (optional)
      </label>
      <textarea
        id="admin-booking-note"
        className="field min-h-20 resize-y"
        maxLength={500}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Student messaged support before the session; tutor confirmed they could not join."
      />

      {error ? (
        <p className="error-box mt-3" role="alert">
          {error}
        </p>
      ) : null}
      {done ? <p className="success-box mt-3">{done}</p> : null}

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {actions.map((action) => (
          <button
            key={action.key}
            type="button"
            className={
              action.danger
                ? "btn-secondary text-danger hover:bg-danger-soft"
                : "btn-secondary"
            }
            disabled={busy !== null}
            onClick={() => void run(action)}
          >
            {busy === action.key ? "Working…" : action.label}
          </button>
        ))}
      </div>
    </div>
  );
}
