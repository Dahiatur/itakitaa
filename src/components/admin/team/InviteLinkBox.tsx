"use client";

import { useState } from "react";

/** Shows a fresh invite link once, with a copy button, for sending by hand. */
export function InviteLinkBox({ message, url }: { message: string; url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="success-box mt-3 text-sm">
      <p>{message}</p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input readOnly value={url} className="input min-w-0 flex-1 font-mono text-xs" aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn-secondary min-h-10 px-3" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="mt-1 text-xs">This link is shown only now. Resend the invite to get a new one.</p>
    </div>
  );
}
