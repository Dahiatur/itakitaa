import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  MobileNavBar,
  type MobileNavItem,
} from "@/components/layout/MobileNavBar";

/**
 * Mobile-only bottom navigation. The JWT is used for display only, the same as
 * the header; every protected page still does its own database check.
 */
export async function MobileNav() {
  const session = await getServerSession(authOptions).catch(() => null);
  const user = session?.user;

  let items: MobileNavItem[];

  if (!user) {
    items = [
      { href: "/", label: "Home", icon: "home" },
      { href: "/search", label: "Search", icon: "search" },
      { href: "/login", label: "Log in", icon: "login" },
      { href: "/register", label: "Sign up", icon: "user" },
    ];
  } else if (user.role === "ADMIN") {
    items = [
      { href: "/", label: "Home", icon: "home" },
      { href: "/search", label: "Search", icon: "search" },
      { href: "/admin", label: "Admin", icon: "shield" },
      { href: "/policies", label: "Policies", icon: "user" },
    ];
  } else if (user.role === "TUTOR") {
    items = [
      { href: "/", label: "Home", icon: "home" },
      { href: "/search", label: "Search", icon: "search" },
      { href: "/tutor/bookings", label: "Sessions", icon: "calendar" },
      { href: "/tutor", label: "Dashboard", icon: "grid" },
    ];
  } else {
    items = [
      { href: "/", label: "Home", icon: "home" },
      { href: "/search", label: "Search", icon: "search" },
      { href: "/dashboard", label: "Dashboard", icon: "grid" },
      { href: "/policies", label: "Policies", icon: "user" },
    ];
  }

  return <MobileNavBar items={items} />;
}
