"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { POLICIES, policyHref } from "@/config/policies";

export function PolicyNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Policies" className="mt-3">
      <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
        {POLICIES.map((policy) => {
          const href = policyHref(policy.slug);
          const active = pathname === href;
          return (
            <li key={policy.slug} className="shrink-0 lg:shrink">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium transition lg:w-full lg:rounded-lg ${
                  active
                    ? "bg-brand-soft text-brand-dark"
                    : "border border-line bg-white text-muted hover:text-ink lg:border-transparent lg:bg-transparent"
                }`}
              >
                {policy.navLabel}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
