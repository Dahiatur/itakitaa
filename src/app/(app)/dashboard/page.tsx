import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowRight,
  ChalkboardTeacher,
  MagnifyingGlass,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import { getCurrentUser } from "@/lib/current-user";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { Badge, ButtonLink, EmptyState, Price } from "@/components/kit";
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_TONE,
  effectiveStatus,
  splitStudentBookings,
  type DashboardBookingStatus,
} from "@/lib/dashboard";
import { dhakaDateLabel, dhakaTimeLabel } from "@/lib/slots";
import { listStudentBookings, listTutorBookings } from "@/server/services/booking-service";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const dayNumber = new Intl.DateTimeFormat("en-BD", { day: "numeric", timeZone: "Asia/Dhaka" });
const monthShort = new Intl.DateTimeFormat("en-BD", { month: "short", timeZone: "Asia/Dhaka" });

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
    <Badge tone={BOOKING_STATUS_TONE[key] ?? "neutral"} className="whitespace-nowrap">
      {BOOKING_STATUS_LABEL[key] ?? status}
    </Badge>
  );
}

/** Date block + course + who + status. Used for both students and tutors. */
function BookingRow({ booking, featured = false }: { booking: ListRow; featured?: boolean }) {
  return (
    <Link
      href={`/bookings/${booking.id}`}
      className={`press group flex items-center gap-4 rounded-card border p-3 transition-colors sm:p-4 ${
        featured
          ? "border-ink bg-ink text-white hover:bg-ink/95"
          : "border-rule bg-paper hover:border-ballpoint/40"
      }`}
    >
      <span
        className={`flex size-14 shrink-0 flex-col items-center justify-center rounded-card ${
          featured ? "bg-highlighter text-ink" : "bg-ballpoint-soft text-ballpoint"
        }`}
      >
        <span className="font-display text-[1.375rem] font-bold leading-none">
          {dayNumber.format(booking.startAt)}
        </span>
        <span className="text-[0.75rem] font-semibold uppercase">{monthShort.format(booking.startAt)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {booking.cohort ? booking.cohort.title : booking.courseName}
        </span>
        <span className={`block truncate text-small ${featured ? "text-white/70" : "text-muted"}`}>
          {booking.cohort ? "Group class · " : ""}with {booking.withName} · {dhakaTimeLabel(booking.startAt)}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-2">
          <StatusBadge status={booking.status} />
          <Price
            amount={booking.sessionFee}
            className={`text-small ${featured ? "text-white" : ""}`}
          />
        </span>
      </span>
      <ArrowRight
        aria-hidden
        weight="bold"
        className={`size-5 shrink-0 transition-transform group-hover:translate-x-0.5 ${
          featured ? "text-highlighter" : "text-ballpoint"
        }`}
      />
    </Link>
  );
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/dashboard");

  if (!user.emailVerifiedAt) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="rounded-[1.25rem] border border-rule p-6 shadow-lift sm:p-8">
          <Badge tone="highlight">One more step</Badge>
          <h1 className="mt-3 text-[2rem] font-bold">
            Verify your email, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            We&apos;ve sent a verification link to <strong>{user.email}</strong>.
            If you can&apos;t find it, please check your spam folder.
          </p>

          <div className="mt-5">
            <ResendVerificationForm
              defaultEmail={user.email}
              lockedEmail
            />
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
    user.role === "STUDENT" ? await listStudentBookings(user.id, undefined, 20) : [];
  const tutorBookings =
    user.role === "TUTOR" ? await listTutorBookings(user.id, undefined, 5) : [];
  const { upcoming, past } = splitStudentBookings(studentRows, now);
  const toRow = (b: (typeof studentRows)[number]): ListRow => ({
    ...b,
    status: effectiveStatus(b, now),
    withName: b.tutor.user.name,
  });

  return (
    <div className="mx-auto max-w-4xl">
      {/* Greeting */}
      <section className="border-b border-rule pb-8">
        <p className="text-small font-semibold text-muted">
          {dhakaDateLabel(now)}
        </p>
        <h1 className="mt-1 text-[2.25rem] font-bold motion-safe:animate-[reveal-up_600ms_var(--ease-out)_both]">
          Welcome back, {firstName}
        </h1>
        {user.role === "STUDENT" ? (
          <p className="mt-1 text-muted">
            {upcoming.length === 0 ? (
              "You have no upcoming sessions."
            ) : (
              <>
                You have{" "}
                <span className="hl font-semibold text-ink">
                  {upcoming.length === 1
                    ? "1 upcoming session"
                    : `${upcoming.length} upcoming sessions`}
                </span>
                .
              </>
            )}
          </p>
        ) : null}
        {user.role === "STUDENT" ? (
          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            {[
              { href: "/search", label: "Find a tutor", note: "One-on-one help with a course", icon: MagnifyingGlass },
              { href: "/classes", label: "Group classes", note: "Small groups, lower prices", icon: UsersThree },
              { href: "/for-tutors", label: "Become a tutor", note: "Earn by teaching what you know", icon: ChalkboardTeacher },
            ].map((tile) => (
              <Link
                key={tile.href}
                href={tile.href}
                className="lift flex items-center gap-3 rounded-card border border-rule bg-paper p-3"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ballpoint-soft text-ballpoint">
                  <tile.icon aria-hidden weight="bold" className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{tile.label}</span>
                  <span className="block truncate text-small text-muted">{tile.note}</span>
                </span>
              </Link>
            ))}
          </div>
        ) : user.role === "TUTOR" ? (
          <div className="mt-5 flex flex-wrap gap-2">
            <ButtonLink href="/tutor/profile">Open your tutor profile</ButtonLink>
            <ButtonLink href="/tutor/availability" variant="secondary">Weekly hours</ButtonLink>
            <ButtonLink href="/tutor/classes" variant="secondary">Run a group class</ButtonLink>
          </div>
        ) : (
          <ButtonLink href="/admin" className="mt-5">
            Open admin console
          </ButtonLink>
        )}
      </section>

      {user.role === "STUDENT" ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="space-y-8">
            <section aria-labelledby="upcoming-heading">
              <h2 id="upcoming-heading" className="text-title font-bold">
                Coming up
              </h2>
              {upcoming.length === 0 ? (
                <EmptyState
                  className="mt-3"
                  title="Nothing booked yet"
                  action={<ButtonLink href="/search">Find a tutor</ButtonLink>}
                >
                  Your sessions and group class seats will appear here once you book.
                </EmptyState>
              ) : (
                <ul className="mt-3 space-y-2">
                  {upcoming.map((booking, i) => (
                    <li key={booking.id}>
                      <BookingRow booking={toRow(booking)} featured={i === 0} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {past.length > 0 ? (
              <section aria-labelledby="past-heading">
                <h2 id="past-heading" className="text-title font-bold">
                  Earlier
                </h2>
                <ul className="mt-3 space-y-2">
                  {past.map((booking) => (
                    <li key={booking.id}>
                      <BookingRow booking={toRow(booking)} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <AccountCard user={user} />
        </div>
      ) : null}

      {user.role === "TUTOR" ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <section aria-labelledby="tutor-sessions-heading">
            <div className="flex items-center justify-between gap-3">
              <h2 id="tutor-sessions-heading" className="text-title font-bold">
                Your latest bookings
              </h2>
              <Link
                href="/tutor/bookings"
                className="inline-flex min-h-11 items-center text-small font-semibold text-ballpoint hover:text-ballpoint-dark"
              >
                All bookings
              </Link>
            </div>
            {tutorBookings.length === 0 ? (
              <EmptyState className="mt-3" title="No bookings yet">
                New bookings will appear here as students book your time.
              </EmptyState>
            ) : (
              <ul className="mt-3 space-y-2">
                {tutorBookings.map((booking) => (
                  <li key={booking.id}>
                    <BookingRow
                      booking={{
                        ...booking,
                        status: effectiveStatus(booking, now),
                        withName: booking.student.name,
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <AccountCard user={user} />
        </div>
      ) : null}

      {user.role === "ADMIN" ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <p className="text-muted">
            Tutor verification, payments, refunds, payouts and reports are all
            managed in the admin console.
          </p>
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
    <aside className="h-fit rounded-card border border-rule bg-panel p-4 text-small" aria-labelledby="account-heading">
      <h2 id="account-heading" className="font-bold uppercase tracking-[0.12em] text-muted">
        Your account
      </h2>
      <dl className="mt-3 space-y-2">
        <div>
          <dt className="text-muted">Name</dt>
          <dd className="font-semibold">{user.name}</dd>
        </div>
        <div>
          <dt className="text-muted">Email</dt>
          <dd className="break-all font-semibold">{user.email}</dd>
        </div>
        <div>
          <dt className="text-muted">Phone</dt>
          <dd className="font-semibold">{user.phone || "Not added"}</dd>
        </div>
        {user.university ? (
          <div>
            <dt className="text-muted">University</dt>
            <dd className="font-semibold">{user.university}</dd>
          </div>
        ) : null}
      </dl>
      <div className="mt-3 border-t border-rule pt-2">
        <SignOutButton />
      </div>
    </aside>
  );
}
