import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminUserActions } from "@/components/admin/AdminUserActions";
import { strikeTypeLabels } from "@/config/reviews";
import { getCurrentUser } from "@/lib/current-user";
import { getAdminUserDetail } from "@/server/services/moderation-queries";

export const metadata: Metadata = {
  title: "Admin account",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function AdminUserDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const admin = await getCurrentUser();
  if (!admin) redirect(`/login?callbackUrl=/admin/users/${params.id}`);
  if (admin.role !== "ADMIN") notFound();

  const user = await getAdminUserDetail(params.id);
  if (!user) notFound();

  const suspendedActive =
    Boolean(user.suspendedUntil) &&
    (user.suspendedUntil?.getTime() ?? 0) > Date.now();

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            {user.name}
          </h1>
          <p className="mt-1 break-all text-sm text-muted">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/users"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            All accounts
          </Link>
          <Link
            href="/admin/reviews"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Reviews &amp; warnings
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <section className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Account</h2>
              <span
                className={
                  user.isBanned
                    ? "pill bg-danger-soft text-danger"
                    : suspendedActive
                      ? "pill bg-accent-soft text-accent"
                      : "pill bg-brand-soft text-brand-dark"
                }
              >
                {user.isBanned
                  ? "banned"
                  : suspendedActive
                    ? "suspended"
                    : "active"}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Role</dt>
                <dd className="font-medium">{user.role.toLowerCase()}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Joined</dt>
                <dd className="font-medium">{dateTime.format(user.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Email verified</dt>
                <dd className="font-medium">
                  {user.emailVerifiedAt
                    ? dateTime.format(user.emailVerifiedAt)
                    : "not yet"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Phone</dt>
                <dd className="font-medium">{user.phone || "not added"}</dd>
              </div>
              {user.suspendedUntil ? (
                <div>
                  <dt className="text-xs text-muted">Suspended until</dt>
                  <dd className="font-medium">
                    {dateTime.format(user.suspendedUntil)}
                  </dd>
                </div>
              ) : null}
            </dl>

            {user.bannedReason ? (
              <p className="mt-3 rounded-xl border border-danger/20 bg-danger-soft/50 px-3 py-2 text-sm leading-6">
                <strong>Ban reason:</strong> {user.bannedReason}
              </p>
            ) : null}
            {user.suspensionReason ? (
              <p className="mt-2 rounded-xl border border-accent/30 bg-accent-soft px-3 py-2 text-sm leading-6">
                <strong>Suspension reason:</strong> {user.suspensionReason}
              </p>
            ) : null}
          </section>

          {user.tutorProfile ? (
            <section className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">Tutor profile</h2>
                <Link
                  href={`/tutors/${user.tutorProfile.slug}`}
                  className="text-sm font-semibold text-brand hover:text-brand-dark"
                >
                  Public profile
                </Link>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">Status</dt>
                  <dd className="font-medium">
                    {user.tutorProfile.status.toLowerCase()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Rating</dt>
                  <dd className="font-medium">
                    {user.tutorProfile.ratingCount > 0
                      ? `${user.tutorProfile.ratingAvg.toFixed(1)} / 5 (${user.tutorProfile.ratingCount})`
                      : "no reviews"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Completed</dt>
                  <dd className="font-medium">
                    {user.tutorProfile.sessionsCompleted}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Cancelled</dt>
                  <dd className="font-medium">
                    {user.tutorProfile.sessionsCancelled}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">No-shows</dt>
                  <dd className="font-medium">
                    {user.tutorProfile.noShowCount}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted">
                {user.tutorProfile.bio}
              </p>
            </section>
          ) : null}

          <section className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Strike history</h2>
              <span className="pill bg-cream text-muted">
                {user._count.strikes} total
              </span>
            </div>
            {user.strikes.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No strikes on this account.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {user.strikes.map((strike) => (
                  <li
                    key={strike.id}
                    className="rounded-xl border border-line bg-cream/60 px-3 py-2.5 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {strikeTypeLabels[
                          strike.type as keyof typeof strikeTypeLabels
                        ] ?? strike.type}
                      </span>
                      <span
                        className={
                          strike.isActive
                            ? "pill bg-danger-soft text-danger"
                            : "pill bg-cream text-muted"
                        }
                      >
                        {strike.isActive ? "active" : "inactive"}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words leading-6">
                      {strike.reason}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {dateTime.format(strike.createdAt)}
                      {strike.booking ? ` \u00b7 ${strike.booking.code}` : ""}
                      {strike.expiresAt
                        ? ` \u00b7 expires ${dateTime.format(strike.expiresAt)}`
                        : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {user.bookingsAsStudent.length > 0 ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Recent bookings as student</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {user.bookingsAsStudent.map((booking) => (
                  <li
                    key={booking.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
                  >
                    <span>
                      <Link
                        href={`/admin/bookings/${booking.id}`}
                        className="font-semibold text-brand hover:text-brand-dark"
                      >
                        {booking.code}
                      </Link>{" "}
                      <span className="text-muted">
                        {booking.courseName} with {booking.tutor.user.name}
                      </span>
                    </span>
                    <span className="text-xs text-muted">
                      {booking.status.replaceAll("_", " ").toLowerCase()} &middot;{" "}
                      {dateTime.format(booking.startAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {user.reviewsGiven.length > 0 ? (
            <section className="card p-5">
              <h2 className="text-base font-bold">Reviews given</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {user.reviewsGiven.map((review) => (
                  <li
                    key={review.id}
                    className="rounded-xl border border-line px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {review.rating} / 5 for {review.tutor.user.name}
                      </span>
                      <span className="text-xs text-muted">
                        {review.isHidden ? "hidden" : "visible"} &middot;{" "}
                        {dateTime.format(review.createdAt)}
                      </span>
                    </div>
                    {review.comment ? (
                      <p className="mt-1 whitespace-pre-wrap break-words leading-6 text-muted">
                        {review.comment}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="space-y-4">
          {user.role === "ADMIN" ? (
            <div className="card p-5 text-sm leading-6 text-muted">
              Admin accounts are managed outside this page, so they cannot be
              warned, suspended, or banned here.
            </div>
          ) : (
            <AdminUserActions
              userId={user.id}
              name={user.name}
              hasTutorProfile={Boolean(user.tutorProfile)}
              isBanned={user.isBanned}
              suspendedUntilIso={
                suspendedActive && user.suspendedUntil
                  ? user.suspendedUntil.toISOString()
                  : null
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
