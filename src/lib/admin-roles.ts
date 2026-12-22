/**
 * Admin team roles (D059). Farhan approved four roles on 2026-12-11. Step 1
 * of the admin panel adds the map and the checks; until roles are stored per
 * person (step 6), every admin account is an Owner, so nothing changes for
 * the current team.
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
  "tutors.review",
  "users.manage",
  "disputes.manage",
  "safety.manage",
  "audit.view",
  "settings.manage",
  "design.manage",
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

/** Every admin is an Owner until per-person roles are stored (step 6). */
export function adminRoleOf(user: { role: string }): AdminRole | null {
  return user.role === "ADMIN" ? "OWNER" : null;
}

export function adminCan(
  user: { role: string },
  permission: AdminPermission,
): boolean {
  const role = adminRoleOf(user);
  return role !== null && roleCan(role, permission);
}
