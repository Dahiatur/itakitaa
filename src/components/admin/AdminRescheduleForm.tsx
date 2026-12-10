"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/**
 * Move a 1-on-1 session or a whole group class to a new time, usually after a
 * tutor no-show when the student(s) agreed to a new time instead of a refund.
 */
export function AdminRescheduleForm({
  endpoint,
  minDate,
  label = "Move to a new time",
}: {
  endpoint: string;
  /** YYYY-MM-DD, Dhaka. */
  minDate: string;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(minDate);
  const [startTime, setStartTime] = useState("19:00");
  const [reason, setReason] = useState<"TUTOR_NO_SHOW" | "AGREED_CHANGE">("TUTOR_NO_SHOW");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const times: string[] = [];
  for (let h = 6; h <= 23; h += 1) {
    for (const m of ["00", "30"]) times.push(`${String(h).padStart(2, "0")}:${m}`);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    const result = await postJson<{ message: string }>(endpoint, {
      date,
      startTime,
      reason,
      note,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setDone(result.data.message);
    setOpen(false);
    router.refresh();
  }

  if (done) return <p role="status" className="text-sm text-brand-dark">{done}</p>;

  if (!open) {
    return (
      <button
        type="button"
        className="btn-secondary min-h-10 px-3 py-2 text-sm"
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-3 rounded-xl border border-line p-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor={`${endpoint}-date`}>New date</label>
          <input
            id={`${endpoint}-date`}
            type="date"
            className="field"
            min={minDate}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor={`${endpoint}-time`}>Start (Dhaka)</label>
          <select
            id={`${endpoint}-time`}
            className="field"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          >
            {times.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor={`${endpoint}-reason`}>Why</label>
        <select
          id={`${endpoint}-reason`}
          className="field"
          value={reason}
          onChange={(e) => setReason(e.target.value as typeof reason)}
        >
          <option value="TUTOR_NO_SHOW">Tutor didn&apos;t show (adds a no-show strike)</option>
          <option value="AGREED_CHANGE">Everyone agreed to a change</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`${endpoint}-note`}>Note for the student(s)</label>
        <textarea
          id={`${endpoint}-note`}
          className="field min-h-20"
          maxLength={500}
          value={note}
          placeholder="Sorry about the missed session. Your tutor will be there at the new time."
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <p className="text-xs leading-5 text-muted">
        Everyone gets an email with the new time. A student who can&apos;t make
        it gets a full refund: cancel their booking with &ldquo;tutor can&apos;t
        join&rdquo;.
      </p>
      {error ? <p role="alert" className="error-box">{error}</p> : null}
      <div className="flex gap-2">
        <button type="button" className="btn-primary min-h-10 px-3 py-2 text-sm" disabled={busy} onClick={submit}>
          {busy ? "Moving…" : "Confirm new time"}
        </button>
        <button type="button" className="btn-ghost min-h-10 px-3 py-2 text-sm" disabled={busy} onClick={() => setOpen(false)}>
          Keep current time
        </button>
      </div>
    </div>
  );
}
