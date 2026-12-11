import Link from "next/link";

const LINKS = [
  { href: "/demo/search", label: "Tutors" },
  { href: "/demo/classes", label: "Group classes" },
  { href: "/demo/dashboard", label: "Dashboard" },
];

export function Wordmark({ className = "h-7 w-[124px]" }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="itakitaa"
      className={`block bg-[var(--ink)] ${className}`}
      style={{
        WebkitMask: "url(/logo.svg) left center / contain no-repeat",
        mask: "url(/logo.svg) left center / contain no-repeat",
      }}
    />
  );
}

export function DemoHeader({ current }: { current?: string }) {
  return (
    <header className="relative z-20">
      <p className="bg-[var(--ink)] px-4 py-2 text-center text-[13px] text-white">
        <span className="fw-label mr-1.5 text-[var(--marigold)]">Demo redesign</span>
        Tutors, classes and times here are sample content and can&apos;t be booked.
      </p>
      <div className="mx-auto flex max-w-[1240px] items-center gap-4 px-5 pt-4 pb-2 md:px-8 md:pt-6">
        <Link href="/demo" aria-label="itakitaa home">
          <Wordmark className="h-7 w-[124px] md:h-8 md:w-[142px]" />
        </Link>
        <nav aria-label="Main" className="ml-auto hidden items-center gap-5 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="fw-nav-link"
              aria-current={current === l.href ? "page" : undefined}
            >
              {l.label}
            </Link>
          ))}
          <Link href="/demo/search" className="fw-btn !min-h-11 !text-base" data-tone="rani">
            Find a tutor
          </Link>
        </nav>
        <Link href="/demo/dashboard" className="fw-chip ml-auto !min-h-10 md:hidden">
          My sessions
        </Link>
      </div>
      <nav
        aria-label="Main"
        className="flex gap-5 overflow-x-auto px-5 pb-1 md:hidden [scrollbar-width:none]"
      >
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="fw-nav-link shrink-0 !text-[1rem]"
            aria-current={current === l.href ? "page" : undefined}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function DemoFooter() {
  return (
    <footer className="relative mt-24 overflow-hidden bg-[var(--ink)] text-white">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 pt-14 pb-10 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <div>
          <p className="fw-display text-[2.6rem] md:text-[3.4rem]">
            Every flyer checked.
            <br />
            <span className="text-[var(--marigold)]">Every taka held.</span>
          </p>
          <p className="mt-4 max-w-sm text-[15px] text-white/75">
            Your payment stays with itakitaa until the session takes place. If your tutor
            doesn&apos;t attend, you receive a full refund plus ৳20.
          </p>
        </div>
        <FooterCol
          title="Students"
          links={[
            ["Find a tutor", "/demo/search"],
            ["Group classes", "/demo/classes"],
            ["My sessions", "/demo/dashboard"],
          ]}
        />
        <FooterCol
          title="itakitaa"
          links={[
            ["Teach on itakitaa", "/for-tutors"],
            ["Refund policy", "/policies/refund"],
            ["Support", "/support"],
          ]}
        />
      </div>
      <div className="mx-auto max-w-[1240px] px-5 pb-6 md:px-8">
        <div
          aria-hidden
          className="h-[18vw] max-h-[220px] w-full bg-white/[0.08]"
          style={{
            WebkitMask: "url(/logo.svg) left bottom / contain no-repeat",
            mask: "url(/logo.svg) left bottom / contain no-repeat",
          }}
        />
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: Array<[string, string]> }) {
  return (
    <div>
      <p className="fw-label text-[var(--marigold)]">{title}</p>
      <ul className="mt-4 space-y-2.5">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link href={href} className="text-white/85 underline-offset-4 hover:text-white hover:underline">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
