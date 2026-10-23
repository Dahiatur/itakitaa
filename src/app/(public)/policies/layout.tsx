import type { Metadata } from "next";
import { PolicyNav } from "@/components/policies/PolicyNav";

export const metadata: Metadata = {
  title: "Policies",
  description:
    "itakitaa academic integrity, terms, refund, and privacy policies in plain language.",
};

export default function PoliciesLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="container-page py-8 sm:py-12">
      <div className="lg:grid lg:grid-cols-[14rem_1fr] lg:gap-10">
        <aside className="mb-6 lg:mb-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Policies
          </p>
          <PolicyNav />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
