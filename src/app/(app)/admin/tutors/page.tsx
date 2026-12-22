/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { Badge } from "@/components/kit/Badge";
import { EmptyState } from "@/components/kit/EmptyState";
import { cx } from "@/components/kit/cx";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { TUTOR_VIEWS, parseTutorView, type TutorView } from "@/lib/people";
import { getMediaUrl } from "@/server/storage";
import { listTutorsForAdmin } from "@/server/services/people-queries";

export const metadata: Metadata = {
  title: "Tutors",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function hrefFor(view: TutorView, q: string): string {
  const params = new URLSearchParams();
  if (view !== "waiting") params.set("view", view);
  if (q) params.set("q", q);
  const query = params.toString();
  return query ? `/admin/tutors?${query}` : "/admin/tutors";
}

export default async function AdminTutorsPage(props: {
  searchParams: Promise<{ view?: string; q?: string; approved?: string; rejected?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/tutors");
  if (!adminCan(user, "tutors.review")) notFound();

  const view = parseTutorView(searchParams.view);
  const q = (searchParams.q ?? "").trim().slice(0, 100);
  const { rows, counts } = await listTutorsForAdmin(view, q);

  return (
    <div>
      <AdminPageHeader
        title="Tutors"
        description="Review new profiles with the checklist, and open any tutor for their sessions, earnings, strikes and notes."
      />

      {searchParams.approved === "1" ? (
        <div className="success-box mt-5">Approved. We emailed the tutor the good news.</div>
      ) : null}
      {searchParams.rejected === "1" ? (
        <div className="success-box mt-5">Note sent. The tutor can fix it and submit again.</div>
      ) : null}

      <nav aria-label="Tutor views" className="mt-5 flex flex-wrap gap-2">
        {(Object.keys(TUTOR_VIEWS) as TutorView[]).map((key) => (
          <Link
            key={key}
            href={hrefFor(key, q)}
            aria-current={view === key ? "page" : undefined}
            className={cx(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold",
              view === key
                ? "border-ballpoint bg-ballpoint text-white"
                : "border-rule bg-paper text-ink hover:border-ballpoint",
            )}
          >
            {TUTOR_VIEWS[key].label}
            <span className={cx("text-xs", view === key ? "text-white/80" : "text-muted")}>{counts[key]}</span>
          </Link>
        ))}
      </nav>

      <form action="/admin/tutors" className="mt-4 flex gap-2">
        {view !== "waiting" ? <input type="hidden" name="view" value={view} /> : null}
        <label htmlFor="tutor-search" className="sr-only">
          Search tutors
        </label>
        <input
          id="tutor-search"
          name="q"
          type="search"
          className="input"
          defaultValue={q}
          placeholder="Name, email or university"
        />
        <button type="submit" className="btn-primary min-h-11 px-4">
          Search
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState title={view === "waiting" ? "Nobody is waiting" : "No tutors here"} className="mt-5">
          {view === "waiting"
            ? "Submitted profiles show up here, oldest first."
            : q
              ? "Try another name or clear the search."
              : "Nothing in this view yet."}
        </EmptyState>
      ) : (
        <ul className="mt-5 divide-y divide-rule overflow-hidden rounded-card border border-rule bg-paper">
          {rows.map((t) => {
            const photo = getMediaUrl(t.user.avatarKey);
            return (
              <li key={t.id}>
                <Link
                  href={`/admin/tutors/${t.id}`}
                  className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-3 px-4 py-3 hover:bg-panel sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:gap-4"
                >
                  {photo ? (
                    <img src={photo} alt="" className="size-12 rounded-full border border-rule object-cover" />
                  ) : (
                    <span className="flex size-12 items-center justify-center rounded-full border border-dashed border-rule bg-panel text-[10px] text-muted">
                      No photo
                    </span>
                  )}
                  <span className="min-w-0 text-sm">
                    <span className="block truncate font-semibold">{t.user.name}</span>
                    <span className="block truncate text-muted">
                      {[t.user.department, t.user.university].filter(Boolean).join(" · ") || t.user.email}
                    </span>
                    <span className="block text-xs text-muted">
                      {view === "waiting" ? "Submitted " : "Updated "}
                      {dateTime.format(view === "waiting" ? (t.edits[0]?.createdAt ?? t.updatedAt) : t.updatedAt)} · {t._count.courses} course{t._count.courses === 1 ? "" : "s"} · ৳
                      {t.hourlyRate}/hr
                    </span>
                  </span>
                  <span className="col-start-2 flex flex-wrap items-center gap-2 sm:col-start-auto sm:justify-end">
                    {t.ratingCount > 0 ? (
                      <span className="text-sm font-semibold">
                        {t.ratingAvg.toFixed(1)} ★ <span className="font-normal text-muted">({t.ratingCount})</span>
                      </span>
                    ) : null}
                    {t.sessionsCompleted > 0 ? (
                      <span className="text-xs text-muted">{t.sessionsCompleted} taught</span>
                    ) : null}
                    {t.user._count.strikes > 0 ? (
                      <Badge tone="warning">
                        {t.user._count.strikes} strike{t.user._count.strikes === 1 ? "" : "s"}
                      </Badge>
                    ) : null}
                    {t.user.fraudWatchAt ? <Badge tone="warning">Fraud watch</Badge> : null}
                    {t.status === "APPROVED" && t.edits.length === 0 && t.changeRequests.length > 0 ? (
                      <Badge tone="warning">Changes asked</Badge>
                    ) : null}
                    {t.status === "APPROVED" && t.edits.length > 0 ? (
                      <Badge tone="highlight">Profile changes</Badge>
                    ) : view === "waiting" ? (
                      <Badge tone="brand">New tutor</Badge>
                    ) : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
