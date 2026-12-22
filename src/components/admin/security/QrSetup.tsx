/* eslint-disable @next/next/no-img-element -- a data: URL made on the server, not a remote image */

/** The QR code and the typed key for an authenticator app (D080). */
export function QrSetup({ qrDataUrl, secretForTyping }: { qrDataUrl: string; secretForTyping: string }) {
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
      <img
        src={qrDataUrl}
        alt="QR code for your authenticator app"
        width={176}
        height={176}
        className="h-44 w-44 shrink-0 rounded-card border border-rule bg-paper p-1"
      />
      <div className="min-w-0 text-sm leading-6 text-muted">
        <p>Open the app, tap the plus button and scan this code.</p>
        <p className="mt-2">Can&apos;t scan? Choose &ldquo;Enter a setup key&rdquo; and type:</p>
        <p className="mt-1 break-all font-mono text-sm font-semibold tracking-wider text-ink">{secretForTyping}</p>
      </div>
    </div>
  );
}
