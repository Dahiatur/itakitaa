"use client";

import { Check, Copy } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { cx } from "./cx";

/** Copies a value (a bKash number, an amount) and confirms in place. */
export function CopyButton({
  value,
  label = "Copy",
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard can be blocked (old browsers, insecure context). The value
      // is still on screen to copy by hand, so fail quietly.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cx(
        "inline-flex min-h-9 items-center gap-1 rounded-full border border-rule bg-paper px-3 text-small font-semibold text-ballpoint",
        "transition-transform active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-ballpoint",
        className,
      )}
    >
      {copied ? (
        <Check aria-hidden weight="bold" className="size-3.5" />
      ) : (
        <Copy aria-hidden className="size-3.5" />
      )}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
