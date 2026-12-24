import Link from "next/link";
import { canJoinNow, dayLabel, effectiveStatus, sortDashboard } from "@/lib/dashboard";
import { dhakaDateLabel, dhakaTimeLabel } from "@/lib/slots";
import { getMediaUrl } from "@/server/storage";
import { listDashboardBookings, type DashboardBookingRow } from "@/server/services/booking-service";
import { listBookingsAwaitingReview } from "@/server/services/review-queries";
import {
  getParentContact,
  listRecentNotesForStudent,
} from "@/server/services/session-note-service";
import { getPlatformSettings } from "@/server/settings-cache";
import { AccountCard, HelpCard, InviteCard } from "./DashboardCards";
import {
  EmptyRow,
  NextSession,
  Panel,
  PanelLink,
  SessionRow,
  TodoList,
  type SessionRowData,
  type TodoItem,
} from "./DashboardParts";

type User = Parameters<typeof AccountCard>[0]["user"] & { id: string };

const titleOf = (b: DashboardBookingRow) => b.cohort?.title ?? b.courseName;
const amountOf = (b: DashboardBookingRow) =>
  b.payment?.amountDue ?? b.sessionFee - b.discountAmount;

export async function StudentDashboard({ user, now }: { user: User; now: Date }) {
  const [bookings, awaitingReview, notes, parent, settings] = await Promise.all([
    listDashboardBookings(user.id, "student"),
    listBookingsAwaitingReview(user.id, { now }),
    listRecentNotesForStudent(user.id),
    getParentContact(user.id),
    getPlatformSettings(),
  ]);
  const { next, todo, upcoming, ended } = sortDashboard(bookings, "student", now);

  const toRow = (b: DashboardBookingRow): SessionRowData => ({
    id: b.id,
    href: `/bookings/${b.id}`,
    startAt: b.startAt,
    title: titleOf(b),
    detail: `${b.cohort ? "Group class · " : ""}${b.tutor.user.name}`,
    status: effectiveStatus(b, now),
    price: amountOf(b),
  });

  const items: TodoItem[] = [
    ...todo.map(({ kind, row }): TodoItem => {
      const who = `${titleOf(row)} with ${row.tutor.user.name}`;
      const base = { key: `${kind}-${row.id}`, kind, href: `/bookings/${row.id}` };
      if (kind === "pay") {
        return {
          ...base,
          title: `Pay ৳${amountOf(row)} to keep your time`,
          detail: row.holdExpiresAt ? `${who} · held until ${dhakaTimeLabel(row.holdExpiresAt)}` : who,
          action: "Pay",
          urgent: true,
        };
      }
      if (kind === "confirm") {
        return {
          ...base,
          title: "Did your session happen?",
          detail: `${who} · ${dhakaDateLabel(row.startAt)}`,
          action: "Confirm",
        };
      }
      return {
        ...base,
        title: "A problem is under review",
        detail: `${who} · ${dhakaDateLabel(row.startAt)}`,
        action: "Open",
      };
    }),
    ...awaitingReview.map((row): TodoItem => ({
      key: `rate-${row.id}`,
      kind: "rate",
      href: `/bookings/${row.id}#review`,
      title: `Rate ${row.tutor.user.name}`,
      detail: `${row.cohort?.title ?? row.courseName} · ${dhakaDateLabel(row.startAt)}`,
      action: "Rate",
    })),
  ];
  // A payment hold lasts minutes, so it goes above everything else.
  const todoFirst = items.some((item) => item.urgent);
  const todoList = items.length > 0 ? <TodoList items={items} /> : null;

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-6">
        {todoFirst ? todoList : null}
        {next ? (
          <NextSession
            session={{
              bookingId: next.id,
              href: `/bookings/${next.id}`,
              day: dayLabel(next.startAt, now),
              time: `${dhakaTimeLabel(next.startAt)} to ${dhakaTimeLabel(next.endAt)}`,
              title: titleOf(next),
              withName: next.tutor.user.name,
              photoUrl: getMediaUrl(next.tutor.user.avatarKey),
              status: next.status,
              hasLink: Boolean(next.meetLink),
              joinNow: Boolean(next.meetLink) && canJoinNow(next.startAt, next.endAt, now),
              inProgress: next.startAt <= now,
            }}
          />
        ) : upcoming.length === 0 ? (
          <Panel id="next-heading" title="Next session">
            <EmptyRow illustration>
              You have no upcoming sessions.{" "}
              <Link href="/search" className="font-semibold text-ballpoint">
                Find a tutor
              </Link>{" "}
              or{" "}
              <Link href="/classes" className="font-semibold text-ballpoint">
                join a group class
              </Link>
              .
            </EmptyRow>
          </Panel>
        ) : null}
        {todoFirst ? null : todoList}

        {upcoming.length > 0 ? (
          <Panel id="upcoming-heading" title="Coming up">
            <ul className="divide-y divide-rule">
              {upcoming.map((b) => (
                <SessionRow key={b.id} row={toRow(b)} />
              ))}
            </ul>
          </Panel>
        ) : null}

        <Panel
          id="notes-heading"
          title="Notes from your tutors"
          action={
            <PanelLink href="/account/parent">
              {parent?.confirmedAt
                ? "Parent gets a copy"
                : parent?.email
                  ? "Waiting for parent"
                  : "Share with a parent"}
            </PanelLink>
          }
        >
          {notes.length === 0 ? (
            <EmptyRow>
              After each session your tutor writes what you covered, homework and what&apos;s next.
              They&apos;ll show up here.
            </EmptyRow>
          ) : (
            <ul className="divide-y divide-rule">
              {notes.map((note) => (
                <li key={note.id}>
                  <Link
                    href={`/bookings/${note.booking.id}#notes`}
                    className="block px-4 py-3 transition-colors hover:bg-panel sm:px-5"
                  >
                    <p className="text-small text-muted">
                      {note.booking.courseName} · {note.booking.tutor.user.name.split(/\s+/)[0]} ·{" "}
                      {dhakaDateLabel(note.booking.startAt)}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-small">{note.topics}</p>
                    {note.homework ? (
                      <p className="mt-1 line-clamp-1 text-small">
                        <span className="font-semibold">Homework:</span> {note.homework}
                      </p>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel id="past-heading" title="Past sessions">
          {ended.length === 0 ? (
            <EmptyRow>Your completed and cancelled sessions will appear here.</EmptyRow>
          ) : (
            <ul className="divide-y divide-rule">
              {ended.slice(0, 8).map((b) => (
                <SessionRow key={b.id} row={toRow(b)} />
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="space-y-6">
        {settings.referralsOn &&
        (settings.referralFriendDiscount > 0 || settings.referralReward > 0) ? (
          <InviteCard
            friendDiscount={settings.referralFriendDiscount}
            reward={settings.referralReward}
          />
        ) : null}
        <AccountCard user={user} />
        <HelpCard />
      </div>
    </div>
  );
}
