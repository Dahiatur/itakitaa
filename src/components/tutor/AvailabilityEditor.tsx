"use client";

import { useId, useMemo, useState } from "react";
import {
  DAY_LABELS,
  availabilityMinuteOptions,
  findOverlappingWindow,
  formatMinuteLabel,
} from "@/lib/availability";
import { deleteJson, patchJson, postJson } from "@/lib/client-api";
import {
  BOOKING_HORIZON_DAYS,
  MIN_AVAILABILITY_WINDOW_MINUTES,
  MIN_LEAD_MINUTES,
  SESSION_MINUTES,
} from "@/config/booking";

export type AvailabilityWindowItem = {
  id: string;
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
};

const START_OPTIONS = availabilityMinuteOptions("start");
const END_OPTIONS = availabilityMinuteOptions("end");

function localProblem(
  startMinute: number,
  endMinute: number,
  dayOfWeek: number,
  existing: AvailabilityWindowItem[],
  ignoreId?: string,
): string | null {
  if (endMinute <= startMinute) {
    return "The end time needs to be after the start time.";
  }
  if (endMinute - startMinute < MIN_AVAILABILITY_WINDOW_MINUTES) {
    return `Keep each window at least ${MIN_AVAILABILITY_WINDOW_MINUTES} minutes long.`;
  }

  const overlap = findOverlappingWindow(
    { dayOfWeek, startMinute, endMinute },
    existing.filter((window) => window.id !== ignoreId),
  );

  if (overlap) {
    return `That overlaps your ${formatMinuteLabel(
      overlap.startMinute,
    )}–${formatMinuteLabel(overlap.endMinute)} window.`;
  }

  return null;
}

function TimeSelects({
  dayOfWeek,
  startMinute,
  endMinute,
  onChange,
  disabled,
}: {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  onChange: (next: { startMinute: number; endMinute: number }) => void;
  disabled?: boolean;
}) {
  const groupId = useId();
  const startId = `start-${groupId}`;
  const endId = `end-${groupId}`;

  return (
    <div className="flex items-center gap-2">
      <label className="sr-only" htmlFor={startId}>
        {DAY_LABELS[dayOfWeek]} start time
      </label>
      <select
        id={startId}
        className="field min-w-0 flex-1 px-2.5 py-2 text-sm"
        value={startMinute}
        disabled={disabled}
        onChange={(event) =>
          onChange({
            startMinute: Number(event.target.value),
            endMinute,
          })
        }
      >
        {START_OPTIONS.map((minute) => (
          <option key={minute} value={minute}>
            {formatMinuteLabel(minute)}
          </option>
        ))}
      </select>

      <span className="text-sm text-muted">to</span>

      <label className="sr-only" htmlFor={endId}>
        {DAY_LABELS[dayOfWeek]} end time
      </label>
      <select
        id={endId}
        className="field min-w-0 flex-1 px-2.5 py-2 text-sm"
        value={endMinute}
        disabled={disabled}
        onChange={(event) =>
          onChange({
            startMinute,
            endMinute: Number(event.target.value),
          })
        }
      >
        {END_OPTIONS.map((minute) => (
          <option key={minute} value={minute}>
            {formatMinuteLabel(minute)}
          </option>
        ))}
      </select>
    </div>
  );
}

function SavedWindowRow({
  item,
  all,
  onSaved,
  onRemoved,
}: {
  item: AvailabilityWindowItem;
  all: AvailabilityWindowItem[];
  onSaved: (next: AvailabilityWindowItem) => void;
  onRemoved: (id: string) => void;
}) {
  const [startMinute, setStartMinute] = useState(item.startMinute);
  const [endMinute, setEndMinute] = useState(item.endMinute);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const changed =
    startMinute !== item.startMinute || endMinute !== item.endMinute;

  async function save() {
    setError(null);
    const problem = localProblem(
      startMinute,
      endMinute,
      item.dayOfWeek,
      all,
      item.id,
    );
    if (problem) {
      setError(problem);
      return;
    }

    setBusy("save");
    const result = await patchJson<{ window: AvailabilityWindowItem }>(
      `/api/tutor/availability/${item.id}`,
      {
        dayOfWeek: item.dayOfWeek,
        startMinute,
        endMinute,
      },
    );
    setBusy(null);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    onSaved(result.data.window);
  }

  async function remove() {
    if (
      !globalThis.confirm(
        "Remove these hours? Students won't be able to book them any more.",
      )
    ) {
      return;
    }

    setError(null);
    setBusy("remove");
    const result = await deleteJson<{ id: string }>(
      `/api/tutor/availability/${item.id}`,
    );
    setBusy(null);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    onRemoved(item.id);
  }

  return (
    <li className="rounded-xl border border-line bg-cream/60 p-3">
      <TimeSelects
        dayOfWeek={item.dayOfWeek}
        startMinute={startMinute}
        endMinute={endMinute}
        disabled={busy !== null}
        onChange={(next) => {
          setStartMinute(next.startMinute);
          setEndMinute(next.endMinute);
        }}
      />

      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
          onClick={save}
          disabled={busy !== null || !changed}
        >
          {busy === "save" ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          className="btn-ghost min-h-10 px-3 py-2 text-sm text-danger hover:bg-danger-soft"
          onClick={remove}
          disabled={busy !== null}
        >
          {busy === "remove" ? "Removing…" : "Remove"}
        </button>
      </div>

      {error ? <p className="error-box mt-2">{error}</p> : null}
    </li>
  );
}

function AddWindowForm({
  dayOfWeek,
  all,
  onAdded,
  onCancel,
}: {
  dayOfWeek: number;
  all: AvailabilityWindowItem[];
  onAdded: (next: AvailabilityWindowItem) => void;
  onCancel: () => void;
}) {
  const [startMinute, setStartMinute] = useState(540);
  const [endMinute, setEndMinute] = useState(660);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setError(null);
    const problem = localProblem(startMinute, endMinute, dayOfWeek, all);
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    const result = await postJson<{ window: AvailabilityWindowItem }>(
      "/api/tutor/availability",
      { dayOfWeek, startMinute, endMinute },
    );
    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    onAdded(result.data.window);
  }

  return (
    <li className="rounded-xl border border-dashed border-brand/40 bg-brand-soft/30 p-3">
      <TimeSelects
        dayOfWeek={dayOfWeek}
        startMinute={startMinute}
        endMinute={endMinute}
        disabled={busy}
        onChange={(next) => {
          setStartMinute(next.startMinute);
          setEndMinute(next.endMinute);
        }}
      />

      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-primary min-h-10 px-3 py-2 text-sm"
          onClick={add}
          disabled={busy}
        >
          {busy ? "Adding…" : "Add these hours"}
        </button>
        <button
          type="button"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </button>
      </div>

      {error ? <p className="error-box mt-2">{error}</p> : null}
    </li>
  );
}

export function AvailabilityEditor({
  initialWindows,
}: {
  initialWindows: AvailabilityWindowItem[];
}) {
  const [windows, setWindows] = useState(initialWindows);
  const [addingDay, setAddingDay] = useState<number | null>(null);

  const sorted = useMemo(
    () =>
      [...windows].sort(
        (a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinute - b.startMinute,
      ),
    [windows],
  );

  function replaceWindow(next: AvailabilityWindowItem) {
    setWindows((current) =>
      current.map((window) => (window.id === next.id ? next : window)),
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-line bg-cream/60 p-4 text-sm leading-6 text-muted">
        <p className="font-semibold text-ink">How students see these hours</p>
        <p className="mt-1">
          Sessions are always {SESSION_MINUTES} minutes and start on the hour,
          in Dhaka time. Students need at least {MIN_LEAD_MINUTES / 60}{" "}
          hours&apos; notice, and they can book up to {BOOKING_HORIZON_DAYS}{" "}
          days ahead. Once a time is booked, it disappears from your profile.
        </p>
      </div>

      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-cream px-4 py-4 text-sm leading-6 text-muted">
          You haven&apos;t published any hours yet. Open a day below and add the
          hours you can teach.
        </p>
      ) : null}

      <div className="space-y-6">
        {DAY_LABELS.map((dayLabel, dayOfWeek) => {
          const rows = sorted.filter(
            (window) => window.dayOfWeek === dayOfWeek,
          );

          return (
            <section
              key={dayLabel}
              className="border-t border-line pt-5 first:border-t-0 first:pt-0"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold">{dayLabel}</h3>
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                  {rows.length === 0
                    ? "Closed"
                    : `${rows.length} window${rows.length === 1 ? "" : "s"}`}
                </span>
              </div>

              {rows.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {rows.map((window) => (
                    <SavedWindowRow
                      key={window.id}
                      item={window}
                      all={sorted}
                      onSaved={replaceWindow}
                      onRemoved={(id) =>
                        setWindows((current) =>
                          current.filter((row) => row.id !== id),
                        )
                      }
                    />
                  ))}
                </ul>
              ) : null}

              {addingDay === dayOfWeek ? (
                <ul className="mt-3">
                  <AddWindowForm
                    dayOfWeek={dayOfWeek}
                    all={sorted}
                    onAdded={(next) => {
                      setWindows((current) => [...current, next]);
                      setAddingDay(null);
                    }}
                    onCancel={() => setAddingDay(null)}
                  />
                </ul>
              ) : (
                <button
                  type="button"
                  className="btn-secondary mt-3 min-h-10 px-3 py-2 text-sm"
                  onClick={() => setAddingDay(dayOfWeek)}
                >
                  + Add hours on {dayLabel}
                </button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
