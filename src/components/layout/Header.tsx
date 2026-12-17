import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { HeaderBar, type NavLink } from "@/components/layout/HeaderBar";

const PUBLIC_LINKS: NavLink[] = [
  { href: "/search", label: "Tutors" },
  { href: "/courses", label: "Courses" },
  { href: "/classes", label: "Group classes" },
  { href: "/for-tutors", label: "Teach on itakitaa" },
  { href: "/for-parents", label: "For parents" },
];

/** Shown in the phone menu, and in the desktop bar on wide screens. */
const MORE_LINKS: NavLink[] = [
  { href: "/about", label: "About" },
  { href: "/support", label: "Support" },
  { href: "/faq", label: "FAQ" },
];

export async function Header() {
  // Use the JWT only for display. Protected pages still call getCurrentUser()
  // for the database ban, suspension, and session-invalidation checks.
  const session = await getServerSession(authOptions).catch(() => null);
  const user = session?.user;

  let accountLinks: NavLink[] = [];
  if (user?.role === "STUDENT") {
    accountLinks = [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/account/invite", label: "Invite friends" },
      { href: "/account/parent", label: "Parent updates" },
    ];
  } else if (user?.role === "ADMIN") {
    accountLinks = [
      { href: "/admin", label: "Admin console" },
      { href: "/dashboard", label: "Dashboard" },
    ];
  } else if (user?.role === "TUTOR") {
    accountLinks = [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/tutor/bookings", label: "My sessions" },
      { href: "/tutor/profile", label: "Tutor profile" },
      { href: "/tutor/availability", label: "Weekly hours" },
      { href: "/tutor/classes", label: "My group classes" },
    ];
  }
  if (user) {
    accountLinks = [...accountLinks, { href: "/account/password", label: "Change password" }];
  }

  const roleLinks =
    user?.role === "TUTOR"
      ? PUBLIC_LINKS.filter((l) => l.href !== "/for-tutors" && l.href !== "/for-parents")
      : user?.role === "STUDENT"
        ? PUBLIC_LINKS.filter((l) => l.href !== "/for-tutors")
        : PUBLIC_LINKS;
  // Signed-in people get Dashboard first in the bar; everyone gets it in the phone menu.
  const links = user ? [{ href: "/dashboard", label: "Dashboard" }, ...roleLinks] : roleLinks;

  return (
    <HeaderBar
      links={links}
      moreLinks={MORE_LINKS}
      accountLinks={accountLinks}
      signedIn={Boolean(user)}
      name={user?.name ?? null}
      role={user?.role ?? null}
    />
  );
}
