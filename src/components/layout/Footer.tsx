import Link from "next/link";
import { POLICIES, policyHref } from "@/config/policies";
import { getSupportEmail, getSupportWhatsapp } from "@/lib/env";

export function Footer() {
  const supportEmail = getSupportEmail();
  const supportWhatsapp = getSupportWhatsapp();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-12 border-t border-line/80 py-8">
      <div className="container-page space-y-6 text-sm text-muted">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm">
            <p className="font-semibold text-ink">itakitaa</p>
            <p className="mt-1 leading-6">
              Peer tutoring, made human. Built for students in Bangladesh.
            </p>
          </div>

          <nav aria-label="Policies">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Policies
            </p>
            <ul className="mt-1 flex flex-wrap gap-x-4">
              {POLICIES.map((policy) => (
                <li key={policy.slug}>
                  <Link
                    href={policyHref(policy.slug)}
                    className="inline-flex min-h-11 items-center hover:text-ink"
                  >
                    {policy.navLabel}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-line/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-x-4">
            <Link
              href="/search"
              className="inline-flex min-h-11 items-center hover:text-ink"
            >
              Find a tutor
            </Link>
            <Link
              href="/classes"
              className="inline-flex min-h-11 items-center hover:text-ink"
            >
              Group classes
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center hover:text-ink"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-11 items-center hover:text-ink"
            >
              Create account
            </Link>
            {supportEmail ? (
              <a
                href={`mailto:${supportEmail}`}
                className="inline-flex min-h-11 items-center hover:text-ink"
              >
                Email support
              </a>
            ) : null}
            {supportWhatsapp ? (
              <a
                href={`https://wa.me/${supportWhatsapp.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center hover:text-ink"
              >
                WhatsApp
              </a>
            ) : null}
          </div>
          <p className="text-xs">© {year} itakitaa</p>
        </div>
      </div>
    </footer>
  );
}
