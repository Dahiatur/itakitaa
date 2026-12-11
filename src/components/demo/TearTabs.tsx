"use client";

import Link from "next/link";
import { useState } from "react";
import type { DemoSlot } from "./data";

/**
 * The signature interaction: tear a time off a tutor's flyer. In the demo the
 * torn time is only remembered on this page; the real build would hold it.
 */
export function TearTabs({
  slots,
  tutorName,
  href,
}: {
  slots: DemoSlot[];
  tutorName: string;
  href: string;
}) {
  const [torn, setTorn] = useState<DemoSlot | null>(null);
  const [gone, setGone] = useState<string | null>(null);

  return (
    <div className="relative">
      <div className="tabs" role="group" aria-label={`Open times with ${tutorName}`}>
        {slots.map((slot) =>
          gone === slot.id ? (
            <span key={slot.id} className="tab-gone" aria-hidden />
          ) : (
            <button
              key={slot.id}
              type="button"
              className="tab"
              data-torn={torn?.id === slot.id}
              aria-label={`Choose ${slot.long} with ${tutorName}`}
              onClick={() => setTorn(slot)}
              onAnimationEnd={() => setGone(slot.id)}
            >
              <span>{slot.label}</span>
            </button>
          ),
        )}
      </div>
      {torn ? (
        <div
          role="status"
          className="paste-in absolute inset-x-2 bottom-2 z-10 bg-[var(--ink)] px-3 py-2.5 text-[14px] leading-snug text-white shadow-lg"
          style={{ ["--tilt" as string]: "-1deg" }}
        >
          <span className="font-semibold">{torn.long}</span> is yours for 15 minutes.{" "}
          <Link href={href} className="font-semibold text-[var(--marigold)] underline">
            Book it
          </Link>
        </div>
      ) : null}
    </div>
  );
}
