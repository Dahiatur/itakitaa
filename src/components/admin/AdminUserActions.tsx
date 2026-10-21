"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  SUSPENSION_DEFAULT_DAYS,
  SUSPENSION_MAX_DAYS,
  strikeTypeLabels,
  strikeTypes,
  type StrikeTypeValue,
} from "@/config/reviews";
import { postJson } from "@/lib/client-api";

type ActionResult = {
  message: string;
};

export function AdminUserActions(props: {
  userId: string;
  name: string;
  hasTutorProfile: boolean;
  isBanned: boolean;
  suspendedUntilIso: string | null;
}) {
  const router = useRouter();
  const [warningReason, setWarningReason] = useState("");
  const [strikeType, setStrikeType] = useState<StrikeTypeValue>("WARNING");
  const [strikeReason, setStrikeReason] = useState("");
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendDays, setSuspendDays] = useState(SUSPENSION_DEFAULT_DAYS);
  const [banReason, setBanReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const restricted =
    props.isBanned || Boolean(props.suspendedUntilIso);

  async function run(
    key: string,
    url: string,
    body: Record<string, unknown>,
    confirmText?: string,
  ) {
    if (confirmText && !globalThis.confirm(confirmText)) return;

    setBusy(key);
    setError(null);
    setDone(null);

    const result = await postJson<ActionResult>(url, body);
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
      <h2 className="text-base font-bold">Moderation actions</h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        Every action writes an audit row. A suspension or ban takes effect on
        the next protected action and signs the account out immediately.
      </p>

      {error ? (
        <p className="error-box mt-3" role="alert">
          {error}
        </p>
      ) : null}
      {done ? <p className="success-box mt-3">{done}</p> : null}

      {props.hasTutorProfile ? (
        <div className="mt-4 border-t border-line pt-4">
          <h3 className="text-sm font-bold">Send a tutor warning</h3>
          <p className="mt-1 text-xs leading-5 text-muted">
            Records a WARNING strike and emails the tutor exactly this text.
          </p>
          <textarea
            className="field mt-2 min-h-20 resize-y"
            value={warningReason}
            onChange={(event) => setWarningReason(event.target.value)}
            maxLength={600}
            placeholder="Please keep chat about payments on the platform and never ask a student to send money directly."
            disabled={busy !== null}
          />
          <button
            type="button"
            className="btn-primary mt-2 w-full sm:w-auto"
            disabled={busy !== null || warningReason.trim().length < 10}
            onClick={() =>
              void run(
                "warning",
                `/api/admin/users/${props.userId}/warning`,
                { reason: warningReason },
              )
            }
          >
            {busy === "warning" ? "Sending..." : "Send warning"}
          </button>
        </div>
      ) : null}

      <div className="mt-4 border-t border-line pt-4">
        <h3 className="text-sm font-bold">Issue a strike</h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-[180px_1fr]">
          <select
            className="field"
            value={strikeType}
            onChange={(event) =>
              setStrikeType(event.target.value as StrikeTypeValue)
            }
            disabled={busy !== null}
            aria-label="Strike type"
          >
            {strikeTypes.map((type) => (
              <option key={type} value={type}>
                {strikeTypeLabels[type]}
              </option>
            ))}
          </select>
          <textarea
            className="field min-h-20 resize-y"
            value={strikeReason}
            onChange={(event) => setStrikeReason(event.target.value)}
            maxLength={600}
            placeholder="What happened, and what did you check before deciding?"
            disabled={busy !== null}
            aria-label="Strike reason"
          />
        </div>
        <button
          type="button"
          className="btn-secondary mt-2 w-full text-danger hover:bg-danger-soft sm:w-auto"
          disabled={busy !== null || strikeReason.trim().length < 10}
          onClick={() =>
            void run(
              "strike",
              `/api/admin/users/${props.userId}/strike`,
              { type: strikeType, reason: strikeReason },
              `Record a ${strikeTypeLabels[strikeType].toLowerCase()} strike for ${props.name}?`,
            )
          }
        >
          {busy === "strike" ? "Recording..." : "Record strike"}
        </button>
      </div>

      <div className="mt-4 border-t border-line pt-4">
        <h3 className="text-sm font-bold">Suspend or ban</h3>
        <label className="label mt-2" htmlFor="suspend-reason">
          Reason for the restriction
        </label>
        <textarea
          id="suspend-reason"
          className="field min-h-20 resize-y"
          value={suspendReason}
          onChange={(event) => setSuspendReason(event.target.value)}
          maxLength={600}
          placeholder="Repeated harassment after a prior warning; chat transcript reviewed."
          disabled={busy !== null}
        />
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="w-full sm:w-32">
            <label className="label" htmlFor="suspend-days">
              Days
            </label>
            <input
              id="suspend-days"
              type="number"
              min={1}
              max={SUSPENSION_MAX_DAYS}
              className="field"
              value={suspendDays}
              onChange={(event) =>
                setSuspendDays(Number.parseInt(event.target.value, 10) || 1)
              }
              disabled={busy !== null}
            />
          </div>
          <button
            type="button"
            className="btn-secondary w-full sm:w-auto"
            disabled={busy !== null || suspendReason.trim().length < 10}
            onClick={() =>
              void run(
                "suspend",
                `/api/admin/users/${props.userId}/restrict`,
                {
                  action: "SUSPEND",
                  reason: suspendReason,
                  suspendDays,
                },
                `Suspend ${props.name} for ${suspendDays} day${suspendDays === 1 ? "" : "s"}?`,
              )
            }
          >
            {busy === "suspend" ? "Suspending..." : "Suspend account"}
          </button>
        </div>

        <label className="label mt-4" htmlFor="ban-reason">
          Ban reason
        </label>
        <textarea
          id="ban-reason"
          className="field min-h-20 resize-y"
          value={banReason}
          onChange={(event) => setBanReason(event.target.value)}
          maxLength={600}
          placeholder="Serious safety issue confirmed after reviewing the full transcript."
          disabled={busy !== null}
        />
        <button
          type="button"
          className="btn-primary mt-2 w-full bg-danger hover:bg-danger/90 sm:w-auto"
          disabled={busy !== null || banReason.trim().length < 10}
          onClick={() =>
            void run(
              "ban",
              `/api/admin/users/${props.userId}/restrict`,
              { action: "BAN", reason: banReason },
              `Ban ${props.name}? They will be signed out and cannot book, chat, or sign in again until restored.`,
            )
          }
        >
          {busy === "ban" ? "Banning..." : "Ban account"}
        </button>

        {restricted ? (
          <button
            type="button"
            className="btn-secondary mt-2 w-full sm:w-auto"
            disabled={busy !== null}
            onClick={() =>
              void run(
                "restore",
                `/api/admin/users/${props.userId}/restrict`,
                { action: "RESTORE" },
                `Restore ${props.name}? They can sign in and use itakitaa again.`,
              )
            }
          >
            {busy === "restore" ? "Restoring..." : "Restore account"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
