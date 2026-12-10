"use client";

import { ShareNetwork } from "@phosphor-icons/react";
import { useState } from "react";

/**
 * Share a profile to Messenger or WhatsApp through the phone's share sheet;
 * falls back to copying the link where sharing isn't supported.
 */
export function ShareButton({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Cancelled or blocked: fall through to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Nothing else to do; the URL is in the address bar.
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-card px-3 text-small font-semibold text-ballpoint transition-transform hover:bg-ballpoint-soft active:scale-[0.97]"
    >
      <ShareNetwork aria-hidden className="size-4" />
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}
