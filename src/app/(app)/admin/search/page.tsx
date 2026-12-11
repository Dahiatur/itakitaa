import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { AdminSearchBox } from "@/components/admin/shell/AdminSearchBox";
import { Badge } from "@/components/kit/Badge";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { formatTaka } from "@/lib/format";
import {
  ADMIN_SEARCH_MIN_LENGTH,
  adminSearch,
  adminSearchTotal,
  parseAdminSearchQuery,
} from "@/server/services/admin-search-service";

export const metadata: Metadata = { title: "Search", robots: { index: false } };
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function label(value: string): string {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  if (count === 0) return null;
  return (
    <section className="card overflow-hidden">
      <h2 className="border-b border-rule bg-panel px-4 py-2.5 text-sm font-semibold">
        {title} <span className="font-normal text-muted">· {count}</span>
      </h2>
      <ul className="divide-y divide-rule">{children}</ul>
    </section>
  );
}

function Row({ href, title, meta, badge }: { href: string; title: string; meta: string; badge?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-panel">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="truncate text-xs text-muted">{meta}</p>
        </div>
        {badge}
      </Link>
    </li>
  );
}

export default async function AdminSearchPage(props: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/search");
  if (!adminCan(user, "search.use")) notFound();

  const query = parseAdminSearchQuery(q);
  const results = query ? await adminSearch(query) : null;
  const total = results ? adminSearchTotal(results) : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <AdminPageHeader
        title="Search"
        description="Find a student or tutor by name, email or phone, a booking or class by its code, or a bKash payment by TrxID or sender number."
      />
      <AdminSearchBox defaultValue={q ?? ""} autoFocus={!query} />

      {!query ? (
        <p className="text-sm text-muted">
          Type at least {ADMIN_SEARCH_MIN_LENGTH} characters.
        </p>
      ) : total === 0 ? (
        <div className="card p-5 text-sm text-muted">
          Nothing matches &ldquo;{query.text}&rdquo;. Codes and TrxIDs must match in full;
          names, emails and phone numbers can be partial.
        </div>
      ) : (
        <div className="space-y-4">
          <Section title="People" count={results!.users.length}>
            {results!.users.map((row) => {
              return (
                <Row
                  key={row.id}
                  href={
                    row.tutorProfile && adminCan(user, "tutors.review")
                      ? `/admin/tutors/${row.tutorProfile.id}`
                      : `/admin/users/${row.id}`
                  }
                  title={row.name}
                  meta={[row.email, row.phone].filter(Boolean).join(" · ")}
                  badge={
                    <span className="flex shrink-0 gap-1">
                      <Badge tone={row.role === "ADMIN" ? "brand" : "neutral"}>{label(row.role)}</Badge>
                      {row.isBanned ? (
                        <Badge tone="warning">Banned</Badge>
                      ) : row.restricted ? (
                        <Badge tone="warning">Suspended</Badge>
                      ) : null}
                    </span>
                  }
                />
              );
            })}
          </Section>
          <Section title="Bookings" count={results!.bookings.length}>
            {results!.bookings.map((row) => (
              <Row
                key={row.id}
                href={`/admin/bookings/${row.id}`}
                title={`${row.code} · ${row.courseName}`}
                meta={`${row.studentName} with ${row.tutorName} · ${dateTime.format(row.startAt)}${row.isGroup ? " · group class" : ""}`}
                badge={<Badge>{label(row.status)}</Badge>}
              />
            ))}
          </Section>
          <Section title="Payments" count={results!.payments.length}>
            {results!.payments.map((row) => (
              <Row
                key={row.id}
                href={`/admin/payments/${row.id}`}
                title={`${row.trxId ?? "No TrxID yet"} · ${formatTaka(row.amountDue)}`}
                meta={`${row.bookingCode} · ${row.studentName}${row.senderPhone ? ` · from ${row.senderPhone}` : ""}`}
                badge={<Badge tone={row.status === "SUBMITTED" ? "highlight" : "neutral"}>{label(row.status)}</Badge>}
              />
            ))}
          </Section>
          <Section title="Group classes" count={results!.cohorts.length}>
            {results!.cohorts.map((row) => (
              <Row
                key={row.id}
                href={`/classes/${row.code}`}
                title={`${row.code} · ${row.title}`}
                meta={`${row.tutorName} · ${dateTime.format(row.startAt)}`}
                badge={<Badge>{label(row.status)}</Badge>}
              />
            ))}
          </Section>
        </div>
      )}
    </div>
  );
}
