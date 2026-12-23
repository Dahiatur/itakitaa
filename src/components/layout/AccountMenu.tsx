"use client";

import { SignOut, UserCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { Avatar, cx } from "@/components/kit";
import type { NavLink } from "@/components/layout/HeaderBar";

const ROLE_LABEL: Record<string, string> = {
  STUDENT: "Student",
  TUTOR: "Tutor",
  ADMIN: "Admin",
};

/**
 * The account button at the top right. Signed in: your initials, opening a
 * small menu with your pages and Log out. Signed out: a person icon that goes
 * to Log in.
 */
export function AccountMenu({
  signedIn,
  name,
  photoUrl,
  role,
  links,
}: {
  signedIn: boolean;
  name: string | null;
  photoUrl: string | null;
  role: string | null;
  links: NavLink[];
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!signedIn) {
    return (
      <Link
        href="/login"
        aria-label="Log in"
        className="flex size-11 items-center justify-center rounded-full text-ink hover:bg-panel sm:hidden"
      >
        <UserCircle aria-hidden weight="regular" className="size-7" />
      </Link>
    );
  }

  const displayName = name ?? "Your account";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Your account"
        onClick={() => setOpen((v) => !v)}
        className="flex size-11 items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint"
      >
        <Avatar
          name={displayName}
          photoUrl={photoUrl}
          className={cx(
            "size-9 rounded-full text-small ring-2 transition-shadow",
            open ? "ring-ballpoint" : "ring-transparent hover:ring-rule",
          )}
        />
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-64 origin-top-right rounded-card border border-rule bg-paper p-2 shadow-lift motion-safe:animate-[reveal-up_220ms_var(--ease-out)_both]"
        >
          <div className="flex items-center gap-3 px-2 py-2">
            <Avatar name={displayName} photoUrl={photoUrl} className="size-10 rounded-full text-small" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{displayName}</p>
              {role ? <p className="text-small text-muted">{ROLE_LABEL[role] ?? role} account</p> : null}
            </div>
          </div>
          <div className="my-1 h-px bg-rule" />
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center rounded-[0.625rem] px-3 text-small font-semibold text-ink hover:bg-panel"
            >
              {link.label}
            </Link>
          ))}
          <div className="my-1 h-px bg-rule" />
          <button
            type="button"
            role="menuitem"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="flex min-h-11 w-full items-center gap-2 rounded-[0.625rem] px-3 text-small font-semibold text-margin-text hover:bg-margin-soft"
          >
            <SignOut aria-hidden weight="bold" className="size-4" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
