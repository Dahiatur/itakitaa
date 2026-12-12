import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReviewTimerBadge } from "@/components/admin/ReviewTimerBadge";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { Badge } from "@/components/kit/Badge";
import { EmptyState } from "@/components/kit/EmptyState";
import { cx } from "@/components/kit/cx";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import {
  ADMIN_BOOKINGS_PAGE_SIZE,
  listBookingsForAdmin,
  parseBookingFilters,
  type AdminBookingFilters,
  type BookingView,
} from "@/server/services/admin-booking-queries";

export const metadata: Metadata = { title: "Bookings", robots: { index: false } };
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Dhaka",
});

const VIEW_LABELS: Record<BookingView, string> = {
  action: "Needs action",
  upcoming: "Upcoming",
  past: "Past",
  all: "All",
};

const STATUS: Record<string, { label: string; tone: "neutral" | "brand" | "highlight" | "warning" }> = {
  PENDING_PAYMENT: { label: "Awaiting payment", tone: "neutral" },
  PAYMENT_SUBMITTED: { label: "Payment to check", tone: "highlight" },
  CONFIRMED: { label: "Confirmed", tone: "brand" },
  COMPLETION_PENDING: { label: "Awaiting completion", tone: "brand" },
  COMPLETED: { label: "Completed", tone: "neutral" },
  DISPUTED: { label: "Disputed", tone: "warning" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  EXPIRED: { label: "Expired", tone: "neutral" },
};

function hrefWith(filters: AdminBookingFilters, change: Partial<AdminBookingFilters>): string {
  const next = { ...filters, page: 1, ...change };
  const params = new URLSearchParams();
  if (next.view !== "upcoming") params.set("view", next.view);
  if (next.kind !== "all") params.set("kind", next.kind);
  if (next.status) params.set("status", next.status);
  if (next.q) params.set("q", next.q);
  if (next.from) params.set("from", next.from);
  if (next.to) params.set("to", next.to);
  if (next.page > 1) params.set("page", String(next.page));
  const query = params.toString();
  return query ? `/admin/bookings?${query}` : "/admin/bookings";
}

export default async function AdminBookingsPage(props: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/bookings");
  if (!adminCan(user, "bookings.manage")) notFound();

  const filters = parseBookingFilters(await props.searchParams);
  const now = new Date();
  const { rows, total } = await listBookingsForAdmin(filters, { now });
  const pages = Math.max(1, Math.ceil(total / ADMIN_BOOKINGS_PAGE_SIZE));

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeader
        title="Bookings"
        description="Every session, 1-on-1 and group-class seats. Open one for its timeline, payment, join log, chat and actions."
      />

      <nav aria-label="Booking views" className="mt-5 flex flex-wrap gap-2">
        {(Object.keys(VIEW_LABELS) as BookingView[]).map((view) => (
          <Link
            key={view}
            href={hrefWith(filters, { view })}
            aria-current={filters.view === view ? "page" : undefined}
            className={cx(
              "rounded-full border px-3 py-1.5 text-sm font-semibold",
              filters.view === view
                ? "border-ballpoint bg-ballpoint text-white"
                : "border-rule bg-paper text-ink hover:border-ballpoint",
            )}
          >
            {VIEW_LABELS[view]}
          </Link>
        ))}
      </nav>

      <form action="/admin/bookings" className="card mt-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
        {filters.view !== "upcoming" ? <input type="hidden" name="view" value={filters.view} /> : null}
        <label className="text-sm">
          <span className="label">Search</span>
          <input
            name="q"
            defaultValue={filters.q}
            className="input"
            placeholder="Code, name, email, phone, course, TrxID"
          />
        </label>
        <label className="text-sm">
          <span className="label">Type</span>
          <select name="kind" defaultValue={filters.kind} className="input">
            <option value="all">All</option>
            <option value="one">1-on-1</option>
            <option value="group">Group class</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Status</span>
          <select name="status" defaultValue={filters.status ?? ""} className="input">
            <option value="">Any</option>
            {Object.entries(STATUS).map(([value, s]) => (
              <option key={value} value={value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="label">From</span>
          <input type="date" name="from" defaultValue={filters.from ?? ""} className="input" />
        </label>
        <label className="text-sm">
          <span className="label">To</span>
          <input type="date" name="to" defaultValue={filters.to ?? ""} className="input" />
        </label>
        <button type="submit" className="btn-primary min-h-11">
          Filter
        </button>
      </form>

      <p className="mt-4 text-sm text-muted">
        {total} booking{total === 1 ? "" : "s"}
        {pages > 1 ? ` · page ${filters.page} of ${pages}` : ""}
      </p>

      {rows.length === 0 ? (
        <EmptyState title="No bookings here" className="mt-3">
          {filters.view === "action"
            ? "Nothing needs a decision right now."
            : "Try another view or clear the filters."}
        </EmptyState>
      ) : (
        <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-card border border-rule bg-paper">
          {rows.map((b) => {
            const status = STATUS[b.status] ?? { label: b.status, tone: "neutral" as const };
            return (
              <li key={b.id}>
                <Link
                  href={`/admin/bookings/${b.id}`}
                  className="grid gap-2 px-4 py-3 hover:bg-panel sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-4"
                >
                  <span className="text-sm">
                    <span className="block font-semibold">{dateTime.format(b.startAt)}</span>
                    <span className="text-xs text-muted">
                      {b.code} · {b.durationMinutes} min
                    </span>
                  </span>
                  <span className="min-w-0 text-sm">
                    <span className="block truncate font-semibold">
                      {b.cohort ? b.cohort.title : b.courseName}
                    </span>
                    <span className="block truncate text-muted">
                      {b.student.name} with {b.tutor.user.name}
                      {b.cohort ? " · group seat" : ""}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span className="text-sm font-semibold">৳{b.payment?.amountDue ?? b.sessionFee}</span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    {b.status === "PAYMENT_SUBMITTED" && b.payment ? (
                      <ReviewTimerBadge
                        submittedAt={b.payment.submittedAt}
                        expiresAt={b.paymentReviewExpiresAt}
                        now={now}
                      />
                    ) : null}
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
            <Link href={hrefWith(filters, { page: filters.page - 1 })} className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Previous
            </Link>
          ) : (
            <span />
          )}
          {filters.page < pages ? (
            <Link href={hrefWith(filters, { page: filters.page + 1 })} className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
