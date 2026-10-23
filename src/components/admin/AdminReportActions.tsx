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

type ResolveResult = { message: string };

export function AdminReportActions({
  reportId,
  reportedUserId,
  reportedUserName,
  reportedUserIsAdmin,
}: {
  reportId: string;
  reportedUserId: string;
  reportedUserName: string;
  reportedUserIsAdmin: boolean;
}) {
  const router = useRouter();
  const [decision, setDecision] = useState<"RESOLVED" | "DISMISSED">(
    "RESOLVED",
  );
  const [note, setNote] = useState("");
  const [withStrike, setWithStrike] = useState(false);
  const [strikeType, setStrikeType] = useState<StrikeTypeValue>("HARASSMENT");
  const [strikeReason, setStrikeReason] = useState("");
  const [accountAction, setAccountAction] = useState<"NONE" | "SUSPEND" | "BAN">(
    "NONE",
  );
  const [suspendDays, setSuspendDays] = useState(SUSPENSION_DEFAULT_DAYS);
  const [accountReason, setAccountReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const dismissed = decision === "DISMISSED";
  const strikeOn = withStrike && !dismissed && !reportedUserIsAdmin;
  const action =
    dismissed || reportedUserIsAdmin ? "NONE" : accountAction;
  const invalid =
    note.trim().length < 10 ||
    (strikeOn && strikeReason.trim().length < 10) ||
    (action !== "NONE" && accountReason.trim().length < 10) ||
    (action === "SUSPEND" &&
      (!Number.isInteger(suspendDays) ||
        suspendDays < 1 ||
        suspendDays > SUSPENSION_MAX_DAYS));

  async function submit() {
    setBusy(true);
    setError(null);
    setDone(null);

    const result = await postJson<ResolveResult>(
      `/api/admin/reports/${reportId}/resolve`,
      {
        status: decision,
        resolutionNote: note,
        accountAction: action,
        ...(action !== "NONE"
          ? {
              accountReason,
              ...(action === "SUSPEND" ? { suspendDays } : {}),
            }
          : {}),
        ...(strikeOn ? { strikeType, strikeReason } : {}),
      },
    );

    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    setDone(result.data.message);
    router.refresh();
  }

  return (
    <div className="mt-3 rounded-xl border border-line bg-cream/40 p-3">
      <div className="flex flex-wrap gap-2 text-xs">
        <label className="flex items-center gap-1.5 font-semibold">
          <input
            type="radio"
            name={`decision-${reportId}`}
            checked={decision === "RESOLVED"}
            onChange={() => setDecision("RESOLVED")}
          />
          Resolve
        </label>
        <label className="flex items-center gap-1.5 font-semibold">
          <input
            type="radio"
            name={`decision-${reportId}`}
            checked={decision === "DISMISSED"}
            onChange={() => setDecision("DISMISSED")}
          />
          Dismiss
        </label>
      </div>

      <label className="mt-3 block text-xs font-semibold text-muted">
        Resolution note (admin only)
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="What did you check, and what did you decide?"
          className="input mt-1 w-full"
        />
      </label>

      {!dismissed ? (
        <>
          {reportedUserIsAdmin ? (
            <p className="mt-3 rounded-xl border border-line bg-paper px-3 py-2 text-xs leading-5 text-muted">
              Admin accounts can&apos;t be struck, suspended, or banned here.
            </p>
          ) : (
            <>
              <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted">
                <input
                  type="checkbox"
                  checked={withStrike}
                  onChange={(event) => setWithStrike(event.target.checked)}
                  className="mt-0.5"
                />
                <span>Record a strike for {reportedUserName}.</span>
              </label>

              {strikeOn ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-[180px_1fr]">
                  <label className="text-xs font-semibold text-muted">
                    Strike type
                    <select
                      value={strikeType}
                      onChange={(event) =>
                        setStrikeType(event.target.value as StrikeTypeValue)
                      }
                      className="input mt-1 min-h-10 w-full"
                    >
                      {strikeTypes.map((type) => (
                        <option key={type} value={type}>
                          {strikeTypeLabels[type]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-muted">
                    Strike reason
                    <input
                      value={strikeReason}
                      onChange={(event) => setStrikeReason(event.target.value)}
                      maxLength={600}
                      className="input mt-1 min-h-10 w-full"
                      placeholder="Factual reason the account will see"
                    />
                  </label>
                </div>
              ) : null}

              <label className="mt-3 block text-xs font-semibold text-muted">
                Account action
                <select
                  value={accountAction}
                  onChange={(event) =>
                    setAccountAction(
                      event.target.value as "NONE" | "SUSPEND" | "BAN",
                    )
                  }
                  className="input mt-1 min-h-10 w-full"
                >
                  <option value="NONE">No account action</option>
                  <option value="SUSPEND">Suspend the account</option>
                  <option value="BAN">Ban the account</option>
                </select>
              </label>

              {action !== "NONE" ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-[140px_1fr]">
                  {action === "SUSPEND" ? (
                    <label className="text-xs font-semibold text-muted">
                      Days
                      <input
                        type="number"
                        min={1}
                        max={SUSPENSION_MAX_DAYS}
                        step={1}
                        value={suspendDays}
                        onChange={(event) =>
                          setSuspendDays(Number(event.target.value))
                        }
                        className="input mt-1 min-h-10 w-full"
                      />
                    </label>
                  ) : null}
                  <label className="text-xs font-semibold text-muted sm:col-span-2">
                    Account reason (the user will see this)
                    <input
                      value={accountReason}
                      onChange={(event) => setAccountReason(event.target.value)}
                      maxLength={600}
                      className="input mt-1 min-h-10 w-full"
                      placeholder="Short, factual reason"
                    />
                  </label>
                </div>
              ) : null}
            </>
          )}
        </>
      ) : (
        <p className="mt-2 text-xs leading-5 text-muted">
          Dismissing closes the report without a strike, suspension, or ban.
        </p>
      )}

      <p className="mt-2 text-xs text-muted">
        Reported account: {reportedUserName} ·{" "}
        <a
          href={`/admin/users/${reportedUserId}`}
          className="font-semibold text-brand hover:text-brand-dark"
        >
          open account
        </a>
      </p>

      {error ? (
        <p className="mt-3 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm leading-6 text-danger">
          {error}
        </p>
      ) : null}

      {done ? (
        <p className="success-box mt-3">{done}</p>
      ) : (
        <button
          type="button"
          onClick={submit}
          disabled={busy || invalid}
          className="btn-primary mt-3 min-h-9 px-3 py-1.5 text-sm"
        >
          {busy
            ? "Closing report…"
            : dismissed
              ? "Dismiss report"
              : "Resolve report and apply actions"}
        </button>
      )}
    </div>
  );
}
