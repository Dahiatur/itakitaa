"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="container-page py-16">
      <div className="card mx-auto max-w-lg p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">
          Hmm, something went sideways.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          That one is on us. Try again — if it keeps happening, give it a
          minute and come back.
        </p>
        {error.digest ? (
          <p className="mt-3 text-xs text-muted">Reference: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={reset} className="btn-primary">
            Try again
          </button>
          <Link href="/" className="btn-secondary">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
