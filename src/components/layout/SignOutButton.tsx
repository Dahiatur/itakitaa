"use client";

import { signOut } from "next-auth/react";

export function SignOutButton({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/" })}
      className={`inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink ${className}`}
    >
      Log out
    </button>
  );
}
