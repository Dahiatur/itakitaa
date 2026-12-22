/**
 * Admin team roles (D059, stored per person since D082). Farhan approved four
 * roles on 2026-12-11. An admin's role lives in `User.adminRole`; an ADMIN
 * account without one gets no access, the safe default.
 */

export const ADMIN_ROLES = ["OWNER", "OPERATIONS", "FINANCE", "SUPPORT"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  OWNER: "Owner",
  OPERATIONS: "Operations",
  FINANCE: "Finance",
  SUPPORT: "Support and safety",
};

export const ADMIN_PERMISSIONS = [
  "overview.view",
  "search.use",
  "bookings.manage",
  "cohorts.manage",
  "payments.manage",
  "refunds.manage",
  "payouts.manage",
  "finance.view",
  "tutors.review",
  "users.manage",
  "disputes.manage",
  "safety.manage",
  "audit.view",
  "settings.manage",
  "design.manage",
  "team.manage",
  /** Reset another admin's two-factor login (D080). Owners only. */
  "security.manage",
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<AdminPermission>> = {
  OWNER: new Set(ADMIN_PERMISSIONS),
  OPERATIONS: new Set<AdminPermission>([
    "overview.view",
    "search.use",
    "bookings.manage",
    "cohorts.manage",
    "payments.manage",
  ]),
  FINANCE: new Set<AdminPermission>([
    "overview.view",
    "search.use",
    "payments.manage",
    "refunds.manage",
    "payouts.manage",
    "finance.view",
  ]),
  SUPPORT: new Set<AdminPermission>([
    "overview.view",
    "search.use",
    "tutors.review",
    "users.manage",
    "disputes.manage",
    "safety.manage",
  ]),
};

export function roleCan(role: AdminRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export type AdminIdentity = { role: string; adminRole: AdminRole | null };

/** The admin's stored role, or null for anyone who isn't an admin. */
export function adminRoleOf(user: AdminIdentity): AdminRole | null {
  return user.role === "ADMIN" ? user.adminRole : null;
}

export function adminCan(
  user: AdminIdentity,
  permission: AdminPermission,
): boolean {
  const role = adminRoleOf(user);
  return role !== null && roleCan(role, permission);
}
