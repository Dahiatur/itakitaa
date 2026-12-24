import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminNotes } from "@/components/admin/AdminNotes";
import { AdminReasonAction } from "@/components/admin/AdminReasonAction";
import { AdminResendVerification } from "@/components/admin/AdminResendVerification";
import { AdminUserActions } from "@/components/admin/AdminUserActions";
import { AdminTwoFactorReset } from "@/components/admin/security/SecurityActions";
import { UserTimeline } from "@/components/admin/UserTimeline";
import { Avatar } from "@/components/kit";
import { chatReportCategoryLabels } from "@/config/chat";
import { strikeTypeLabels } from "@/config/reviews";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { getAdminUserDetail } from "@/server/services/moderation-queries";
import { getUserTimeline, listAdminNotes } from "@/server/services/people-queries";
import { getMediaUrl } from "@/server/storage";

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

function isSuspensionActive(until: Date | null): boolean {
  return Boolean(until) && (until?.getTime() ?? 0) > Date.now();
}

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const admin = await getCurrentUser();
  if (!admin) redirect(`/login?callbackUrl=/admin/users/${id}`);
  if (!adminCan(admin, "users.manage")) notFound();

  const [user, timeline, notes] = await Promise.all([
    getAdminUserDetail(id),
    getUserTimeline(id),
    listAdminNotes(id),
  ]);
  if (!user) notFound();

  const suspendedActive = isSuspensionActive(user.suspendedUntil);

  return (
    <div>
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
          <Link
            href={`/admin/audit?entityType=User&entityId=${user.id}`}
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Audit trail
          </Link>
        </div>
      </div>

      {user.fraudWatchAt ? (
        <p role="note" className="mt-5 rounded-xl bg-margin-soft px-4 py-3 text-sm text-margin-text">
          <strong>On fraud watch</strong> since {dateTime.format(user.fraudWatchAt)}: {user.fraudWatchReason}
        </p>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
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
            <Avatar
              name={user.name}
              photoUrl={getMediaUrl(user.avatarKey)}
              className="mt-3 size-16 rounded-full border border-rule text-title"
            />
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
                <dd className="font-medium">
                  {user.phone || "not added"}
                  {user.phone ? (
                    <span className="text-xs font-normal text-muted">
                      {" "}
                      · {user.phoneVerifiedAt ? `verified ${dateTime.format(user.phoneVerifiedAt)}` : "not verified"}
                    </span>
                  ) : null}
                </dd>
              </div>
              {user.university ? (
                <div>
                  <dt className="text-xs text-muted">University</dt>
                  <dd className="font-medium">{user.university}</dd>
                </div>
              ) : null}
              {user.department ? (
                <div>
                  <dt className="text-xs text-muted">Department</dt>
                  <dd className="font-medium">
                    {user.department}
                    {user.year ? `, year ${user.year}` : ""}
                  </dd>
                </div>
              ) : null}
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

          <UserTimeline events={timeline} />

          {user.tutorProfile ? (
            <section className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold">Tutor profile</h2>
                <Link
                  href={`/admin/tutors/${user.tutorProfile.id}`}
                  className="text-sm font-semibold text-brand hover:text-brand-dark"
                >
                  Tutor review page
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

              {user.tutorProfile.bookings.length > 0 ? (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold">Recent bookings as tutor</h3>
                  <ul className="mt-2 space-y-2 text-sm">
                    {user.tutorProfile.bookings.map((booking) => (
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
                            {booking.courseName} with {booking.student.name}
                          </span>
                        </span>
                        <span className="text-xs text-muted">
                          {booking.status.replaceAll("_", " ").toLowerCase()} ·{" "}
                          {dateTime.format(booking.startAt)}
                          {booking.payment
                            ? ` · payment ${booking.payment.status.toLowerCase()}`
                            : ""}
                          {booking.payout
                            ? ` · payout ${booking.payout.status.toLowerCase()}`
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {user.tutorProfile.payouts.length > 0 ? (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold">Recent payouts</h3>
                  <ul className="mt-2 space-y-2 text-sm">
                    {user.tutorProfile.payouts.map((payout) => (
                      <li
                        key={payout.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
                      >
                        <span>
                          ৳{payout.amount}{" "}
                          <span className="text-muted">
                            {payout.booking.code}
                          </span>
                        </span>
                        <span className="text-xs text-muted">
                          {payout.status.toLowerCase()} ·{" "}
                          {payout.paidAt
                            ? dateTime.format(payout.paidAt)
                            : dateTime.format(payout.createdAt)}
                          {payout.trxId ? ` · ${payout.trxId}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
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
                    <p className="mt-1 whitespace-pre-wrap wrap-break-word leading-6">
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
                      {booking.payment
                        ? ` · payment ${booking.payment.status.toLowerCase()} ৳${booking.payment.amountDue}`
                        : ""}
                      {booking.dispute
                        ? ` · dispute ${booking.dispute.status.toLowerCase()}`
                        : ""}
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
                      <p className="mt-1 whitespace-pre-wrap wrap-break-word leading-6 text-muted">
                        {review.comment}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Reports</h2>
              <span className="pill bg-cream text-muted">
                {user._count.reportsMade} made · {user._count.reportsAgainst}{" "}
                against
              </span>
            </div>
            {user.reportsMade.length === 0 && user.reportsAgainst.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No reports on this account.</p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 wrap-anywhere lg:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Reports made
                  </h3>
                  {user.reportsMade.length === 0 ? (
                    <p className="mt-1 text-sm text-muted">None.</p>
                  ) : (
                    <ul className="mt-1 space-y-2">
                      {user.reportsMade.map((report) => (
                        <li
                          key={report.id}
                          className="rounded-xl border border-line px-3 py-2 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold">
                              {chatReportCategoryLabels[report.category]}
                            </span>
                            <span className="pill bg-cream text-muted">
                              {report.status.toLowerCase()}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted">
                            {report.booking.code} · against{" "}
                            {report.reportedUser.name} ·{" "}
                            {dateTime.format(report.createdAt)}
                          </p>
                          {report.details ? (
                            <p className="mt-1 whitespace-pre-wrap wrap-break-word text-xs leading-5 text-muted">
                              {report.details}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Reports against
                  </h3>
                  {user.reportsAgainst.length === 0 ? (
                    <p className="mt-1 text-sm text-muted">None.</p>
                  ) : (
                    <ul className="mt-1 space-y-2">
                      {user.reportsAgainst.map((report) => (
                        <li
                          key={report.id}
                          className="rounded-xl border border-line px-3 py-2 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold">
                              {chatReportCategoryLabels[report.category]}
                            </span>
                            <span className="pill bg-cream text-muted">
                              {report.status.toLowerCase()}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted">
                            {report.booking.code} · by {report.reporter.name} ·{" "}
                            {dateTime.format(report.createdAt)}
                          </p>
                          {report.details ? (
                            <p className="mt-1 whitespace-pre-wrap wrap-break-word text-xs leading-5 text-muted">
                              {report.details}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Flagged messages</h2>
              <span className="pill bg-cream text-muted">
                {user._count.flags} total
              </span>
            </div>
            {user.flags.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                No keyword flags from this account.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {user.flags.map((flag) => (
                  <li
                    key={flag.id}
                    className="rounded-xl border border-line px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {flag.type.replaceAll("_", " ").toLowerCase()}
                      </span>
                      <span className="pill bg-cream text-muted">
                        {flag.status.toLowerCase()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {flag.booking?.code ?? "No booking"} ·{" "}
                      {dateTime.format(flag.createdAt)}
                      {flag.matchedText ? ` · ${flag.matchedText}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

        </div>

        <div className="space-y-4">
          <AdminNotes
            userId={user.id}
            notes={notes.map((n) => ({
              id: n.id,
              body: n.body,
              createdAtIso: n.createdAt.toISOString(),
              authorName: n.author?.name ?? null,
            }))}
          />

          <div className="card space-y-4 p-5">
            <h2 className="text-base font-bold">Account help</h2>
            {!user.emailVerifiedAt ? <AdminResendVerification userId={user.id} /> : null}
            {user.role === "ADMIN" && user.totpEnabledAt && user.id !== admin.id && adminCan(admin, "security.manage") ? (
              <AdminTwoFactorReset userId={user.id} name={user.name} />
            ) : null}
            {user.phoneVerifiedAt ? (
              <AdminReasonAction
                title="Reset phone verification"
                description="They will be asked to confirm their number again with a new code."
                url={`/api/admin/users/${user.id}/phone-reset`}
                buttonLabel="Reset phone"
                placeholder="Changed SIM, the old number is no longer theirs."
              />
            ) : (
              <p className="text-xs text-muted">Phone not verified yet, so there is nothing to reset.</p>
            )}
            {user.role !== "ADMIN" ? (
              user.fraudWatchAt ? (
                <AdminReasonAction
                  title="Clear fraud watch"
                  description="Takes the account off the watch list. The history stays in the timeline."
                  url={`/api/admin/users/${user.id}/fraud-watch`}
                  extra={{ on: false }}
                  buttonLabel="Clear watch"
                  placeholder="Checked the chats, the numbers were the student's own course codes."
                />
              ) : (
                <AdminReasonAction
                  title="Put on fraud watch"
                  description="Marks the account for the team and moves it to the top of the safety inbox. Blocks nothing by itself."
                  url={`/api/admin/users/${user.id}/fraud-watch`}
                  extra={{ on: true }}
                  buttonLabel="Raise watch"
                  placeholder="Asked two students to pay by bKash outside the platform."
                  tone="danger"
                />
              )
            ) : null}
            <Link href={`/admin/safety/${user.id}`} className="block text-sm font-semibold text-ballpoint hover:underline">
              Open safety case
            </Link>
          </div>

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
