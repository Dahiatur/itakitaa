"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="container-page py-16">
      <div className="card mx-auto max-w-lg p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          itakitaa
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
          Hmm, something went sideways.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          That one is on us. Nothing has been charged and no booking was changed
          by this error. Try again in a moment.
        </p>
        {error.digest ? (
          <p className="mt-3 text-xs text-muted">Reference: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={reset} className="btn-primary">
            Try again
          </button>
          <Link href="/" className="btn-secondary">
            Go home
          </Link>
        </div>
        <p className="mt-5 text-sm leading-6 text-muted">
          If it keeps happening, open a booking and use the support contact in
          the footer with your booking code. Our{" "}
          <Link
            href="/policies"
            className="font-semibold text-brand hover:text-brand-dark"
          >
            policies
          </Link>{" "}
          explain how refunds and data work.
        </p>
      </div>
    </div>
  );
}
