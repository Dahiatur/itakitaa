import { Illustration } from "@/components/kit";
import Link from "next/link";
import { policyHref } from "@/config/policies";

export default function NotFound() {
  return (
    <div className="container-page py-12 sm:py-16">
      <div className="card mx-auto max-w-lg p-6 sm:p-8">
        <Illustration name="doodles" className="mb-4 w-28" />
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Page not found
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
          We couldn&apos;t find that page.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          The link may be outdated or mistyped. Your account and bookings are
          not affected.
        </p>

        <form
          method="get"
          action="/search"
          className="mt-6"
          role="search"
        >
          <label htmlFor="not-found-q" className="label">
            Looking for a course?
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="not-found-q"
              name="q"
              type="search"
              className="field flex-1"
              placeholder="Try “EEE 101” or “Calculus”"
              autoComplete="off"
              enterKeyHint="search"
            />
            <button type="submit" className="btn-primary">
              Search
            </button>
          </div>
        </form>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Link href="/" className="btn-secondary">
            Back to home
          </Link>
          <Link href="/policies" className="btn-ghost">
            Read the policies
          </Link>
        </div>

        <p className="mt-5 text-xs leading-5 text-muted">
          Followed a booking link? Contact support with your booking code and
          we&apos;ll help. See the{" "}
          <Link
            href={policyHref("refund")}
            className="font-semibold text-brand hover:text-brand-dark"
          >
            refund policy
          </Link>{" "}
          for how cancellations are handled.
        </p>
      </div>
    </div>
  );
}
