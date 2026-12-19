import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import {
  AUDIT_PAGE_SIZE,
  listAuditFilterValues,
  listAuditLogs,
} from "@/server/services/audit-queries";

export const metadata: Metadata = {
  title: "Audit log",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function pageHref(
  filters: {
    q?: string;
    action?: string;
    entityType?: string;
    entityId?: string;
  },
  page: number,
) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.action) params.set("action", filters.action);
  if (filters.entityType) params.set("entityType", filters.entityType);
  if (filters.entityId) params.set("entityId", filters.entityId);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/audit?${query}` : "/admin/audit";
}

export default async function AdminAuditPage(props: {
  searchParams: Promise<{
    q?: string;
    action?: string;
    entityType?: string;
    entityId?: string;
    page?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/audit");
  if (!adminCan(user, "audit.view")) notFound();

  const filters = {
    q: searchParams.q?.trim() ?? "",
    action: searchParams.action?.trim() ?? "",
    entityType: searchParams.entityType?.trim() ?? "",
    entityId: searchParams.entityId?.trim() ?? "",
  };
  const page = Math.max(1, Number.parseInt(searchParams.page ?? "1", 10) || 1);

  const [logPage, filterValues] = await Promise.all([
    listAuditLogs({ ...filters, page }),
    listAuditFilterValues(),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Audit log
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Every admin decision and money movement is recorded here. Entries are
            append-only.
          </p>
        </div>
        <Link
          href="/admin"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to console
        </Link>
      </div>

      <form
        action="/admin/audit"
        method="get"
        className="card mt-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="text-xs font-semibold text-muted">
          Actor or text
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Name, email, action…"
            className="input mt-1 min-h-10 w-full"
            autoComplete="off"
          />
        </label>
        <label className="text-xs font-semibold text-muted">
          Action
          <select
            name="action"
            defaultValue={filters.action}
            className="input mt-1 min-h-10 w-full"
          >
            <option value="">All actions</option>
            {filterValues.actions.map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-muted">
          Entity
          <select
            name="entityType"
            defaultValue={filters.entityType}
            className="input mt-1 min-h-10 w-full"
          >
            <option value="">All entities</option>
            {filterValues.entityTypes.map((entityType) => (
              <option key={entityType} value={entityType}>
                {entityType}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-muted">
          Entity ID
          <input
            name="entityId"
            defaultValue={filters.entityId}
            placeholder="Exact id"
            className="input mt-1 min-h-10 w-full font-mono"
            autoComplete="off"
          />
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="btn-primary min-h-10 px-4 py-2 text-sm">
            Filter
          </button>
          <Link
            href="/admin/audit"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Clear
          </Link>
          <span className="self-center text-xs text-muted">
            {logPage.total} entr{logPage.total === 1 ? "y" : "ies"} · page{" "}
            {logPage.page} of {logPage.pageCount}
          </span>
        </div>
      </form>

      {logPage.rows.length === 0 ? (
        <div className="card mt-5 p-6 text-sm leading-6 text-muted">
          No audit entries match these filters. Admin actions will appear here as
          soon as they happen.
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {logPage.rows.map((row) => (
            <li key={row.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-bold">{row.action}</p>
                  <p className="mt-1 text-xs text-muted">
                    {row.entityType}
                    {row.entityId ? ` · ${row.entityId}` : ""} ·{" "}
                    {dateTime.format(row.createdAt)} (Dhaka)
                  </p>
                </div>
                <span className="pill bg-cream text-muted">
                  {row.actor
                    ? `${row.actor.name} · ${row.actor.role.toLowerCase()}`
                    : "System"}
                </span>
              </div>
              {row.actor ? (
                <p className="mt-1 break-all text-xs text-muted">
                  {row.actor.email}
                </p>
              ) : null}
              {row.metadata ? (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-brand">
                    Metadata
                  </summary>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap wrap-break-word rounded-xl border border-line bg-cream/60 p-3 text-xs leading-5">
                    {JSON.stringify(row.metadata, null, 2)}
                  </pre>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {logPage.pageCount > 1 ? (
        <nav className="mt-5 flex flex-wrap items-center justify-between gap-2">
          {logPage.page > 1 ? (
            <Link
              href={pageHref(filters, logPage.page - 1)}
              className="btn-secondary min-h-10 px-3 py-2 text-sm"
            >
              ← Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted">
            Showing up to {AUDIT_PAGE_SIZE} per page
          </span>
          {logPage.page < logPage.pageCount ? (
            <Link
              href={pageHref(filters, logPage.page + 1)}
              className="btn-secondary min-h-10 px-3 py-2 text-sm"
            >
              Older →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
