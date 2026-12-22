"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

/**
 * The public site's menu, banners, footer and phone bottom bar. Admin pages
 * have their own plain layout, so these stay off there (D082).
 */
export function PublicChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  return isAdminPath(pathname) ? null : <>{children}</>;
}
