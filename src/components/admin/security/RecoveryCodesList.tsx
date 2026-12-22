"use client";

import { useState } from "react";

/**
 * Recovery codes shown once (D080), with copy and download so they can be
 * kept off the phone.
 */
export function RecoveryCodesList({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  const text = `itakitaa admin recovery codes\nEach code works once. Keep them somewhere safe, off your phone.\n\n${codes.join("\n")}\n`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "itakitaa-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      <ol className="grid grid-cols-2 gap-2 rounded-card border border-dashed border-rule bg-panel p-3 font-mono text-sm">
        {codes.map((code) => (
          <li key={code} className="tracking-wider">
            {code}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary min-h-9 px-3 py-1.5 text-sm" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy codes"}
        </button>
        <button type="button" className="btn-secondary min-h-9 px-3 py-1.5 text-sm" onClick={download}>
          Download as a file
        </button>
      </div>
    </div>
  );
}
