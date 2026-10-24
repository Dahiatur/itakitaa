import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/current-user";
import { listAdminUsers } from "@/server/services/moderation-queries";

export const metadata: Metadata = {
  title: "Accounts",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function accountStatus(row: {
  isBanned: boolean;
  suspendedUntil: Date | null;
}): { label: string; className: string } {
  if (row.isBanned) {
    return { label: "banned", className: "bg-danger-soft text-danger" };
  }
  if (row.suspendedUntil && row.suspendedUntil.getTime() > Date.now()) {
    return { label: "suspended", className: "bg-accent-soft text-accent" };
  }
  return { label: "active", className: "bg-brand-soft text-brand-dark" };
}

export default async function AdminUsersPage(props: {
  searchParams: Promise<{ q?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/users");
  if (user.role !== "ADMIN") notFound();

  const q = searchParams.q?.trim() ?? "";
  const users = await listAdminUsers({ q });

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Accounts
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Find a student or tutor, read their context, then warn, suspend, or
            ban. Every change writes an audit row.
          </p>
        </div>
        <Link href="/admin" className="btn-secondary min-h-10 px-3 py-2 text-sm">
          Back to console
        </Link>
      </div>

      <form action="/admin/users" method="get" className="mt-5 flex gap-2">
        <label htmlFor="account-search" className="sr-only">
          Search accounts
        </label>
        <input
          id="account-search"
          name="q"
          type="search"
          className="field"
          defaultValue={q}
          placeholder="Search by name or email"
        />
        <button type="submit" className="btn-primary min-h-11 px-4">
          Search
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">
          {q ? `Results for "${q}"` : "All accounts"}
        </h2>
        <span className="pill bg-cream text-muted">
          {users.length} account{users.length === 1 ? "" : "s"}
        </span>
      </div>

      {users.length === 0 ? (
        <div className="card mt-3 p-6 text-sm leading-6 text-muted">
          No accounts matched. Try a different name or email.
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {users.map((row) => {
            const status = accountStatus(row);
            return (
              <li key={row.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/admin/users/${row.id}`}
                      className="font-bold text-brand hover:text-brand-dark"
                    >
                      {row.name}
                    </Link>
                    <p className="mt-0.5 break-all text-xs text-muted">
                      {row.email}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {row.role.toLowerCase()} &middot; joined{" "}
                      {dateTime.format(row.createdAt)}
                    </p>
                  </div>
                  <span className={`pill ${status.className}`}>
                    {status.label}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  {row.tutorProfile ? (
                    <span>
                      Tutor: {row.tutorProfile.status.toLowerCase()} &middot;{" "}
                      {row.tutorProfile.ratingCount > 0
                        ? `${row.tutorProfile.ratingAvg.toFixed(1)} / 5`
                        : "no reviews"}{" "}
                      &middot; {row.tutorProfile.noShowCount} no-show
                      {row.tutorProfile.noShowCount === 1 ? "" : "s"}
                    </span>
                  ) : null}
                  <span>
                    {row.strikes.length} active strike
                    {row.strikes.length === 1 ? "" : "s"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
