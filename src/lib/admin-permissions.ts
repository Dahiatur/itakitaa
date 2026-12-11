import { ApiError } from "@/lib/api";
import { adminCan, type AdminPermission } from "@/lib/admin-roles";
import { requireAdmin, type CurrentUser } from "@/lib/current-user";

export {
  ADMIN_PERMISSIONS,
  ADMIN_ROLES,
  ADMIN_ROLE_LABELS,
  adminCan,
  adminRoleOf,
  roleCan,
  type AdminPermission,
  type AdminRole,
} from "@/lib/admin-roles";

/** For route handlers: the signed-in admin, if their role allows the action. */
export async function requireAdminPermission(
  permission: AdminPermission,
): Promise<CurrentUser> {
  const user = await requireAdmin();
  if (!adminCan(user, permission)) {
    throw new ApiError(
      "FORBIDDEN",
      "Your admin role doesn't include that. Ask an owner if you need it.",
      403,
    );
  }
  return user;
}
