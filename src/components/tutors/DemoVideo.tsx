"use client";

import { Play } from "@phosphor-icons/react";
import { useState } from "react";
import { ProtectedVideo } from "@/components/kit/ProtectedVideo";

/**
 * Demo video that downloads nothing until tapped, to save mobile data.
 */
export function DemoVideo({
  src,
  tutorFirstName,
}: {
  src: string;
  tutorFirstName: string;
}) {
  const [loaded, setLoaded] = useState(false);
  if (loaded) {
    return (
      <ProtectedVideo
        src={src}
        autoPlay
        playsInline
        preload="auto"
        className="aspect-video w-full rounded-card bg-ink"
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setLoaded(true)}
      className="press flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-card bg-ink text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint"
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-highlighter text-ink">
        <Play aria-hidden weight="fill" className="size-6" />
      </span>
      <span className="font-semibold">Play {tutorFirstName}&apos;s demo</span>
      <span className="text-small text-white/70">
        Loads only when you tap, to save data
      </span>
    </button>
  );
}
