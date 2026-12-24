/**
 * The four launch policies. One registry so the footer, signup form, booking
 * page, chat report dialog, sitemap, and policy pages cannot drift apart.
 *
 * Copy is plain language and describes what the app actually does. When a rule
 * changes (commission, cancellation table, retention), change it here or in the
 * config it reads from, not in one page only.
 */

export type PolicySlug =
  | "academic-integrity"
  | "terms"
  | "refund"
  | "privacy";

export type PolicySummary = {
  slug: PolicySlug;
  /** Full page title. */
  title: string;
  /** Short label for navigation. */
  navLabel: string;
  /** One-line summary used on the policy index and link lists. */
  summary: string;
  /** Meta description for search engines. */
  description: string;
};

export const POLICIES: readonly PolicySummary[] = [
  {
    slug: "academic-integrity",
    title: "Academic Integrity Policy",
    navLabel: "Academic integrity",
    summary:
      "We help you understand the course. We never sit an exam, write an assignment, or do submitted work for you.",
    description:
      "How itakitaa tutors may help, what nobody may do, and how we handle academic dishonesty reports.",
  },
  {
    slug: "terms",
    title: "Terms of Service",
    navLabel: "Terms",
    summary:
      "The agreement between you and itakitaa: accounts, bookings, payment, conduct, and what happens if something goes wrong.",
    description:
      "The terms that apply when you create an itakitaa account, book a session, or tutor on the platform.",
  },
  {
    slug: "refund",
    title: "Refund and Cancellation Policy",
    navLabel: "Refunds",
    summary:
      "Exact refund percentages for student cancellations, what happens when a tutor cancels or doesn't show, and how money is returned.",
    description:
      "itakitaa refund and cancellation rules, including the student cancellation ladder, no-shows, goodwill, and how bKash refunds are sent.",
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    navLabel: "Privacy",
    summary:
      "What we collect, what is public on a tutor profile, who processes data for us, and how long we keep records.",
    description:
      "How itakitaa collects, uses, and protects account, booking, payment, and chat data.",
  },
] as const;

/** Shown on every policy page so readers know which version they agreed to. */
export const POLICY_LAST_UPDATED = "24 December 2026";

export function policyHref(slug: PolicySlug): `/policies/${PolicySlug}` {
  return `/policies/${slug}`;
}

export const POLICY_SLUGS: readonly PolicySlug[] = POLICIES.map(
  (policy) => policy.slug,
);

export function getPolicy(slug: string): PolicySummary | null {
  return POLICIES.find((policy) => policy.slug === slug) ?? null;
}
