"use client";

import { List, X } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Drawer } from "vaul";
import { buttonClasses, cx } from "@/components/kit";
import { Logo } from "@/components/ui/Logo";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { AccountMenu } from "@/components/layout/AccountMenu";
import { OPEN_MENU_EVENT } from "@/components/layout/menu-event";

export type NavLink = { href: string; label: string };


function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The sticky top bar: glass on scroll, active link underlined in ink. */
export function HeaderBar({
  links,
  moreLinks,
  accountLinks,
  signedIn,
  name,
  photoUrl,
  role,
}: {
  links: NavLink[];
  moreLinks: NavLink[];
  accountLinks: NavLink[];
  signedIn: boolean;
  name: string | null;
  photoUrl: string | null;
  role: string | null;
}) {
  const pathname = usePathname() || "/";
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The bottom navigation's Menu button opens this same drawer on phones.
  useEffect(() => {
    const openMenu = () => setOpen(true);
    window.addEventListener(OPEN_MENU_EVENT, openMenu);
    return () => window.removeEventListener(OPEN_MENU_EVENT, openMenu);
  }, []);

  // Dashboard leads the phone menu for everyone; signed-out visitors are
  // asked to log in first by the dashboard page itself.
  const all = [
    { href: "/dashboard", label: "Dashboard" },
    ...links,
    ...accountLinks,
  ].filter((link, i, list) => list.findIndex((l) => l.href === link.href) === i);
  const desktopLinks = [
    ...links.map((link) => ({ ...link, wideOnly: false })),
    ...moreLinks.map((link) => ({ ...link, wideOnly: true })),
  ];

  return (
    <header
      className={cx(
        "sticky top-0 z-40 border-b border-rule transition-[background-color,box-shadow] duration-300",
        scrolled
          ? "bg-paper/85 shadow-[0_8px_24px_-18px_rgb(20_26_51/0.35)] backdrop-blur-md"
          : "bg-paper",
      )}
    >
      <div className="container-page flex h-[4.25rem] items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr] [&>:first-child]:justify-self-start">
        <Logo />

        <nav aria-label="Main" className="hidden min-w-0 items-center lg:flex">
          {desktopLinks.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "group relative min-h-11 items-center whitespace-nowrap rounded-full px-2 text-base font-semibold text-ink transition-colors xl:px-4 2xl:px-5",
                  link.wideOnly ? "hidden xl:inline-flex" : "inline-flex",
                )}
              >
                {link.label}
                <span
                  aria-hidden
                  className={cx(
                    "absolute inset-x-3 bottom-2 h-[3px] origin-left rounded-full bg-highlighter transition-transform duration-300 ease-out",
                    active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100",
                  )}
                />
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 lg:justify-self-end">
          {signedIn ? null : (
            <>
              <Link
                href="/login"
                className="hidden min-h-11 items-center whitespace-nowrap px-2 text-base font-semibold text-ink hover:text-ballpoint sm:inline-flex"
              >
                Log in
              </Link>
              <Link href="/register" className={`${buttonClasses({ size: "sm" })} whitespace-nowrap text-[0.9375rem]`}>
                Sign up free
              </Link>
            </>
          )}

          {signedIn ? <NotificationBell /> : null}

          <AccountMenu signedIn={signedIn} name={name} photoUrl={photoUrl} role={role} links={accountLinks} />

          <Drawer.Root open={open} onOpenChange={setOpen} direction="right">
            <Drawer.Trigger asChild>
              <button
                type="button"
                className="hidden size-11 items-center justify-center rounded-full text-ink hover:bg-panel md:flex lg:hidden"
                aria-label="Open menu"
              >
                <List aria-hidden weight="bold" className="size-6" />
              </button>
            </Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/40" />
              <Drawer.Content className="fixed inset-y-0 right-0 z-50 flex w-[86%] max-w-sm flex-col bg-paper shadow-lift outline-none">
                <div className="flex h-16 items-center justify-between border-b border-rule px-5">
                  <Drawer.Title className="font-display text-title font-bold">
                    Menu
                  </Drawer.Title>
                  <Drawer.Close
                    className="flex size-11 items-center justify-center rounded-full hover:bg-panel"
                    aria-label="Close menu"
                  >
                    <X aria-hidden weight="bold" className="size-5" />
                  </Drawer.Close>
                </div>
                <Drawer.Description className="sr-only">
                  Pages on itakitaa
                </Drawer.Description>
                <nav aria-label="Menu" className="flex-1 overflow-y-auto px-3 py-4">
                  <ul className="space-y-1">
                    {all.map((link, i) => {
                      const active = isActive(pathname, link.href);
                      return (
                        <li
                          key={link.href}
                          className="motion-safe:animate-[reveal-up_420ms_var(--ease-out)_both]"
                          style={{ animationDelay: `${60 + i * 40}ms` }}
                        >
                          <Link
                            href={link.href}
                            onClick={() => setOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={cx(
                              "flex min-h-12 items-center rounded-xl px-3 font-display text-[1.375rem] font-bold tracking-tight",
                              active ? "bg-ballpoint-soft text-ballpoint" : "text-ink hover:bg-panel",
                            )}
                          >
                            {link.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  <ul className="mt-4 grid grid-cols-3 gap-2 border-t border-rule px-1 pt-4">
                    {moreLinks.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          onClick={() => setOpen(false)}
                          aria-current={isActive(pathname, link.href) ? "page" : undefined}
                          className="flex min-h-11 items-center justify-center rounded-xl bg-panel px-2 text-small font-semibold text-ink hover:bg-ballpoint-soft"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 border-t border-rule px-3 pt-4">
                    <p className="text-small font-semibold uppercase tracking-wide text-muted">
                      Settings
                    </p>
                    <div className="mt-2 flex min-h-12 items-center justify-between rounded-xl bg-panel px-3">
                      <span className="font-semibold">Language</span>
                      <span className="text-small text-muted">
                        English · বাংলা coming soon
                      </span>
                    </div>
                  </div>
                </nav>
                <div className="border-t border-rule px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                  {signedIn ? (
                    <SignOutButton />
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href="/login"
                        onClick={() => setOpen(false)}
                        className={buttonClasses({ variant: "secondary" })}
                      >
                        Log in
                      </Link>
                      <Link
                        href="/register"
                        onClick={() => setOpen(false)}
                        className={buttonClasses({})}
                      >
                        Sign up
                      </Link>
                    </div>
                  )}
                </div>
              </Drawer.Content>
            </Drawer.Portal>
          </Drawer.Root>
        </div>
      </div>
    </header>
  );
}
