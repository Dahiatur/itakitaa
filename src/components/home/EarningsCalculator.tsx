"use client";

import { useId, useState } from "react";
import { formatTaka } from "@/lib/format";
import { MAX_WEEKLY_HOURS_ESTIMATE, estimateTutorEarnings } from "@/lib/home";

/**
 * "What could I earn?" for seniors deciding whether to apply. Real commission
 * math from src/lib/money.ts; nothing here is a promise of bookings.
 */
export function EarningsCalculator({
  minRate,
  maxRate,
  commissionPercent,
}: {
  minRate: number;
  maxRate: number;
  /** The live 1-on-1 rate from the settings centre (D057). */
  commissionPercent: number;
}) {
  const id = useId();
  const [rate, setRate] = useState(
    Math.round((minRate + maxRate) / 2 / 10) * 10,
  );
  const [hours, setHours] = useState(4);
  const e = estimateTutorEarnings(rate, hours, commissionPercent);

  return (
    <div className="rounded-card border border-rule bg-paper p-4 sm:p-5">
      <Slider
        id={`${id}-rate`}
        label="Your hourly rate"
        value={rate}
        min={minRate}
        max={maxRate}
        step={10}
        display={formatTaka(rate)}
        onChange={setRate}
      />
      <Slider
        id={`${id}-hours`}
        label="Hours a week"
        value={hours}
        min={1}
        max={MAX_WEEKLY_HOURS_ESTIMATE}
        step={1}
        display={`${hours} h`}
        onChange={setHours}
        className="mt-5"
      />
      <div className="mt-5 rounded-card bg-panel p-4" aria-live="polite">
        <p className="text-small text-muted">You would keep about</p>
        <p className="font-display text-display font-bold leading-none">
          {formatTaka(e.perMonth)}
          <span className="ml-1 font-sans text-body font-normal text-muted">
            /month
          </span>
        </p>
        <p className="mt-2 text-small text-muted">
          {formatTaka(e.perSession)} per session after the {commissionPercent}%
          fee, paid by bKash once each session is settled. An estimate, not a
          promise of bookings.
        </p>
      </div>
    </div>
  );
}

function Slider({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
  className,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        <output htmlFor={id} className="font-display text-title font-bold">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 h-11 w-full cursor-pointer accent-ballpoint"
      />
    </div>
  );
}
