import Link from "next/link";
import type { Metadata } from "next";
import { POLICIES, POLICY_LAST_UPDATED, policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";

const appUrl = getAppUrl();

export const metadata: Metadata = {
  title: "Policies",
  description:
    "The academic integrity, terms, refund, and privacy policies that apply when you use itakitaa.",
  alternates: { canonical: `${appUrl}/policies` },
};

export default function PoliciesIndexPage() {
  return (
    <div className="min-w-0">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Last updated {POLICY_LAST_UPDATED}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          The rules, written down.
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-muted">
          These four pages describe how tutoring, money, safety, and data work
          on itakitaa. They are plain language on purpose. If something is
          unclear, ask support before you book.
        </p>
      </header>

      <ul className="mt-7 grid gap-3 sm:grid-cols-2">
        {POLICIES.map((policy) => (
          <li key={policy.slug}>
            <Link
              href={policyHref(policy.slug)}
              className="card block h-full p-5 transition hover:border-brand/40 focus:outline-hidden focus:ring-2 focus:ring-brand/30"
            >
              <h2 className="text-base font-extrabold tracking-tight">
                {policy.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                {policy.summary}
              </p>
              <p className="mt-3 text-sm font-semibold text-brand">
                Read the policy →
              </p>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-8 text-sm leading-6 text-muted">
        By creating an account you agree to the Terms of Service, the Academic
        Integrity Policy, and the Privacy Policy. Payment and cancellation rules
        are in the Refund and Cancellation Policy.
      </p>
    </div>
  );
}
