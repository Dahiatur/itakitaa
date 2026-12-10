import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { HeaderBar, type NavLink } from "@/components/layout/HeaderBar";

const PUBLIC_LINKS: NavLink[] = [
  { href: "/search", label: "Find a tutor" },
  { href: "/classes", label: "Group classes" },
  { href: "/for-tutors", label: "Teach on itakitaa" },
  { href: "/for-parents", label: "For parents" },
];

export async function Header() {
  // Use the JWT only for display. Protected pages still call getCurrentUser()
  // for the database ban, suspension, and session-invalidation checks.
  const session = await getServerSession(authOptions).catch(() => null);
  const user = session?.user;

  let accountLinks: NavLink[] = [];
  if (user?.role === "STUDENT") {
    accountLinks = [{ href: "/dashboard", label: "My sessions" }];
  } else if (user?.role === "TUTOR") {
    accountLinks = [
      { href: "/tutor/bookings", label: "Sessions" },
      { href: "/tutor/profile", label: "Profile" },
      { href: "/tutor/availability", label: "Availability" },
      { href: "/tutor/classes", label: "Classes" },
    ];
  } else if (user?.role === "ADMIN") {
    accountLinks = [{ href: "/admin", label: "Admin" }];
  }

  const links =
    user?.role === "TUTOR"
      ? PUBLIC_LINKS.filter((l) => l.href !== "/for-tutors" && l.href !== "/for-parents")
      : user?.role === "STUDENT"
        ? PUBLIC_LINKS.filter((l) => l.href !== "/for-tutors")
        : PUBLIC_LINKS;

  return (
    <HeaderBar
      links={links}
      accountLinks={accountLinks}
      signedIn={Boolean(user)}
      name={user?.name ?? null}
    />
  );
}
