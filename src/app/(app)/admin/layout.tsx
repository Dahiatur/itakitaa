import { notFound, redirect } from "next/navigation";
import { AdminNav, type AdminNavBadges } from "@/components/admin/shell/AdminNav";
import { AdminPhoneBar } from "@/components/admin/shell/AdminPhoneBar";
import { AdminSearchBox } from "@/components/admin/shell/AdminSearchBox";
import { ADMIN_NAV } from "@/config/admin-nav";
import { ADMIN_ROLE_LABELS, adminCan, adminRoleOf } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { getAdminQueueCounts } from "@/server/services/admin-overview-service";

/**
 * The admin panel shell (D059): a sidebar on wide screens, a sections sheet
 * on phones, and search everywhere. Each page still checks access itself.
 */
export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin");
  const role = adminRoleOf(user);
  if (!role) notFound();

  const counts = await getAdminQueueCounts();
  const items = ADMIN_NAV.flatMap((group) => group.items).filter((item) =>
    adminCan(user, item.permission),
  );
  const allowed = items.map((item) => item.href);
  const badges: AdminNavBadges = {};
  let waiting = 0;
  for (const item of items) {
    if (!item.badge) continue;
    const value = counts[item.badge];
    badges[item.href] = value;
    waiting += value;
  }

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] space-y-4 overflow-y-auto pb-4 pr-1">
          <div className="px-1">
            <p className="font-display text-lg font-bold">Admin panel</p>
            <p className="text-xs text-muted">
              {user.name} · {ADMIN_ROLE_LABELS[role]}
            </p>
          </div>
          <AdminSearchBox shortcut />
          <AdminNav badges={badges} allowed={allowed} />
        </div>
      </aside>
      <div className="min-w-0">
        <AdminPhoneBar badges={badges} allowed={allowed} waiting={waiting} />
        {children}
      </div>
    </div>
  );
}
