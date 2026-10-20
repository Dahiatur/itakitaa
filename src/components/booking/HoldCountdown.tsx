"use client";

import { useEffect, useState } from "react";

function format(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function HoldCountdown({
  expiresAtIso,
  initialSeconds,
}: {
  expiresAtIso: string;
  initialSeconds: number;
}) {
  const [remaining, setRemaining] = useState(Math.max(0, initialSeconds));

  useEffect(() => {
    function tick() {
      const ms = new Date(expiresAtIso).getTime() - Date.now();
      setRemaining(Math.max(0, Math.ceil(ms / 1000)));
    }

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAtIso]);

  const ended = remaining <= 0;

  return (
    <div
      className={`rounded-xl border p-4 ${
        ended
          ? "border-line bg-cream text-muted"
          : "border-accent/30 bg-accent-soft/60 text-ink"
      }`}
      role="timer"
      aria-live="off"
    >
      <p className="text-sm font-semibold">
        {ended ? "This hold has ended" : "Time left on this hold"}
      </p>
      {ended ? (
        <p className="mt-1 text-sm leading-6">
          The time was released, and nothing was charged. Pick another slot when
          you&apos;re ready.
        </p>
      ) : (
        <>
          <p className="mt-1 text-3xl font-extrabold tabular-nums">
            {format(remaining)}
          </p>
          <p className="mt-1 text-xs leading-5">
            When this reaches zero, the slot is released automatically.
          </p>
        </>
      )}
    </div>
  );
}
