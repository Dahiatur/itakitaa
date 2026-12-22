import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CaretRight, Star } from "@phosphor-icons/react/dist/ssr";
import { getCurrentUser } from "@/lib/current-user";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import { SignOutButton } from "@/components/layout/SignOutButton";
import {
  Avatar,
  Badge,
  ButtonLink,
  Price,
  Illustration,
} from "@/components/kit";
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_TONE,
  effectiveStatus,
  splitStudentBookings,
  type DashboardBookingStatus,
} from "@/lib/dashboard";
import { dhakaDateLabel, dhakaTimeLabel } from "@/lib/slots";
import {
  listStudentBookings,
  listTutorBookings,
} from "@/server/services/booking-service";
import {
  getTutorRatingSummary,
  listBookingsAwaitingReview,
  type AwaitingReviewRow,
  type TutorRatingSummary,
} from "@/server/services/review-queries";
import { shouldShowRating } from "@/lib/format";
import {
  getParentContact,
  listNotesDueForTutor,
  listRecentNotesForStudent,
} from "@/server/services/session-note-service";
import { getPlatformSettings } from "@/server/settings-cache";
import { prisma } from "@/lib/db";
import {
  getTutorPayoutSummary,
  type TutorPayoutSummary,
} from "@/server/services/payout-queries";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const dayNumber = new Intl.DateTimeFormat("en-BD", {
  day: "numeric",
  timeZone: "Asia/Dhaka",
});
const monthShort = new Intl.DateTimeFormat("en-BD", {
  month: "short",
  timeZone: "Asia/Dhaka",
});

type ListRow = {
  id: string;
  status: string;
  startAt: Date;
  courseName: string;
  sessionFee: number;
  cohort: { title: string } | null;
  withName: string;
};

function StatusBadge({ status }: { status: string }) {
  const key = status as DashboardBookingStatus;
  return (
    <Badge
      tone={BOOKING_STATUS_TONE[key] ?? "neutral"}
      className="whitespace-nowrap"
    >
      {BOOKING_STATUS_LABEL[key] ?? status}
    </Badge>
  );
}

/** A plain card with a header row, used for every block on the page. */
function Panel({
  title,
  action,
  children,
  id,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  id: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className="min-w-0 overflow-hidden rounded-card border border-rule bg-paper"
    >
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-rule px-4 sm:px-5">
        <h2
          id={id}
          className="font-sans text-body font-semibold tracking-normal"
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** One booking as a list row: date, what, who, status, price. */
function BookingRow({ booking }: { booking: ListRow }) {
  return (
    <li>
      <Link
        href={`/bookings/${booking.id}`}
        className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-panel sm:px-5"
      >
        <span className="flex w-10 shrink-0 flex-col items-center text-center">
          <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-muted">
            {monthShort.format(booking.startAt)}
          </span>
          <span className="font-display text-[1.25rem] font-bold leading-none">
            {dayNumber.format(booking.startAt)}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">
            {booking.cohort ? booking.cohort.title : booking.courseName}
          </span>
          <span className="block truncate text-small text-muted">
            {booking.cohort ? "Group class · " : ""}
            {booking.withName} · {dhakaTimeLabel(booking.startAt)}
          </span>
        </span>
        <span className="hidden sm:block">
          <StatusBadge status={booking.status} />
        </span>
        <span className="flex flex-col items-end gap-1">
          <Price amount={booking.sessionFee} className="text-small" />
          <span className="sm:hidden">
            <StatusBadge status={booking.status} />
          </span>
        </span>
        <CaretRight
          aria-hidden
          className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
        />
      </Link>
    </li>
  );
}

function EmptyRow({
  children,
  illustration = false,
}: {
  children: ReactNode;
  illustration?: boolean;
}) {
  return (
    <div className="px-4 py-8 text-center text-small text-muted sm:px-5">
      {illustration ? (
        <Illustration name="empty-notebook" className="mx-auto mb-3 w-28" />
      ) : null}
      <p>{children}</p>
    </div>
  );
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/dashboard");

  if (!user.emailVerifiedAt) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="rounded-card border border-rule p-6 sm:p-8">
          <Badge tone="highlight">One more step</Badge>
          <h1 className="mt-3 text-[1.75rem] font-bold">
            Verify your email, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            We&apos;ve sent a verification link to <strong>{user.email}</strong>
            . If you can&apos;t find it, please check your spam folder.
          </p>
          <div className="mt-5">
            <ResendVerificationForm defaultEmail={user.email} lockedEmail />
          </div>
          <div className="mt-6 border-t border-rule pt-5">
            <SignOutButton />
          </div>
        </div>
      </div>
    );
  }

  const now = new Date();
  const firstName = user.name.split(" ")[0];
  const studentRows =
    user.role === "STUDENT"
      ? await listStudentBookings(user.id, undefined, 20)
      : [];
  const awaitingReview =
    user.role === "STUDENT"
      ? await listBookingsAwaitingReview(user.id, { now })
      : [];
  const tutorBookings =
    user.role === "TUTOR" ? await listTutorBookings(user.id, undefined, 8) : [];
  const tutorRating =
    user.role === "TUTOR" ? await getTutorRatingSummary(user.id) : null;
  const tutorProfile =
    user.role === "TUTOR"
      ? await prisma.tutorProfile.findUnique({ where: { userId: user.id }, select: { id: true } })
      : null;
  const payoutSummary = tutorProfile ? await getTutorPayoutSummary(tutorProfile.id, { now }) : null;
  const { upcoming, past } = splitStudentBookings(studentRows, now);
  const toRow = (b: (typeof studentRows)[number]): ListRow => ({
    ...b,
    status: effectiveStatus(b, now),
    withName: b.tutor.user.name,
  });
  const completedCount = studentRows.filter(
    (b) => effectiveStatus(b, now) === "COMPLETED",
  ).length;
  const seatCount = upcoming.filter((b) => b.cohort).length;
  const [recentNotes, parent, notesDue, settings] = await Promise.all([
    user.role === "STUDENT" ? listRecentNotesForStudent(user.id) : Promise.resolve([]),
    user.role === "STUDENT" ? getParentContact(user.id) : Promise.resolve(null),
    user.role === "TUTOR" ? listNotesDueForTutor(user.id, { now }) : Promise.resolve([]),
    getPlatformSettings(),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      {/* Page header */}
      <header className="flex flex-col gap-4 border-b border-rule pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-small text-muted">{dhakaDateLabel(now)}</p>
          <h1 className="mt-1 text-[1.75rem] font-bold sm:text-[2rem]">
            Welcome back, {firstName}
          </h1>
        </div>
        {user.role === "STUDENT" ? (
          <div className="flex gap-2">
            <ButtonLink href="/classes" variant="secondary" size="sm">
              Group classes
            </ButtonLink>
            <ButtonLink href="/search" size="sm">
              Find a tutor
            </ButtonLink>
          </div>
        ) : user.role === "TUTOR" ? (
          <div className="flex flex-wrap gap-2">
            <ButtonLink
              href="/tutor/availability"
              variant="secondary"
              size="sm"
            >
              Weekly hours
            </ButtonLink>
            <ButtonLink href="/tutor/profile" size="sm">
              Tutor profile
            </ButtonLink>
          </div>
        ) : (
          <ButtonLink href="/admin" size="sm">
            Admin console
          </ButtonLink>
        )}
      </header>

      {user.role === "STUDENT" ? (
        <>
          {/* Summary */}
          <dl className="mt-6 grid grid-cols-3 divide-x divide-rule rounded-card border border-rule bg-paper">
            {[
              { label: "Upcoming", value: upcoming.length },
              { label: "Completed", value: completedCount },
              { label: "Class seats", value: seatCount },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-4 sm:px-5">
                <dt className="text-small text-muted">{stat.label}</dt>
                <dd className="mt-1 font-display text-[1.75rem] font-bold leading-none">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="min-w-0 space-y-6">
              {awaitingReview.length > 0 ? (
                <RateRecentPanel rows={awaitingReview} />
              ) : null}
              <Panel
                id="upcoming-heading"
                title="Upcoming sessions"
                action={
                  <Link
                    href="/search"
                    className="text-small font-semibold text-ballpoint hover:text-ballpoint-dark"
                  >
                    Book a session
                  </Link>
                }
              >
                {upcoming.length === 0 ? (
                  <EmptyRow illustration>
                    You have no upcoming sessions.{" "}
                    <Link
                      href="/search"
                      className="font-semibold text-ballpoint"
                    >
                      Find a tutor
                    </Link>{" "}
                    or{" "}
                    <Link
                      href="/classes"
                      className="font-semibold text-ballpoint"
                    >
                      join a group class
                    </Link>
                    .
                  </EmptyRow>
                ) : (
                  <ul className="divide-y divide-rule">
                    {upcoming.map((booking) => (
                      <BookingRow key={booking.id} booking={toRow(booking)} />
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel
                id="notes-heading"
                title="Notes from your tutors"
                action={
                  <Link
                    href="/account/parent"
                    className="text-small font-semibold text-ballpoint hover:text-ballpoint-dark"
                  >
                    {parent?.confirmedAt
                      ? "Parent gets a copy"
                      : parent?.email
                        ? "Waiting for parent"
                        : "Share with a parent"}
                  </Link>
                }
              >
                {recentNotes.length === 0 ? (
                  <EmptyRow>
                    After each session your tutor writes what you covered,
                    homework and what&apos;s next. They&apos;ll show up here.
                  </EmptyRow>
                ) : (
                  <ul className="divide-y divide-rule">
                    {recentNotes.map((note) => (
                      <li key={note.id}>
                        <Link
                          href={`/bookings/${note.booking.id}#notes`}
                          className="block px-4 py-3 transition-colors hover:bg-panel sm:px-5"
                        >
                          <p className="text-small text-muted">
                            {note.booking.courseName} ·{" "}
                            {note.booking.tutor.user.name.split(/\s+/)[0]} ·{" "}
                            {dhakaDateLabel(note.booking.startAt)}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-small">
                            {note.topics}
                          </p>
                          {note.homework ? (
                            <p className="mt-1 line-clamp-1 text-small">
                              <span className="font-semibold">Homework:</span>{" "}
                              {note.homework}
                            </p>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel id="past-heading" title="Past sessions">
                {past.length === 0 ? (
                  <EmptyRow>
                    Your completed and cancelled sessions will appear here.
                  </EmptyRow>
                ) : (
                  <ul className="divide-y divide-rule">
                    {past.slice(0, 8).map((booking) => (
                      <BookingRow key={booking.id} booking={toRow(booking)} />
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
        </>
      ) : null}

      {user.role === "TUTOR" ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 space-y-6">
          {notesDue.length > 0 ? (
            <Panel id="notes-due-heading" title="Session notes to write">
              <ul className="divide-y divide-rule">
                {notesDue.map((booking) => (
                  <li key={booking.id}>
                    <Link
                      href={`/bookings/${booking.id}#notes`}
                      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-panel sm:px-5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {booking.cohort?.title ?? booking.courseName}
                        </span>
                        <span className="text-small text-muted">
                          {booking.cohort ? "Group class" : booking.student.name} ·{" "}
                          {dhakaDateLabel(booking.endAt)}
                        </span>
                      </span>
                      <span className="shrink-0 text-small font-semibold text-ballpoint">
                        Write notes
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <Panel
            id="tutor-sessions-heading"
            title="Latest bookings"
            action={
              <Link
                href="/tutor/bookings"
                className="text-small font-semibold text-ballpoint hover:text-ballpoint-dark"
              >
                View all
              </Link>
            }
          >
            {tutorBookings.length === 0 ? (
              <EmptyRow>
                New bookings will appear here as students book your time.
              </EmptyRow>
            ) : (
              <ul className="divide-y divide-rule">
                {tutorBookings.map((booking) => (
                  <BookingRow
                    key={booking.id}
                    booking={{
                      ...booking,
                      status: effectiveStatus(booking, now),
                      withName: booking.student.name,
                    }}
                  />
                ))}
              </ul>
            )}
          </Panel>
          </div>
          <div className="space-y-6">
            {payoutSummary ? <TutorPayoutCard summary={payoutSummary} /> : null}
            {tutorRating ? <TutorRatingCard summary={tutorRating} /> : null}
            <AccountCard user={user} />
            <HelpCard />
          </div>
        </div>
      ) : null}

      {user.role === "ADMIN" ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <Panel id="admin-heading" title="Administration">
            <p className="px-4 py-5 text-small text-muted sm:px-5">
              Tutor verification, payments, refunds, payouts and reports are
              managed in the{" "}
              <Link href="/admin" className="font-semibold text-ballpoint">
                admin console
              </Link>
              .
            </p>
          </Panel>
          <AccountCard user={user} />
        </div>
      ) : null}
    </div>
  );
}

function AccountCard({
  user,
}: {
  user: {
    name: string;
    email: string;
    phone: string | null;
    university: string | null;
    emailVerifiedAt: Date | null;
  };
}) {
  return (
    <Panel id="account-heading" title="Account">
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
        <Avatar
          name={user.name}
          photoUrl={null}
          className="size-10 shrink-0 rounded-full text-small"
        />
        <div className="min-w-0">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="text-small text-muted">
            {user.emailVerifiedAt ? "Email verified" : "Email not verified"}
          </p>
        </div>
      </div>
      <dl className="space-y-3 px-4 py-4 text-small sm:px-5">
        <div>
          <dt className="text-muted">Email</dt>
          <dd className="break-all">{user.email}</dd>
        </div>
        <div>
          <dt className="text-muted">Phone</dt>
          <dd>{user.phone || "Not added"}</dd>
        </div>
        {user.university ? (
          <div>
            <dt className="text-muted">University</dt>
            <dd>{user.university}</dd>
          </div>
        ) : null}
      </dl>
      <div className="border-t border-rule px-4 py-2 text-small sm:px-5">
        <SignOutButton />
      </div>
    </Panel>
  );
}

const payoutDay = new Intl.DateTimeFormat("en-BD", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Dhaka",
});

/** "Next payout: Sunday, ৳X for N classes" (D081). */
function TutorPayoutCard({ summary }: { summary: TutorPayoutSummary }) {
  const amount = summary.waiting.amount + summary.inBatch.amount;
  const count = summary.waiting.count + summary.inBatch.count;
  return (
    <Panel
      id="payout-heading"
      title="Next payout"
      action={
        <Link
          href="/tutor/payouts"
          className="text-small font-semibold text-ballpoint hover:text-ballpoint-dark"
        >
          Payouts
        </Link>
      }
    >
      <div className="px-4 py-4 sm:px-5">
        {!summary.hasNumber ? (
          <div className="rounded-card bg-highlighter-soft p-3 text-small leading-6">
            <p className="font-semibold">Add your bKash number</p>
            <p className="mt-0.5">We pay every Sunday to a number you confirm.</p>
            <Link href="/tutor/payouts" className="mt-2 inline-block font-semibold text-ballpoint">
              Add it now
            </Link>
          </div>
        ) : amount === 0 ? (
          <p className="text-small text-muted">
            Nothing waiting. Payouts go out every Sunday for classes finished by Saturday night.
          </p>
        ) : (
          <>
            <p className="font-display text-[1.75rem] font-bold leading-none">৳{amount}</p>
            <p className="mt-1.5 text-small text-muted">
              {summary.inBatch.count > 0 && summary.waiting.count === 0
                ? `Being sent now, for ${count} class${count === 1 ? "" : "es"}.`
                : summary.inBatch.count > 0
                  ? `৳${summary.inBatch.amount} being sent now, ৳${summary.waiting.amount} on ${payoutDay.format(summary.nextPayoutDay)}.`
                  : `${payoutDay.format(summary.nextPayoutDay)}, for ${count} class${count === 1 ? "" : "es"}.`}
            </p>
            {summary.hold === "NUMBER_CHANGED" ? (
              <p className="mt-2 text-small text-margin-text">New number: payouts wait 72 hours.</p>
            ) : summary.hold ? (
              <p className="mt-2 text-small text-margin-text">On hold. See Payouts.</p>
            ) : null}
          </>
        )}
      </div>
    </Panel>
  );
}

function InviteCard({ friendDiscount, reward }: { friendDiscount: number; reward: number }) {
  return (
    <section className="overflow-hidden rounded-card border border-rule bg-paper">
      <div className="bg-highlighter/60 px-4 py-4 sm:px-5">
        <h2 className="font-display text-title font-bold leading-tight">
          Give ৳{friendDiscount}, get ৳{reward}
        </h2>
        <p className="mt-1 text-small leading-6">
          Share your invite code. Your friend saves ৳{friendDiscount} on their
          first session, and you save ৳{reward} after they&apos;ve had it.
        </p>
      </div>
      <Link
        href="/account/invite"
        className="flex min-h-11 items-center justify-between px-4 text-small font-semibold text-ballpoint hover:bg-panel sm:px-5"
      >
        Get your invite code
        <CaretRight aria-hidden className="size-4" />
      </Link>
    </section>
  );
}

function HelpCard() {
  return (
    <Panel id="help-heading" title="Help">
      <ul className="divide-y divide-rule text-small">
        {[
          { href: "/support", label: "Contact support" },
          { href: "/faq", label: "Frequently asked questions" },
          { href: "/policies/refund", label: "Refund policy" },
        ].map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="flex min-h-11 items-center justify-between px-4 hover:bg-panel sm:px-5"
            >
              {link.label}
              <CaretRight aria-hidden className="size-4 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const reviewDate = new Intl.DateTimeFormat("en-BD", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Dhaka",
});

function Stars({ rating, className = "size-3.5" }: { rating: number; className?: string }) {
  return (
    <span className="inline-flex" aria-label={`${rating} out of 5`} role="img">
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          aria-hidden
          weight="fill"
          className={`${className} ${value <= rating ? "text-ink" : "text-rule"}`}
        />
      ))}
    </span>
  );
}

/** Completed sessions the student hasn't rated yet (D071). */
function RateRecentPanel({ rows }: { rows: AwaitingReviewRow[] }) {
  return (
    <Panel id="rate-heading" title="How did it go?">
      <p className="px-4 pt-3 text-small text-muted sm:px-5">
        A quick rating helps the next student choose. It takes ten seconds.
      </p>
      <ul className="mt-2 divide-y divide-rule border-t border-rule">
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              href={`/bookings/${row.id}#review`}
              className="group flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-panel sm:px-5"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {row.cohort ? row.cohort.title : row.courseName}
                </span>
                <span className="block truncate text-small text-muted">
                  {row.cohort ? "Group class · " : ""}
                  {row.tutor.user.name} · {reviewDate.format(row.startAt)}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rule px-3 py-1.5 text-small font-semibold text-ballpoint group-hover:border-ballpoint/40">
                <Star aria-hidden className="size-4" />
                Rate
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** A tutor's own rating and latest visible reviews (D071). */
function TutorRatingCard({ summary }: { summary: TutorRatingSummary }) {
  const showAverage = shouldShowRating(summary.ratingCount);
  return (
    <Panel id="rating-heading" title="Your reviews">
      <div className="px-4 py-4 sm:px-5">
        {summary.ratingCount === 0 ? (
          <p className="text-small text-muted">
            No reviews yet. Students are asked to rate each session after it
            is complete.
          </p>
        ) : (
          <div className="flex items-end gap-3">
            <span className="font-display text-[2rem] font-bold leading-none">
              {showAverage ? summary.ratingAvg.toFixed(1) : "—"}
            </span>
            <span className="pb-0.5 text-small text-muted">
              {showAverage ? <Stars rating={Math.round(summary.ratingAvg)} /> : null}
              <span className="block">
                {summary.ratingCount} review{summary.ratingCount === 1 ? "" : "s"}
                {showAverage ? "" : " · your average shows publicly from 3"}
              </span>
            </span>
          </div>
        )}
      </div>
      {summary.latest.length > 0 ? (
        <ul className="divide-y divide-rule border-t border-rule">
          {summary.latest.map((review) => (
            <li key={review.id} className="px-4 py-3 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <Stars rating={review.rating} />
                <span className="text-small text-muted">
                  {reviewDate.format(review.createdAt)}
                </span>
              </div>
              {review.comment ? (
                <p className="mt-1 line-clamp-3 text-small leading-6">
                  {review.comment}
                </p>
              ) : null}
              <p className="mt-1 truncate text-small text-muted">
                {review.studentName} · {review.courseName}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </Panel>
  );
}
