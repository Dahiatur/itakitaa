"use client";

import { usePathname } from "next/navigation";

/** Hides the site header, footer and phone dock on the /demo redesign routes, which bring their own. */
export function SiteChrome({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  if (pathname === "/demo" || pathname?.startsWith("/demo/")) return null;
  return <>{children}</>;
}
