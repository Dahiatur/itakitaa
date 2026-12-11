"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowCounterClockwise, Check } from "@phosphor-icons/react";
import { cx } from "@/components/kit/cx";
import { postJson } from "@/lib/client-api";
import { AA, INK, WHITE, contrast, normalizeHex } from "@/lib/color";
import { DesignPreview } from "./DesignPreview";

export type DesignFieldValue = string | boolean;

export type DesignFieldSpec = {
  key: string;
  field: string;
  group: string;
  label: string;
  help: string;
  defaultValue: DesignFieldValue;
} & (
  | { kind: "color"; presets: Array<{ label: string; value: string }> }
  | { kind: "choice"; options: Array<{ value: string; label: string }> }
  | { kind: "text"; maxLength: number; placeholder?: string; format?: "link" }
  | { kind: "bool"; onLabel: string; offLabel: string }
);

export type DesignGroupSpec = { id: string; label: string; description: string };

/** What each colour must stay readable against, and which way to fix it. */
const COLOR_CHECKS: Record<string, { against: string; fix: string; what: string }> = {
  brandColor: { against: WHITE, fix: "darker", what: "white text" },
  bandColor: { against: WHITE, fix: "darker", what: "white text" },
  highlightColor: { against: INK, fix: "lighter", what: "dark text" },
};

function colorIssue(field: string, value: string): { ratio: number; message: string | null } {
  const hex = normalizeHex(value);
  const check = COLOR_CHECKS[field];
  if (!hex) return { ratio: 0, message: "Use a colour code like #2337C6." };
  if (!check) return { ratio: 0, message: null };
  const ratio = contrast(hex, check.against);
  return {
    ratio,
    message:
      ratio < AA
        ? `Too ${check.fix === "darker" ? "light" : "dark"} for ${check.what} (${ratio.toFixed(1)}:1). Pick a ${check.fix} shade.`
        : null,
  };
}

/**
 * The admin Design section (D060), modelled on theme editors such as
 * Shopify's: edit a draft, watch the live preview, then publish every change
 * at once with one reason. Each change lands in the audit log.
 */
export function DesignEditor({
  groups,
  fields,
  values,
}: {
  groups: DesignGroupSpec[];
  fields: DesignFieldSpec[];
  values: Record<string, DesignFieldValue>;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Record<string, DesignFieldValue>>(values);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);

  const changed = useMemo(
    () => fields.filter((spec) => draft[spec.field] !== values[spec.field]),
    [fields, draft, values],
  );
  const blocking = fields.some(
    (spec) => spec.kind === "color" && colorIssue(spec.field, String(draft[spec.field])).message,
  );
  const announcementMissingText =
    draft.announcementOn === true && String(draft.announcementText ?? "").trim() === "";

  function set(field: string, value: DesignFieldValue) {
    setDraft((current) => ({ ...current, [field]: value }));
    setDone(null);
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function publish() {
    setBusy(true);
    setError(null);
    setFieldErrors({});
    setDone(null);
    const payload: Record<string, DesignFieldValue> = {};
    for (const spec of changed) payload[spec.key] = draft[spec.field];
    const result = await postJson<{ message: string }>("/api/admin/design", {
      values: payload,
      reason,
    });
    setBusy(false);
    if (!result.ok) {
      const fieldsByKey = (result.error.fields ?? {}) as Record<string, string>;
      const byField: Record<string, string> = {};
      for (const spec of fields) {
        if (fieldsByKey[spec.key]) byField[spec.field] = fieldsByKey[spec.key];
      }
      setFieldErrors(byField);
      setError(fieldsByKey.reason ?? result.error.message);
      return;
    }
    setReason("");
    setDone(result.data.message);
    router.refresh();
  }

  const resetAll = () => {
    const defaults: Record<string, DesignFieldValue> = {};
    for (const spec of fields) defaults[spec.field] = spec.defaultValue;
    setDraft(defaults);
    setDone(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
      <div className="order-2 space-y-6 lg:order-1">
        {groups.map((group) => {
          const specs = fields.filter((spec) => spec.group === group.id);
          return (
            <section key={group.id} id={group.id} className="scroll-mt-24">
              <h2 className="font-display text-xl font-bold">{group.label}</h2>
              <p className="text-sm text-muted">{group.description}</p>
              <div
                className="card mt-3 divide-y divide-rule"
              >
                {specs.map((spec) => (
                  <Field
                    key={spec.key}
                    spec={spec}
                    value={draft[spec.field]}
                    saved={values[spec.field]}
                    error={fieldErrors[spec.field]}
                    onChange={(value) => set(spec.field, value)}
                    compact={group.id === "homeSections"}
                  />
                ))}
              </div>
            </section>
          );
        })}

        <button
          type="button"
          onClick={resetAll}
          className="btn-ghost min-h-10 px-3 py-2 text-sm"
        >
          <ArrowCounterClockwise aria-hidden size={16} />
          Set everything back to the original design
        </button>
      </div>

      <aside className="order-1 lg:sticky lg:top-24 lg:order-2" aria-label="Live preview">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
          Live preview{changed.length > 0 ? " · unpublished changes" : ""}
        </p>
        <DesignPreview design={draft} />
      </aside>

      <div
        className={cx(
          "order-3 rounded-card border bg-paper p-3 shadow-lift lg:col-span-2",
          "bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 md:sticky md:bottom-4",
          // On a phone the bar only follows the scroll once there is something to publish.
          changed.length > 0 ? "sticky border-ballpoint/40" : "border-rule",
        )}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (changed.length > 0 && !blocking && !announcementMissingText) void publish();
          }}
          noValidate
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <p className="shrink-0 text-sm font-semibold" aria-live="polite">
            {changed.length === 0
              ? "No unpublished changes"
              : `${changed.length} unpublished ${changed.length === 1 ? "change" : "changes"}`}
          </p>
          <label htmlFor="design-reason" className="sr-only">
            Reason for the change
          </label>
          <input
            id="design-reason"
            type="text"
            value={reason}
            maxLength={300}
            disabled={changed.length === 0}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Reason, e.g. exam-season look"
            className="field min-w-0 flex-1 py-2 text-sm"
          />
          <div className="flex gap-2">
            {changed.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setDraft(values);
                  setError(null);
                  setFieldErrors({});
                }}
                className="btn-ghost min-h-10 px-3 py-2 text-sm"
              >
                Discard
              </button>
            ) : null}
            <button
              type="submit"
              disabled={changed.length === 0 || busy || blocking || announcementMissingText}
              className="btn-primary min-h-10 flex-1 px-4 py-2 text-sm sm:flex-none"
            >
              {busy ? "Publishing…" : "Publish"}
            </button>
          </div>
        </form>
        {announcementMissingText ? (
          <p className="mt-2 text-sm text-margin-text">
            Write the announcement message before turning the bar on.
          </p>
        ) : null}
        {error ? <p role="alert" className="error-box mt-2">{error}</p> : null}
        {done ? (
          <p role="status" className="mt-2 flex items-center gap-1.5 text-sm text-ballpoint-dark">
            <Check aria-hidden size={16} weight="bold" /> {done}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function Field({
  spec,
  value,
  saved,
  error,
  onChange,
  compact,
}: {
  spec: DesignFieldSpec;
  value: DesignFieldValue;
  saved: DesignFieldValue;
  error?: string;
  onChange: (value: DesignFieldValue) => void;
  compact?: boolean;
}) {
  const id = `design-${spec.field}`;
  const isChanged = value !== saved;
  const isDefault = value === spec.defaultValue;

  const header = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <label htmlFor={spec.kind === "bool" || spec.kind === "choice" ? undefined : id} className="text-sm font-semibold">
          {spec.label}
          {isChanged ? (
            <span className="ml-2 rounded-full bg-ballpoint-soft px-2 py-0.5 text-xs font-semibold text-ballpoint-dark">
              Edited
            </span>
          ) : null}
        </label>
        {!compact ? <p className="text-xs leading-5 text-muted">{spec.help}</p> : null}
      </div>
      {!isDefault && spec.kind !== "bool" ? (
        <button
          type="button"
          onClick={() => onChange(spec.defaultValue)}
          className="shrink-0 text-xs font-semibold text-ballpoint hover:underline"
        >
          Reset
        </button>
      ) : null}
    </div>
  );

  if (spec.kind === "bool") {
    return (
      <div className={cx("flex items-center justify-between gap-4", compact ? "px-4 py-3" : "p-4")}>
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {spec.label}
            {isChanged ? (
              <span className="ml-2 rounded-full bg-ballpoint-soft px-2 py-0.5 text-xs font-semibold text-ballpoint-dark">
                Edited
              </span>
            ) : null}
          </p>
          <p className="text-xs leading-5 text-muted">{spec.help}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={value === true}
          aria-label={spec.label}
          onClick={() => onChange(!(value === true))}
          className={cx(
            "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors",
            value === true ? "bg-ballpoint" : "bg-rule",
          )}
        >
          <span
            className={cx(
              "inline-block size-5 rounded-full bg-paper shadow transition-transform",
              value === true ? "translate-x-6" : "translate-x-1",
            )}
          />
        </button>
      </div>
    );
  }

  if (spec.kind === "color") {
    const hex = String(value);
    const issue = colorIssue(spec.field, hex);
    const valid = normalizeHex(hex);
    return (
      <div className="space-y-3 p-4">
        {header}
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`${spec.label} presets`}>
          {spec.presets.map((preset) => {
            const selected = valid === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                role="radio"
                aria-checked={selected}
                title={preset.label}
                onClick={() => onChange(preset.value)}
                className={cx(
                  "flex min-h-10 items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs font-semibold transition-colors",
                  selected ? "border-ink bg-panel" : "border-rule hover:border-muted",
                )}
              >
                <span
                  aria-hidden
                  className="size-7 rounded-full border border-ink/10"
                  style={{ backgroundColor: preset.value }}
                />
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="color"
            aria-label={`Pick a custom ${spec.label.toLowerCase()}`}
            value={valid ?? "#000000"}
            onChange={(event) => onChange(event.target.value)}
            className="h-10 w-12 cursor-pointer rounded-lg border border-rule bg-paper p-1"
          />
          <input
            id={id}
            type="text"
            value={hex}
            maxLength={7}
            spellCheck={false}
            onChange={(event) => onChange(event.target.value.trim())}
            aria-invalid={issue.message ? true : undefined}
            className="field w-28 py-2 font-mono text-sm uppercase"
          />
          {valid && issue.ratio > 0 ? (
            <span
              className={cx(
                "rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
                issue.message ? "bg-margin-soft text-margin-text" : "bg-panel text-muted",
              )}
            >
              Contrast {issue.ratio.toFixed(1)}:1 {issue.message ? "" : "✓"}
            </span>
          ) : null}
        </div>
        {issue.message || error ? (
          <p role="alert" className="text-sm text-margin-text">{error ?? issue.message}</p>
        ) : null}
      </div>
    );
  }

  if (spec.kind === "choice") {
    return (
      <div className="space-y-2 p-4">
        {header}
        <div role="radiogroup" aria-label={spec.label} className="inline-flex flex-wrap rounded-lg border border-rule bg-panel p-0.5">
          {spec.options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={value === option.value}
              onClick={() => onChange(option.value)}
              className={cx(
                "min-h-9 rounded-md px-3 text-sm font-semibold transition-colors",
                value === option.value ? "bg-paper text-ink shadow-sm" : "text-muted hover:text-ink",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        {error ? <p role="alert" className="text-sm text-margin-text">{error}</p> : null}
      </div>
    );
  }

  const text = String(value ?? "");
  return (
    <div className="space-y-2 p-4">
      {header}
      <input
        id={id}
        type="text"
        value={text}
        maxLength={spec.maxLength}
        placeholder={spec.placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        className="field w-full py-2 text-sm"
      />
      <p className="text-right text-xs text-muted tabular-nums">
        {text.length}/{spec.maxLength}
      </p>
      {error ? <p role="alert" className="text-sm text-margin-text">{error}</p> : null}
    </div>
  );
}
