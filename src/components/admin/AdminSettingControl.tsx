"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { cx } from "@/components/kit/cx";
import { postJson } from "@/lib/client-api";

export type SettingControlDefinition =
  | {
      key: string;
      kind: "int";
      label: string;
      help: string;
      sensitive: boolean;
      min: number;
      max: number;
      unit: "%" | "seats" | "taka";
    }
  | {
      key: string;
      kind: "bool";
      label: string;
      help: string;
      sensitive: boolean;
      onLabel: string;
      offLabel: string;
    };

export type SettingHistoryItem = {
  id: string;
  previous: number | boolean | null;
  next: number | boolean | null;
  reason: string | null;
  actorName: string | null;
  /** Already formatted in Dhaka time. */
  when: string;
};

function show(definition: SettingControlDefinition, value: number | boolean | null): string {
  if (value === null) return "—";
  if (definition.kind === "bool") return value ? definition.onLabel : definition.offLabel;
  if (definition.unit === "%") return `${value}%`;
  return definition.unit === "taka" ? `৳${value}` : `${value} seats`;
}

/**
 * One setting in the settings centre (D059): the live value, a control, a
 * required reason, a second confirmation for sensitive settings, and the
 * change history with one-click revert.
 */
export function AdminSettingControl({
  definition,
  value,
  isDefault,
  defaultValue,
  history,
  warning,
}: {
  definition: SettingControlDefinition;
  value: number | boolean;
  /** True when nothing is stored and the code default applies. */
  isDefault: boolean;
  defaultValue: number | boolean;
  history: SettingHistoryItem[];
  /** Shown in margin red above the control, e.g. sample content in production. */
  warning?: string | null;
}) {
  const router = useRouter();
  const id = useId();
  const [draft, setDraft] = useState<string | boolean>(
    definition.kind === "bool" ? Boolean(value) : String(value),
  );
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);

  const nextValue: number | boolean | null =
    definition.kind === "bool"
      ? Boolean(draft)
      : String(draft).trim() === "" || !Number.isFinite(Number(draft))
        ? null
        : Number(draft);
  const dirty = nextValue !== value;

  function reset() {
    setDraft(definition.kind === "bool" ? Boolean(value) : String(value));
    setReason("");
    setConfirming(false);
    setError(null);
    setFieldErrors({});
  }

  async function save() {
    setBusy(true);
    setError(null);
    setFieldErrors({});
    setDone(null);
    const result = await postJson<{ message: string }>("/api/admin/settings", {
      key: definition.key,
      value: definition.kind === "bool" ? Boolean(draft) : String(draft),
      reason,
    });
    setBusy(false);
    setConfirming(false);
    if (!result.ok) {
      const fields = (result.error.fields ?? {}) as Record<string, string>;
      setFieldErrors(fields);
      if (!fields.value && !fields.reason) setError(result.error.message);
      return;
    }
    setReason("");
    setDone(result.data.message);
    router.refresh();
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty) return;
    if (definition.sensitive && !confirming) {
      setConfirming(true);
      return;
    }
    void save();
  }

  function revertTo(entry: SettingHistoryItem) {
    if (entry.previous === null) return;
    setDraft(definition.kind === "bool" ? Boolean(entry.previous) : String(entry.previous));
    setReason(`Revert the change made ${entry.when}`);
    setConfirming(false);
    setDone(null);
    document.getElementById(`${id}-control`)?.focus();
  }

  const last = history[0];

  return (
    <div className="p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-base font-semibold">{definition.label}</h3>
          <p className="mt-0.5 max-w-xl text-sm leading-6 text-muted">{definition.help}</p>
          <p className="mt-1 text-xs text-muted">
            {last
              ? `Last changed ${last.when}${last.actorName ? ` by ${last.actorName}` : ""}.`
              : isDefault
                ? `Using the default (${show(definition, defaultValue)}).`
                : "Not changed from the panel yet."}
          </p>
        </div>
        <div className="shrink-0 text-left sm:text-right">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Now</p>
          <p
            className={cx(
              "font-display text-2xl font-bold tabular-nums",
              warning ? "text-margin-text" : "text-ink",
            )}
          >
            {show(definition, value)}
          </p>
        </div>
      </div>

      {warning ? (
        <p role="note" className="mt-3 rounded-lg bg-margin-soft px-3 py-2 text-sm text-margin-text">
          {warning}
        </p>
      ) : null}

      <form onSubmit={submit} noValidate className="mt-4 grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-end">
        <div>
          <label htmlFor={`${id}-control`} className="label">
            {definition.kind === "bool" ? "Set to" : "New value"}
          </label>
          {definition.kind === "bool" ? (
            <div
              id={`${id}-control`}
              role="radiogroup"
              aria-label={definition.label}
              tabIndex={-1}
              className="inline-flex rounded-lg border border-rule bg-panel p-0.5"
            >
              {[true, false].map((option) => (
                <button
                  key={String(option)}
                  type="button"
                  role="radio"
                  aria-checked={draft === option}
                  onClick={() => {
                    setDraft(option);
                    setConfirming(false);
                    setDone(null);
                  }}
                  className={cx(
                    "min-h-9 rounded-md px-3 text-sm font-semibold transition-colors",
                    draft === option ? "bg-paper text-ink shadow-sm" : "text-muted hover:text-ink",
                  )}
                >
                  {option ? definition.onLabel : definition.offLabel}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input
                id={`${id}-control`}
                type="number"
                inputMode="numeric"
                min={definition.min}
                max={definition.max}
                value={String(draft)}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setConfirming(false);
                  setDone(null);
                }}
                aria-describedby={`${id}-range`}
                aria-invalid={fieldErrors.value ? true : undefined}
                className="field w-24 py-2 text-sm tabular-nums"
              />
              <span id={`${id}-range`} className="text-xs text-muted">
                {definition.unit === "taka" ? "৳" : definition.unit} · {definition.min}–{definition.max}
              </span>
            </div>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-reason`} className="label">
            Reason
          </label>
          <input
            id={`${id}-reason`}
            type="text"
            value={reason}
            maxLength={300}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Why this is changing"
            aria-invalid={fieldErrors.reason ? true : undefined}
            className="field w-full py-2 text-sm"
          />
        </div>
        <div className="flex gap-2">
          {dirty ? (
            <button type="button" onClick={reset} className="btn-ghost min-h-10 px-3 py-2 text-sm">
              Cancel
            </button>
          ) : null}
          <button
            type="submit"
            disabled={!dirty || busy || nextValue === null}
            className={cx(
              "min-h-10 px-4 py-2 text-sm",
              confirming ? "btn bg-margin text-white hover:bg-margin-text" : "btn-primary",
            )}
          >
            {busy ? "Saving…" : confirming ? "Confirm change" : "Save"}
          </button>
        </div>
      </form>

      {confirming && nextValue !== null ? (
        <p role="status" className="mt-2 text-sm text-margin-text">
          Change {definition.label.toLowerCase()} from {show(definition, value)} to{" "}
          {show(definition, nextValue)}? This is live as soon as you confirm.
        </p>
      ) : null}
      {fieldErrors.value ? <p role="alert" className="error-box mt-2">{fieldErrors.value}</p> : null}
      {fieldErrors.reason ? <p role="alert" className="error-box mt-2">{fieldErrors.reason}</p> : null}
      {error ? <p role="alert" className="error-box mt-2">{error}</p> : null}
      {done ? <p role="status" className="mt-2 text-sm text-ballpoint-dark">{done}</p> : null}

      {history.length > 0 ? (
        <details className="group mt-4 rounded-lg border border-rule">
          <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between px-3 text-sm font-semibold">
            History
            <span className="text-xs font-normal text-muted">
              {history.length} {history.length === 1 ? "change" : "changes"}
            </span>
          </summary>
          <ol className="divide-y divide-rule border-t border-rule">
            {history.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-2 px-3 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p>
                    <span className="text-muted">{show(definition, entry.previous)}</span>
                    {" → "}
                    <span className="font-semibold">{show(definition, entry.next)}</span>
                  </p>
                  <p className="text-xs text-muted">
                    {entry.when}
                    {entry.actorName ? ` · ${entry.actorName}` : ""}
                    {entry.reason ? ` · “${entry.reason}”` : ""}
                  </p>
                </div>
                {entry.previous !== null && entry.previous !== value ? (
                  <button
                    type="button"
                    onClick={() => revertTo(entry)}
                    className="btn-secondary min-h-9 shrink-0 px-3 py-1.5 text-xs"
                  >
                    Revert to {show(definition, entry.previous)}
                  </button>
                ) : null}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}
