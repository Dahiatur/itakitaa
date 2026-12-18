import Link from "next/link";
import { Wordmark } from "@/components/ui/Logo";
import { POLICIES, policyHref } from "@/config/policies";
import { getSupportEmail, getSupportWhatsapp } from "@/lib/env";

type FooterLink = { href: string; label: string; external?: boolean };

function Column({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <nav aria-label={title}>
      <p className="text-[0.75rem] font-bold uppercase tracking-[0.12em] text-white/50">
        {title}
      </p>
      <ul className="mt-2">
        {links.map((link) => (
          <li key={link.href}>
            {link.external ? (
              <a
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center text-white/80 transition-colors hover:text-highlighter"
              >
                {link.label}
              </a>
            ) : (
              <Link
                href={link.href}
                className="inline-flex min-h-10 items-center text-white/80 transition-colors hover:text-highlighter"
              >
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Footer() {
  const supportEmail = getSupportEmail();
  const supportWhatsapp = getSupportWhatsapp();
  const year = new Date().getFullYear();

  const support: FooterLink[] = [];
  if (supportEmail) support.push({ href: `mailto:${supportEmail}`, label: "Email support", external: true });
  if (supportWhatsapp)
    support.push({
      href: `https://wa.me/${supportWhatsapp.replace(/\D/g, "")}`,
      label: "WhatsApp",
      external: true,
    });
  support.unshift({ href: "/support", label: "Support" }, { href: "/faq", label: "FAQ" }, { href: "/about", label: "About" });
  support.push({ href: "/login", label: "Log in" });

  return (
    <footer className="relative mt-16 overflow-hidden bg-matte text-small text-white">
      {/* Notebook margin line, the one flourish down here. */}
      <div aria-hidden className="absolute inset-y-0 left-2 w-px bg-margin/50 sm:left-3 xl:left-10" />
      <div className="container-page relative py-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-[1.3fr_1fr_1fr_1fr_1fr]">
          <div className="col-span-2 max-w-xs md:col-span-1">
            <Wordmark className="w-36 text-white" />
            <p className="mt-2 leading-6 text-white/70">
              Peer tutoring from verified university students who have already passed your course.
            </p>
            <p className="mt-4 font-display text-[1.375rem] font-bold leading-tight">
              Every tutor checked.
              <br />
              <span className="text-highlighter">Every taka held.</span>
            </p>
          </div>
          <Column
            title="Students"
            links={[
              { href: "/search", label: "Tutors" },
              { href: "/courses", label: "Courses" },
              { href: "/subjects", label: "Tutors by subject" },
              { href: "/universities", label: "Tutors by university" },
              { href: "/classes", label: "Group classes" },
              { href: "/for-parents", label: "For parents" },
            ]}
          />
          <Column
            title="Tutors"
            links={[
              { href: "/for-tutors", label: "Teach on itakitaa" },
              { href: "/register?role=tutor", label: "Apply as a tutor" },
            ]}
          />
          <Column
            title="Policies"
            links={POLICIES.map((p) => ({ href: policyHref(p.slug), label: p.navLabel }))}
          />
          <Column title="Help" links={support} />
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-white/15 pt-5 text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} itakitaa</p>
          <p>Made in Bangladesh.</p>
        </div>
      </div>
      {/* Oversized wordmark, cropped by the page edge (D055). Decorative only. */}
      <div aria-hidden className="container-page pointer-events-none relative select-none">
        <div className="aspect-[1461/255] overflow-hidden">
          <Wordmark className="w-full text-ballpoint/45" />
        </div>
      </div>
    </footer>
  );
}
