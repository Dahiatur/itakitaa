"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";

/** Change another admin's role, with a reason for the audit log (D082). */
export function AdminRoleChange({
  userId,
  name,
  current,
  roles,
  lockedOwner,
}: {
  userId: string;
  name: string;
  current: string | null;
  roles: { role: string; label: string }[];
  /** The last Owner can't be moved to another role. */
  lockedOwner: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState(current ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const response = await postJson<{ message: string }>(`/api/admin/team/members/${userId}/role`, { role, reason });
    setBusy(false);
    if (!response.ok) {
      setError(response.error.message);
      return;
    }
    setDone(response.data.message);
    setReason("");
    setOpen(false);
    router.refresh();
  }

  if (lockedOwner) {
    return (
      <div>
        <h3 className="text-sm font-bold">Role</h3>
        <p className="mt-0.5 text-xs leading-5 text-muted">
          {name} is the only Owner. Make someone else an Owner first.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold">Role</h3>
          <p className="mt-0.5 text-xs leading-5 text-muted">Change what {name} can see and do.</p>
        </div>
        <button
          type="button"
          className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          {open ? "Cancel" : "Change role"}
        </button>
      </div>
      {error ? <p className="error-box mt-2" role="alert">{error}</p> : null}
      {done ? <p className="success-box mt-2">{done}</p> : null}
      {open ? (
        <div className="mt-2 grid gap-2">
          <select
            className="input"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-label={`New role for ${name}`}
            disabled={busy}
          >
            {roles.map((option) => (
              <option key={option.role} value={option.role}>
                {option.label}
              </option>
            ))}
          </select>
          <textarea
            className="field min-h-20 resize-y"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={600}
            placeholder="Why is their role changing?"
            aria-label={`Reason for changing ${name}'s role`}
            disabled={busy}
          />
          <button
            type="button"
            className="btn-primary w-full sm:w-auto"
            disabled={busy || role === current || reason.trim().length < 10}
            onClick={() => void submit()}
          >
            {busy ? "Saving…" : "Confirm: change role"}
          </button>
          <p className="text-xs text-muted">A reason of at least 10 characters goes to the audit log.</p>
        </div>
      ) : null}
    </div>
  );
}
