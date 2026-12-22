import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminNav, type AdminNavBadges } from "@/components/admin/shell/AdminNav";
import { AdminPhoneBar } from "@/components/admin/shell/AdminPhoneBar";
import { AdminSearchBox } from "@/components/admin/shell/AdminSearchBox";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { Wordmark } from "@/components/ui/Logo";
import { ADMIN_NAV } from "@/config/admin-nav";
import { ADMIN_ROLE_LABELS, adminCan, adminRoleOf } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { getAdminQueueCounts } from "@/server/services/admin-overview-service";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * The admin panel shell (D059): a sidebar on wide screens, a sections sheet
 * on phones, and search everywhere. Since D082 it replaces the public menu
 * and footer with a slim top bar. Each page still checks access itself.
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
    <div>
      <header className="mb-6 flex items-center justify-between gap-3 border-b border-rule pb-4">
        <Link href="/admin" className="flex min-h-11 items-center gap-2 text-ballpoint" aria-label="Admin overview">
          <Wordmark className="w-24" />
          <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
            Admin
          </span>
        </Link>
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <p className="hidden min-w-0 truncate text-sm text-muted sm:block">
            {user.name} · <span className="font-semibold text-ink">{ADMIN_ROLE_LABELS[role]}</span>
          </p>
          <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink">
            View site
          </Link>
          <SignOutButton />
        </div>
      </header>
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-6 max-h-[calc(100dvh-3rem)] space-y-4 overflow-y-auto pb-4 pr-1">
            <AdminSearchBox shortcut />
            <AdminNav badges={badges} allowed={allowed} />
          </div>
        </aside>
        <div className="min-w-0">
          <p className="mb-3 text-sm text-muted sm:hidden">
            {user.name} · <span className="font-semibold text-ink">{ADMIN_ROLE_LABELS[role]}</span>
          </p>
          <AdminPhoneBar badges={badges} allowed={allowed} waiting={waiting} />
          {children}
        </div>
      </div>
    </div>
  );
}
