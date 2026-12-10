import type { ReactNode } from "react";
import { cx } from "./cx";

type Tone = "neutral" | "brand" | "highlight" | "warning";

const tones: Record<Tone, string> = {
  neutral: "bg-panel text-muted",
  brand: "bg-ballpoint-soft text-ballpoint-dark",
  highlight: "bg-highlighter-soft text-highlighter-ink",
  warning: "bg-margin-soft text-margin-text",
};

/** A small status label: "New tutor", "Awaiting payment", "Starts in 2h". */
export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-small font-semibold",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
