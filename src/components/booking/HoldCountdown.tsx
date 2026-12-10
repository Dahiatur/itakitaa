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
  const urgent = !ended && remaining <= 180;
  const minutesLeft = Math.ceil(remaining / 60);

  return (
    <div
      className={`rounded-card border p-4 ${
        ended
          ? "border-rule bg-panel text-muted"
          : urgent
            ? "border-margin/40 bg-margin-soft text-ink"
            : "border-rule bg-paper text-ink"
      }`}
    >
      <p className="text-small font-semibold">
        {ended ? "Your hold has expired" : "Your slot is held for"}
      </p>
      {ended ? (
        <p className="mt-1 text-small">
          The slot has been released and you have not been charged. Please
          choose another time.
        </p>
      ) : (
        <>
          <p
            role="timer"
            aria-hidden
            className={`mt-0.5 font-display text-display font-bold tabular-nums ${
              urgent ? "text-margin-text" : ""
            }`}
          >
            {format(remaining)}
          </p>
          {/* Screen readers hear the time once a minute, not every second. */}
          <p className="sr-only" aria-live="polite">
            {minutesLeft} minute{minutesLeft === 1 ? "" : "s"} left on this hold
          </p>
          <p className="mt-1 text-small text-muted">
            Complete your payment before the timer ends, or the slot will be
            released.
          </p>
        </>
      )}
    </div>
  );
}
