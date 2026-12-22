import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { cx } from "@/components/kit/cx";
import { ADMIN_NAV, activeAdminHref } from "@/config/admin-nav";
import { PAYMENT_REVIEW_HOURS } from "@/config/payments";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { isProductionDeployment } from "@/lib/env";
import { listAuditLogs } from "@/server/services/audit-queries";
import {
  adminHealthAlerts,
  getAdminQueueCounts,
} from "@/server/services/admin-overview-service";
import { getPlatformSettings } from "@/server/settings-cache";
import { storageDriver } from "@/server/storage";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function hoursSince(date: Date, now: number): number {
  return Math.max(0, Math.floor((now - date.getTime()) / 3_600_000));
}

function sentence(action: string): string {
  const text = action.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin");
  if (!adminCan(user, "overview.view")) notFound();

  const [counts, settings, recent] = await Promise.all([
    getAdminQueueCounts(),
    getPlatformSettings(),
    adminCan(user, "audit.view") ? listAuditLogs({ page: 1 }) : Promise.resolve(null),
  ]);
  // Only alerts this admin's role can act on (D082): Support has no Settings.
  const navItems = ADMIN_NAV.flatMap((group) => group.items);
  const alerts = adminHealthAlerts({
    settings,
    counts,
    production: isProductionDeployment(),
    storageReady: storageDriver() !== null,
  }).filter((alert) => {
    const href = activeAdminHref(alert.href.split(/[?#]/)[0]);
    const item = navItems.find((nav) => nav.href === href);
    return item ? adminCan(user, item.permission) : false;
  });
  const now = new Date().getTime();

  const queues = ADMIN_NAV.flatMap((group) => group.items)
    .filter((item) => item.badge && adminCan(user, item.permission))
    .map((item) => ({
      ...item,
      value: counts[item.badge!],
      note:
        item.badge === "submittedPayments" && counts.oldestSubmittedAt
          ? `Oldest waiting ${hoursSince(counts.oldestSubmittedAt, now)}h of ${PAYMENT_REVIEW_HOURS}h`
          : null,
    }))
    // Work with a deadline first, then the biggest queues.
    .sort((a, b) => {
      const urgency = Number(Boolean(b.urgent && b.value)) - Number(Boolean(a.urgent && a.value));
      return urgency || b.value - a.value;
    });
  const waiting = queues.reduce((sum, queue) => sum + queue.value, 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <AdminPageHeader
        title="Overview"
        description={
          waiting > 0
            ? `${waiting} ${waiting === 1 ? "item is" : "items are"} waiting across the queues.`
            : "Every queue is clear."
        }
      />

      {alerts.length > 0 ? (
        <section aria-label="Needs attention" className="space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={cx(
                "flex flex-col gap-2 rounded-card border p-4 sm:flex-row sm:items-center sm:justify-between",
                alert.tone === "warning"
                  ? "border-margin/40 bg-margin-soft"
                  : "border-rule bg-panel",
              )}
            >
              <div className="min-w-0">
                <p
                  className={cx(
                    "text-sm font-semibold",
                    alert.tone === "warning" ? "text-margin-text" : "text-ink",
                  )}
                >
                  {alert.title}
                </p>
                <p className="text-sm text-muted">{alert.detail}</p>
              </div>
              <Link
                href={alert.href}
                className="btn-secondary min-h-10 shrink-0 px-3 py-2 text-sm"
              >
                {alert.action}
              </Link>
            </div>
          ))}
        </section>
      ) : null}

      <section aria-labelledby="queues-heading">
        <h2 id="queues-heading" className="font-display text-xl font-bold">
          Today&apos;s work
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {queues.map((queue) => (
            <Link
              key={queue.href}
              href={queue.href}
              className={cx(
                "card p-4 transition hover:border-ballpoint/40",
                queue.value === 0 && "opacity-70",
              )}
            >
              <p
                className={cx(
                  "font-display text-3xl font-bold tabular-nums",
                  queue.urgent && queue.value > 0 ? "text-margin-text" : "text-ink",
                )}
              >
                {queue.value}
              </p>
              <p className="mt-1 text-sm text-muted">{queue.queueLabel ?? queue.label}</p>
              {queue.note ? <p className="mt-1 text-xs text-muted">{queue.note}</p> : null}
            </Link>
          ))}
        </div>
      </section>

      {recent ? (
        <section aria-labelledby="activity-heading">
          <div className="flex items-end justify-between gap-3">
            <h2 id="activity-heading" className="font-display text-xl font-bold">
              Recent admin activity
            </h2>
            <Link href="/admin/audit" className="text-sm font-semibold text-ballpoint">
              Full audit log
            </Link>
          </div>
          {recent.rows.length === 0 ? (
            <p className="card mt-3 p-4 text-sm text-muted">No admin actions yet.</p>
          ) : (
            <ol className="card mt-3 divide-y divide-rule">
              {recent.rows.slice(0, 8).map((row) => (
                <li key={row.id} className="flex flex-col gap-0.5 px-4 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <p className="min-w-0 truncate">
                    <span className="font-semibold">{row.actor?.name ?? "System"}</span>{" "}
                    <span className="text-muted">·</span> {sentence(row.action)}
                    <span className="text-muted"> · {row.entityType}</span>
                  </p>
                  <p className="shrink-0 text-xs text-muted">{dateTime.format(row.createdAt)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}
    </div>
  );
}
