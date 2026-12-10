"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavIconName =
  | "home"
  | "search"
  | "grid"
  | "calendar"
  | "shield"
  | "login"
  | "user";

export type MobileNavItem = {
  href: string;
  label: string;
  icon: NavIconName;
};

const iconPaths: Record<NavIconName, string> = {
  home: "M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 21 21",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  calendar:
    "M4.5 6.5h15v13h-15zM8 3.5v5M16 3.5v5M4.5 10.5h15",
  shield: "M12 3.5 19 6v5c0 4-3 7-7 9-4-2-7-5-7-9V6l7-2.5Z",
  login: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20c0-3.5 3.2-5.5 7.5-5.5s7.5 2 7.5 5.5",
};

function NavIcon({ name }: { name: NavIconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}

export function MobileNavBar({ items }: { items: MobileNavItem[] }) {
  const pathname = usePathname() || "/";

  const activeHref = items
    .filter((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 backdrop-blur-sm md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul
        className="mx-auto grid w-full max-w-md"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const active = item.href === activeHref;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium transition ${
                  active
                    ? "text-brand"
                    : "text-muted hover:text-ink"
                }`}
              >
                <NavIcon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
