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
      { href: "/search", label: "Tutors", icon: "search" },
      { href: "/classes", label: "Classes", icon: "group" },
      { href: "/login", label: "Log in", icon: "login" },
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
      { href: "/tutor/bookings", label: "Sessions", icon: "calendar" },
      { href: "/tutor/classes", label: "Classes", icon: "group" },
      { href: "/tutor/profile", label: "Profile", icon: "user" },
    ];
  } else {
    items = [
      { href: "/", label: "Home", icon: "home" },
      { href: "/search", label: "Tutors", icon: "search" },
      { href: "/classes", label: "Classes", icon: "group" },
      { href: "/dashboard", label: "Sessions", icon: "calendar" },
    ];
  }

  return <MobileNavBar items={items} />;
}
