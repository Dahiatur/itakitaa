import type { AdminPermission } from "@/lib/admin-roles";
import type { AdminQueueCounts } from "@/server/services/admin-overview-service";

/**
 * The admin panel's sections (D059). Badges show work waiting, from the same
 * counts as the overview. Items a role can't use are hidden; the pages and
 * route handlers still check permissions themselves.
 */

export type AdminNavIcon =
  | "overview"
  | "bookings"
  | "classes"
  | "payments"
  | "tutors"
  | "users"
  | "refunds"
  | "payouts"
  | "disputes"
  | "safety"
  | "flags"
  | "reports"
  | "reviews"
  | "audit"
  | "settings"
  | "design"
  | "referrals"
  | "finance"
  | "security"
  | "team";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: AdminNavIcon;
  permission: AdminPermission;
  /** Which count to show as a badge. */
  badge?: keyof Omit<AdminQueueCounts, "oldestSubmittedAt">;
  /** Badge in margin red: the count has a deadline. */
  urgent?: boolean;
  /** How the overview names the queue behind the badge. */
  queueLabel?: string;
};

export type AdminNavGroup = { label: string; items: AdminNavItem[] };

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "",
    items: [{ href: "/admin", label: "Overview", icon: "overview", permission: "overview.view" }],
  },
  {
    label: "Operations",
    items: [
      { href: "/admin/bookings", label: "Bookings", icon: "bookings", permission: "bookings.manage" },
      { href: "/admin/payments", label: "Payments", icon: "payments", permission: "payments.manage", badge: "submittedPayments", queueLabel: "Payments to confirm", urgent: true },
      { href: "/admin/cohorts", label: "Group classes", icon: "classes", permission: "cohorts.manage", badge: "underFilledCohorts", queueLabel: "Classes below minimum", urgent: true },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/admin/tutors", label: "Tutors", icon: "tutors", permission: "tutors.review", badge: "pendingTutors", queueLabel: "Tutors to verify" },
      { href: "/admin/users", label: "Users", icon: "users", permission: "users.manage" },
    ],
  },
  {
    label: "Money",
    items: [
      { href: "/admin/refunds", label: "Refunds", icon: "refunds", permission: "refunds.manage", badge: "pendingRefunds", queueLabel: "Refunds to send" },
      { href: "/admin/payouts", label: "Payouts", icon: "payouts", permission: "payouts.manage", badge: "pendingPayouts", queueLabel: "Payouts to send" },
      { href: "/admin/referrals", label: "Referrals", icon: "referrals", permission: "payments.manage" },
      { href: "/admin/finance", label: "Finance", icon: "finance", permission: "finance.view" },
    ],
  },
  {
    label: "Safety",
    items: [
      { href: "/admin/safety", label: "Safety inbox", icon: "safety", permission: "safety.manage" },
      { href: "/admin/disputes", label: "Disputes", icon: "disputes", permission: "disputes.manage", badge: "openDisputes", queueLabel: "Open disputes" },
      { href: "/admin/flags", label: "Flagged messages", icon: "flags", permission: "safety.manage", badge: "openFlags", urgent: true, queueLabel: "Flagged messages" },
      { href: "/admin/reports", label: "Safety reports", icon: "reports", permission: "safety.manage", badge: "openReports", queueLabel: "Safety reports" },
      { href: "/admin/reviews", label: "Low ratings", icon: "reviews", permission: "safety.manage", badge: "lowRatings", queueLabel: "Low-rated reviews" },
    ],
  },
  {
    label: "Insights",
    items: [{ href: "/admin/audit", label: "Audit log", icon: "audit", permission: "audit.view" }],
  },
  {
    label: "",
    items: [
      { href: "/admin/design", label: "Design", icon: "design", permission: "design.manage" },
      { href: "/admin/team", label: "Team", icon: "team", permission: "team.manage" },
      { href: "/admin/settings", label: "Settings", icon: "settings", permission: "settings.manage" },
      { href: "/admin/security", label: "Security", icon: "security", permission: "overview.view" },
    ],
  },
];

/** The nav item a path belongs to: the longest matching href. */
export function activeAdminHref(pathname: string): string | null {
  let best: string | null = null;
  for (const group of ADMIN_NAV) {
    for (const item of group.items) {
      const matches =
        item.href === "/admin"
          ? pathname === "/admin"
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && (!best || item.href.length > best.length)) best = item.href;
    }
  }
  return best;
}
