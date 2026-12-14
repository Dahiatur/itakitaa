import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { Badge } from "@/components/kit/Badge";
import { EmptyState } from "@/components/kit/EmptyState";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { USER_LIST_PAGE_SIZE, parseUserListFilters, type UserListFilters } from "@/lib/people";
import { listKnownUniversities, listUsersForAdmin } from "@/server/services/people-queries";

export const metadata: Metadata = {
  title: "Accounts",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateOnly = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

function hrefWith(f: UserListFilters, page: number): string {
  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  if (f.role) params.set("role", f.role);
  if (f.status) params.set("status", f.status);
  if (f.phone) params.set("phone", f.phone);
  if (f.university) params.set("university", f.university);
  if (f.from) params.set("from", f.from);
  if (f.to) params.set("to", f.to);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/users?${query}` : "/admin/users";
}

const ROLE_LABEL: Record<string, string> = { STUDENT: "Student", TUTOR: "Tutor", ADMIN: "Admin" };

export default async function AdminUsersPage(props: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/users");
  if (!adminCan(user, "users.manage")) notFound();

  const filters = parseUserListFilters(await props.searchParams);
  const now = new Date();
  const [{ rows, total }, universities] = await Promise.all([
    listUsersForAdmin(filters, { now }),
    listKnownUniversities(),
  ]);
  const pages = Math.max(1, Math.ceil(total / USER_LIST_PAGE_SIZE));

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeader
        title="Accounts"
        description="Every student, tutor and admin. Open one for the full timeline, team notes and actions."
      />

      <form action="/admin/users" className="card mt-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <label className="text-sm sm:col-span-2">
          <span className="label">Search</span>
          <input name="q" type="search" defaultValue={filters.q} className="input" placeholder="Name, email or phone" />
        </label>
        <label className="text-sm">
          <span className="label">Role</span>
          <select name="role" defaultValue={filters.role ?? ""} className="input">
            <option value="">Any</option>
            <option value="STUDENT">Students</option>
            <option value="TUTOR">Tutors</option>
            <option value="ADMIN">Admins</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Account</span>
          <select name="status" defaultValue={filters.status ?? ""} className="input">
            <option value="">Any</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="banned">Banned</option>
            <option value="fraud">On fraud watch</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Phone</span>
          <select name="phone" defaultValue={filters.phone ?? ""} className="input">
            <option value="">Any</option>
            <option value="verified">Verified</option>
            <option value="unverified">Not verified</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">University</span>
          <input
            name="university"
            defaultValue={filters.university}
            className="input"
            list="known-universities"
            placeholder="Any"
          />
          <datalist id="known-universities">
            {universities.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        </label>
        <label className="text-sm">
          <span className="label">Joined from</span>
          <input type="date" name="from" defaultValue={filters.from ?? ""} className="input" />
        </label>
        <label className="text-sm">
          <span className="label">Joined to</span>
          <input type="date" name="to" defaultValue={filters.to ?? ""} className="input" />
        </label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="btn-primary min-h-11 flex-1 sm:flex-none">
            Filter
          </button>
          <Link href="/admin/users" className="btn-secondary min-h-11 px-4">
            Clear
          </Link>
        </div>
      </form>

      <p className="mt-4 text-sm text-muted">
        {total} account{total === 1 ? "" : "s"}
        {pages > 1 ? ` · page ${filters.page} of ${pages}` : ""}
      </p>

      {rows.length === 0 ? (
        <EmptyState title="No accounts match" className="mt-3">
          Try fewer filters or another name.
        </EmptyState>
      ) : (
        <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-card border border-rule bg-paper">
          {rows.map((row) => {
            const suspended = !row.isBanned && row.suspendedUntil && row.suspendedUntil > now;
            return (
              <li key={row.id}>
                <Link
                  href={`/admin/users/${row.id}`}
                  className="grid gap-2 px-4 py-3 hover:bg-panel sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4"
                >
                  <span className="min-w-0 text-sm">
                    <span className="block truncate font-semibold">{row.name}</span>
                    <span className="block truncate text-muted">{row.email}</span>
                    <span className="block text-xs text-muted">
                      {ROLE_LABEL[row.role] ?? row.role}
                      {row.university ? ` · ${row.university}` : ""} · joined {dateOnly.format(row.createdAt)}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    {row.isBanned ? <Badge tone="warning">Banned</Badge> : null}
                    {suspended ? <Badge tone="highlight">Suspended</Badge> : null}
                    {row.fraudWatchAt ? <Badge tone="warning">Fraud watch</Badge> : null}
                    {row._count.strikes > 0 ? (
                      <Badge tone="warning">
                        {row._count.strikes} strike{row._count.strikes === 1 ? "" : "s"}
                      </Badge>
                    ) : null}
                    <Badge tone={row.phoneVerifiedAt ? "brand" : "neutral"}>
                      {row.phoneVerifiedAt ? "Phone verified" : "Phone not verified"}
                    </Badge>
                    {!row.emailVerifiedAt ? <Badge>Email not verified</Badge> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="mt-4 flex justify-between">
          {filters.page > 1 ? (
            <Link href={hrefWith(filters, filters.page - 1)} className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Previous
            </Link>
          ) : (
            <span />
          )}
          {filters.page < pages ? (
            <Link href={hrefWith(filters, filters.page + 1)} className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
