"use client";

import { useId, useState } from "react";
import { cx } from "./cx";

export type SlotDay = {
  /** Stable key, e.g. "2026-12-12". */
  key: string;
  /** "Fri" */
  weekday: string;
  /** "12 Dec" */
  date: string;
  slots: ReadonlyArray<{ value: string; label: string }>;
};

/**
 * Day strip plus time chips. Built on native radio inputs, so keyboard and
 * screen-reader behaviour come for free and it submits inside a plain form.
 * Times arrive already formatted in Dhaka time.
 */
export function SlotPicker({
  days,
  name = "slot",
  defaultValue,
  onChange,
}: {
  days: readonly SlotDay[];
  name?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
}) {
  const uid = useId();
  const initialDay =
    days.find((d) => d.slots.some((s) => s.value === defaultValue))?.key ??
    days.find((d) => d.slots.length > 0)?.key ??
    days[0]?.key;
  const [dayKey, setDayKey] = useState(initialDay);
  const [value, setValue] = useState(defaultValue ?? "");
  const day = days.find((d) => d.key === dayKey);

  return (
    <div>
      <div
        role="tablist"
        aria-label="Pick a day"
        className="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
      >
        {days.map((d) => {
          const active = d.key === dayKey;
          const empty = d.slots.length === 0;
          return (
            <button
              key={d.key}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`${uid}-panel`}
              disabled={empty}
              onClick={() => setDayKey(d.key)}
              className={cx(
                "flex min-h-14 min-w-14 shrink-0 snap-start flex-col items-center justify-center rounded-card border px-2 text-small",
                "transition-[background-color,color,transform] duration-150 active:scale-[0.97]",
                "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint",
                active
                  ? "border-ink bg-ink text-white"
                  : "border-rule bg-paper text-ink",
                empty && "opacity-40",
              )}
            >
              <span className="font-semibold">{d.weekday}</span>
              <span className={active ? "text-white/75" : "text-muted"}>
                {d.date}
              </span>
            </button>
          );
        })}
      </div>

      <fieldset id={`${uid}-panel`} role="tabpanel" className="mt-3">
        <legend className="sr-only">
          Times on {day?.weekday} {day?.date}
        </legend>
        {day && day.slots.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {day.slots.map((slot) => {
              const checked = slot.value === value;
              return (
                <label
                  key={slot.value}
                  className={cx(
                    "relative inline-flex min-h-12 cursor-pointer items-center rounded-card border-[1.5px] px-4 font-semibold",
                    "transition-[background-color,color,transform] duration-150",
                    "has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ballpoint",
                    checked
                      ? "scale-[1.04] -rotate-2 border-ballpoint bg-ballpoint text-white"
                      : "border-dashed border-ink/30 bg-paper text-ink hover:-rotate-2 hover:border-ballpoint/60",
                  )}
                >
                  <input
                    type="radio"
                    name={name}
                    value={slot.value}
                    checked={checked}
                    onChange={() => {
                      setValue(slot.value);
                      onChange?.(slot.value);
                    }}
                    className="sr-only"
                  />
                  {slot.label}
                </label>
              );
            })}
          </div>
        ) : (
          <p className="text-small text-muted">No open times this day.</p>
        )}
      </fieldset>
    </div>
  );
}
