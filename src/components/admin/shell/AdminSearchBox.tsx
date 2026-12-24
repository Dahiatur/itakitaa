"use client";

import { useEffect, useId, useRef } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";

/**
 * One box to find a person, booking, class or bKash payment. Press "/" to
 * jump to it from anywhere in the admin panel.
 */
export function AdminSearchBox({
  defaultValue = "",
  shortcut = false,
  autoFocus = false,
}: {
  defaultValue?: string;
  /** Listen for "/" (only one box on the page should). */
  shortcut?: boolean;
  autoFocus?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  // The header, the phone menu and the search page can each show a box.
  const id = useId();

  useEffect(() => {
    if (!shortcut) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
        return;
      }
      event.preventDefault();
      input.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  return (
    <form action="/admin/search" method="get" role="search" className="relative">
      <label htmlFor={id} className="sr-only">
        Search people, bookings, classes and payments
      </label>
      <MagnifyingGlass
        aria-hidden
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        ref={input}
        id={id}
        name="q"
        type="search"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        placeholder="Name, phone, TrxID…"
        autoComplete="off"
        className="field min-h-10 w-full py-2 pl-9 pr-9 text-sm"
      />
      {shortcut ? (
        <kbd
          aria-hidden
          className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-rule px-1.5 text-xs text-muted lg:block"
        >
          /
        </kbd>
      ) : null}
    </form>
  );
}
