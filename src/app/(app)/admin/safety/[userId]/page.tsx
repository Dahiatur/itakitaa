import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminChatTranscript } from "@/components/admin/AdminChatTranscript";
import { AdminFlagActions } from "@/components/admin/AdminFlagActions";
import { AdminReasonAction } from "@/components/admin/AdminReasonAction";
import { AdminReportActions } from "@/components/admin/AdminReportActions";
import { AdminReviewActions } from "@/components/admin/AdminReviewActions";
import { AdminUserActions } from "@/components/admin/AdminUserActions";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { Badge } from "@/components/kit/Badge";
import { EmptyState } from "@/components/kit/EmptyState";
import { cx } from "@/components/kit/cx";
import { chatReportCategoryLabels } from "@/config/chat";
import { strikeTypeLabels, type StrikeTypeValue } from "@/config/reviews";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import {
  FLAG_TYPE_LABEL,
  REPEAT_FLAG_THRESHOLD,
  REPEAT_FLAG_WINDOW_DAYS,
} from "@/lib/flags";
import { getAdminChatData } from "@/server/services/chat-service";
import { getSafetyCase } from "@/server/services/people-queries";

export const metadata: Metadata = {
  title: "Safety case",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const FLAG_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(FLAG_TYPE_LABEL).map(([type, label]) => [
    type,
    label.charAt(0).toUpperCase() + label.slice(1),
  ]),
);

export default async function AdminSafetyCasePage(props: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ booking?: string }>;
}) {
  const { userId } = await props.params;
  const { booking: bookingParam } = await props.searchParams;
  const admin = await getCurrentUser();
  if (!admin) redirect(`/login?callbackUrl=/admin/safety/${userId}`);
  if (!adminCan(admin, "safety.manage")) notFound();

  const now = new Date();
  const safetyCase = await getSafetyCase(userId, { now });
  if (!safetyCase) notFound();
  const { user, lowRatings, recentFlags, bookingIds } = safetyCase;

  const chatBookingId =
    bookingParam && bookingIds.includes(bookingParam) ? bookingParam : (bookingIds[0] ?? null);
  const chat = chatBookingId ? await getAdminChatData(chatBookingId) : null;
  const bookingCodes = new Map<string, string>();
  for (const f of user.flags) if (f.booking) bookingCodes.set(f.booking.id, f.booking.code);
  for (const r of user.reportsAgainst) bookingCodes.set(r.booking.id, r.booking.code);

  const suspendedActive = Boolean(user.suspendedUntil && user.suspendedUntil > now);
  const openCount = user.flags.length + user.reportsAgainst.length + lowRatings.length;

  return (
    <div className="mx-auto max-w-6xl">
      <AdminPageHeader
        eyebrow="Safety case"
        title={user.name}
        description={
          <>
            {user.role.toLowerCase()} · {user.email}
            {user.phone ? ` · ${user.phone}` : ""}
          </>
        }
        actions={
          <>
            <Link href={`/admin/users/${user.id}`} className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Account and timeline
            </Link>
            {user.tutorProfile ? (
              <Link href={`/admin/tutors/${user.tutorProfile.id}`} className="btn-secondary min-h-10 px-3 py-2 text-sm">
                Tutor page
              </Link>
            ) : null}
            <Link href="/admin/safety" className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Safety inbox
            </Link>
          </>
        }
      />

      <div className="mt-4 flex flex-wrap gap-1.5">
        {user.fraudWatchAt ? <Badge tone="warning">Fraud watch</Badge> : null}
        {recentFlags >= REPEAT_FLAG_THRESHOLD ? (
          <Badge tone="warning">
            Repeat: {recentFlags} flagged messages in {REPEAT_FLAG_WINDOW_DAYS} days
          </Badge>
        ) : null}
        {user.isBanned ? <Badge>Banned</Badge> : null}
        {suspendedActive ? <Badge tone="highlight">Suspended</Badge> : null}
        {user.strikes.length > 0 ? (
          <Badge tone="warning">
            {user.strikes.length} active strike{user.strikes.length === 1 ? "" : "s"}
          </Badge>
        ) : null}
      </div>
      {user.fraudWatchAt ? (
        <p role="note" className="mt-3 rounded-xl bg-margin-soft px-4 py-3 text-sm text-margin-text">
          On fraud watch since {dateTime.format(user.fraudWatchAt)}: {user.fraudWatchReason}
        </p>
      ) : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          {openCount === 0 ? (
            <EmptyState title="Nothing open for this person">
              Their earlier flags and reports are on the account timeline.
            </EmptyState>
          ) : null}

          {user.reportsAgainst.map((report) => (
            <article key={report.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Badge tone="warning">Report: {chatReportCategoryLabels[report.category]}</Badge>
                  <p className="mt-2 text-sm">
                    By{" "}
                    <Link href={`/admin/users/${report.reporter.id}`} className="font-semibold hover:underline">
                      {report.reporter.name}
                    </Link>{" "}
                    <span className="text-muted">· {dateTime.format(report.createdAt)}</span>
                  </p>
                </div>
                <ChatLink userId={user.id} bookingId={report.booking.id} code={report.booking.code} active={chatBookingId} />
              </div>
              {report.details ? (
                <p className="mt-2 whitespace-pre-wrap wrap-break-word rounded-xl bg-panel px-3 py-2 text-sm leading-6">
                  {report.details}
                </p>
              ) : null}
              <AdminReportActions
                reportId={report.id}
                reportedUserId={user.id}
                reportedUserName={user.name}
                reportedUserIsAdmin={user.role === "ADMIN"}
              />
            </article>
          ))}

          {user.flags.map((flag) => (
            <article key={flag.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Badge tone="warning">Flagged: {FLAG_LABEL[flag.type] ?? flag.type}</Badge>
                  <p className="mt-2 text-xs text-muted">
                    Matched <code className="rounded-sm bg-margin-soft px-1 font-mono text-margin-text">{flag.matchedText ?? flag.type}</code>{" "}
                    · {dateTime.format(flag.createdAt)}
                  </p>
                </div>
                {flag.booking ? (
                  <ChatLink userId={user.id} bookingId={flag.booking.id} code={flag.booking.code} active={chatBookingId} />
                ) : null}
              </div>
              {flag.message ? (
                <p className="mt-2 whitespace-pre-wrap wrap-break-word rounded-xl bg-panel px-3 py-2 text-sm leading-6">
                  {flag.message.content}
                </p>
              ) : null}
              <AdminFlagActions flagId={flag.id} />
            </article>
          ))}

          {lowRatings.map((review) => (
            <article key={review.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Badge tone="highlight">Low rating: {review.rating} / 5</Badge>
                  <p className="mt-2 text-sm">
                    From {review.student.name} <span className="text-muted">· {dateTime.format(review.createdAt)}</span>
                  </p>
                </div>
                <Link href={`/admin/bookings/${review.booking.id}`} className="text-sm font-semibold text-ballpoint hover:underline">
                  {review.booking.code}
                </Link>
              </div>
              {review.comment ? (
                <p className="mt-2 whitespace-pre-wrap wrap-break-word rounded-xl bg-panel px-3 py-2 text-sm leading-6">
                  {review.comment}
                </p>
              ) : (
                <p className="mt-2 text-sm text-muted">No written note.</p>
              )}
              <div className="mt-3">
                <AdminReviewActions reviewId={review.id} isHidden={false} />
              </div>
            </article>
          ))}

          {user.strikes.length > 0 ? (
            <section className="card p-4">
              <h2 className="text-sm font-bold">Active strikes</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {user.strikes.map((s) => (
                  <li key={s.id}>
                    <span className="font-semibold">{strikeTypeLabels[s.type as StrikeTypeValue] ?? s.type}</span>{" "}
                    <span className="text-muted">
                      · {s.reason} · {dateTime.format(s.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {user.role !== "ADMIN" ? (
            <div className="card p-5">
              {user.fraudWatchAt ? (
                <AdminReasonAction
                  title="Clear fraud watch"
                  description="Takes the account off the watch list. The history stays."
                  url={`/api/admin/users/${user.id}/fraud-watch`}
                  extra={{ on: false }}
                  buttonLabel="Clear watch"
                  placeholder="Checked every chat, nothing points to fraud."
                />
              ) : (
                <AdminReasonAction
                  title="Put on fraud watch"
                  description="Marks the account for the whole team and keeps it at the top of this inbox. Blocks nothing by itself."
                  url={`/api/admin/users/${user.id}/fraud-watch`}
                  extra={{ on: true }}
                  buttonLabel="Raise watch"
                  placeholder="Keeps sharing a personal bKash number in chats."
                  tone="danger"
                />
              )}
            </div>
          ) : null}

          {user.role === "ADMIN" ? (
            <div className="card p-5 text-sm text-muted">Admin accounts can&apos;t be warned, suspended or banned here.</div>
          ) : (
            <AdminUserActions
              userId={user.id}
              name={user.name}
              hasTutorProfile={Boolean(user.tutorProfile)}
              isBanned={user.isBanned}
              suspendedUntilIso={suspendedActive && user.suspendedUntil ? user.suspendedUntil.toISOString() : null}
            />
          )}
        </div>

        <div className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:order-last lg:self-start">
          {chat && chatBookingId ? (
            <div>
              {bookingIds.length > 1 ? (
                <nav aria-label="Chats in this case" className="mb-2 flex flex-wrap gap-1.5">
                  {bookingIds.map((id) => (
                    <Link
                      key={id}
                      href={`/admin/safety/${user.id}?booking=${id}`}
                      aria-current={id === chatBookingId ? "page" : undefined}
                      className={cx(
                        "rounded-full border px-2.5 py-1 text-xs font-semibold",
                        id === chatBookingId ? "border-ballpoint bg-ballpoint text-white" : "border-rule bg-paper",
                      )}
                    >
                      {bookingCodes.get(id) ?? id}
                    </Link>
                  ))}
                </nav>
              ) : null}
              <div className="max-h-[calc(100vh-8rem)] overflow-y-auto rounded-card">
                <AdminChatTranscript messages={chat.messages} reports={chat.reports} />
              </div>
            </div>
          ) : (
            <div className="card p-5 text-sm text-muted">No chat linked to the open items.</div>
          )}

        </div>
      </div>
    </div>
  );
}

function ChatLink(props: { userId: string; bookingId: string; code: string; active: string | null }) {
  const isActive = props.active === props.bookingId;
  return (
    <Link
      href={`/admin/safety/${props.userId}?booking=${props.bookingId}`}
      className={cx("text-sm font-semibold hover:underline", isActive ? "text-ink" : "text-ballpoint")}
    >
      {isActive ? `Chat ${props.code} shown` : `Show chat ${props.code}`}
    </Link>
  );
}
