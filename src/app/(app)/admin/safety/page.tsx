import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { Badge } from "@/components/kit/Badge";
import { EmptyState } from "@/components/kit/EmptyState";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { REPEAT_FLAG_WINDOW_DAYS } from "@/lib/flags";
import { SAFETY_LOW_RATING_DAYS, isRepeatCase } from "@/lib/people";
import { listSafetyCases } from "@/server/services/people-queries";

export const metadata: Metadata = {
  title: "Safety inbox",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export default async function AdminSafetyInboxPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/safety");
  if (!adminCan(user, "safety.manage")) notFound();

  const now = new Date();
  const cases = await listSafetyCases({ now });

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeader
        title="Safety inbox"
        description={`One row per person with something open: flagged chat messages, safety reports, and low ratings from the last ${SAFETY_LOW_RATING_DAYS} days. Fraud watch and repeat flaggers come first.`}
      />

      <p className="mt-4 text-sm text-muted">
        {cases.length === 1 ? "1 person" : `${cases.length} people`} to look at
      </p>

      {cases.length === 0 ? (
        <EmptyState title="All clear" className="mt-3">
          No open flags, reports or recent low ratings. New ones show up here.
        </EmptyState>
      ) : (
        <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-card border border-rule bg-paper">
          {cases.map(({ user: person, counts, lastActivityAt }) => {
            const parts = [
              counts.openReports > 0 ? plural(counts.openReports, "report") : null,
              counts.openFlags > 0 ? plural(counts.openFlags, "flagged message") : null,
              counts.lowRatings > 0 ? plural(counts.lowRatings, "low rating") : null,
              counts.activeStrikes > 0 ? plural(counts.activeStrikes, "active strike") : null,
            ].filter(Boolean);
            const suspended = !person.isBanned && person.suspendedUntil && person.suspendedUntil > now;
            return (
              <li key={person.id}>
                <Link
                  href={`/admin/safety/${person.id}`}
                  className="grid gap-2 px-4 py-3 hover:bg-panel sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4"
                >
                  <span className="min-w-0 text-sm">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold">{person.name}</span>
                      <span className="text-xs text-muted">{person.role.toLowerCase()}</span>
                    </span>
                    <span className="block text-muted">{parts.join(" · ") || "No open items"}</span>
                    <span className="block text-xs text-muted">Latest {dateTime.format(lastActivityAt)}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    {counts.fraudWatch ? <Badge tone="warning">Fraud watch</Badge> : null}
                    {isRepeatCase(counts) ? (
                      <Badge tone="warning">
                        Repeat: {counts.recentFlags} flagged in {REPEAT_FLAG_WINDOW_DAYS} days
                      </Badge>
                    ) : null}
                    {person.isBanned ? <Badge>Banned</Badge> : null}
                    {suspended ? <Badge tone="highlight">Suspended</Badge> : null}
                    <Badge tone="brand">Open case</Badge>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-6 text-xs leading-5 text-muted">
        The older single-type queues still work:{" "}
        <Link href="/admin/flags" className="text-ballpoint hover:underline">
          flagged messages
        </Link>
        ,{" "}
        <Link href="/admin/reports" className="text-ballpoint hover:underline">
          safety reports
        </Link>{" "}
        and{" "}
        <Link href="/admin/reviews" className="text-ballpoint hover:underline">
          low ratings
        </Link>
        .
      </p>
    </div>
  );
}
