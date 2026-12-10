import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowRight,
  ChalkboardTeacher,
  MagnifyingGlass,
  BookOpenText,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import { universityShortName } from "@/lib/academics";
import { getFeaturedTutors } from "@/server/services/landing-service";
import type { PublicTutorSearchResult } from "@/server/services/search-service";
import { getCurrentUser } from "@/lib/current-user";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { Avatar, Badge, ButtonLink, EmptyState, Price } from "@/components/kit";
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

/** Date block + course + who + status. Used for both students and tutors. */
function BookingRow({
  booking,
  featured = false,
}: {
  booking: ListRow;
  featured?: boolean;
}) {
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
          featured
            ? "bg-highlighter text-ink"
            : "bg-ballpoint-soft text-ballpoint"
        }`}
      >
        <span className="font-display text-[1.375rem] font-bold leading-none">
          {dayNumber.format(booking.startAt)}
        </span>
        <span className="text-[0.75rem] font-semibold uppercase">
          {monthShort.format(booking.startAt)}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {booking.cohort ? booking.cohort.title : booking.courseName}
        </span>
        <span
          className={`block truncate text-small ${featured ? "text-white/70" : "text-muted"}`}
        >
          {booking.cohort ? "Group class · " : ""}with {booking.withName} ·{" "}
          {dhakaTimeLabel(booking.startAt)}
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
  const tutorBookings =
    user.role === "TUTOR" ? await listTutorBookings(user.id, undefined, 5) : [];
  const { upcoming, past } = splitStudentBookings(studentRows, now);
  const toRow = (b: (typeof studentRows)[number]): ListRow => ({
    ...b,
    status: effectiveStatus(b, now),
    withName: b.tutor.user.name,
  });

  const completedCount = studentRows.filter(
    (b) => effectiveStatus(b, now) === "COMPLETED",
  ).length;
  const seatCount = studentRows.filter((b) => b.cohort).length;
  const next = upcoming[0] ?? null;
  const roleLabel =
    user.role === "TUTOR"
      ? "Tutor account"
      : user.role === "ADMIN"
        ? "Admin account"
        : "Student account";
  let suggestions: PublicTutorSearchResult[] = [];
  if (user.role === "STUDENT") {
    try {
      suggestions = await getFeaturedTutors(3);
    } catch {
      suggestions = [];
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      {/* Hero: who you are, what's next, and a few real numbers. */}
      <section className="relative overflow-hidden rounded-[1.5rem] bg-ink p-5 text-white sm:p-8">
        <div
          aria-hidden
          className="glow-orb -right-16 -top-20 size-64 bg-ballpoint/60"
        />
        <div
          aria-hidden
          className="glow-orb -bottom-24 left-1/4 size-56 bg-highlighter/20 [animation-delay:-3s]"
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar
              name={user.name}
              photoUrl={null}
              className="size-16 shrink-0 rounded-full text-[1.375rem] ring-4 ring-white/10"
            />
            <div>
              <p className="text-small font-semibold text-white/60">
                {dhakaDateLabel(now)} · {roleLabel}
              </p>
              <h1 className="mt-0.5 text-[1.875rem] font-bold leading-tight motion-safe:animate-[reveal-up_600ms_var(--ease-out)_both] sm:text-[2.25rem]">
                Welcome back, {firstName}
              </h1>
            </div>
          </div>
          {user.role === "STUDENT" ? (
            <dl className="grid grid-cols-3 gap-2 sm:gap-3">
              {[
                { label: "Upcoming", value: upcoming.length },
                { label: "Completed", value: completedCount },
                { label: "Class seats", value: seatCount },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-card border border-white/10 bg-white/[0.06] px-3 py-2.5 text-center backdrop-blur-sm sm:min-w-28"
                >
                  <dt className="text-[0.75rem] font-semibold uppercase tracking-wide text-white/60">
                    {stat.label}
                  </dt>
                  <dd className="font-display text-[1.75rem] font-bold leading-tight">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        {user.role === "STUDENT" ? (
          next ? (
            <Link
              href={`/bookings/${next.id}`}
              className="group relative mt-6 flex flex-col gap-3 rounded-card bg-white/[0.08] p-4 ring-1 ring-white/10 transition-colors hover:bg-white/[0.12] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-small font-bold uppercase tracking-wide text-highlighter">
                  Next session
                </p>
                <p className="mt-0.5 truncate font-display text-title font-bold">
                  {next.cohort ? next.cohort.title : next.courseName}
                </p>
                <p className="text-small text-white/70">
                  with {next.tutor.user.name} · {dhakaDateLabel(next.startAt)},{" "}
                  {dhakaTimeLabel(next.startAt)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 font-semibold text-highlighter">
                Open booking
                <ArrowRight
                  aria-hidden
                  weight="bold"
                  className="size-4 transition-transform group-hover:translate-x-1"
                />
              </span>
            </Link>
          ) : (
            <div className="relative mt-6 flex flex-col gap-3 rounded-card bg-white/[0.08] p-4 ring-1 ring-white/10 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-display text-title font-bold">
                  No upcoming sessions
                </p>
                <p className="text-small text-white/70">
                  Find a verified senior for your course and book a time that
                  suits you.
                </p>
              </div>
              <ButtonLink
                href="/search"
                className="!bg-highlighter !text-ink hover:!bg-highlighter/90"
              >
                Find a tutor
              </ButtonLink>
            </div>
          )
        ) : user.role === "TUTOR" ? (
          <div className="relative mt-6 flex flex-wrap gap-2">
            <ButtonLink
              href="/tutor/profile"
              className="!bg-highlighter !text-ink hover:!bg-highlighter/90"
            >
              Open your tutor profile
            </ButtonLink>
            <ButtonLink href="/tutor/availability" variant="secondary">
              Weekly hours
            </ButtonLink>
            <ButtonLink href="/tutor/classes" variant="secondary">
              Run a group class
            </ButtonLink>
          </div>
        ) : (
          <ButtonLink
            href="/admin"
            className="relative mt-6 !bg-highlighter !text-ink hover:!bg-highlighter/90"
          >
            Open admin console
          </ButtonLink>
        )}
      </section>

      {user.role === "STUDENT" ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            {
              href: "/search",
              label: "Find a tutor",
              note: "One-on-one help with a course",
              icon: MagnifyingGlass,
              tone: "bg-ballpoint text-white [--glow:color-mix(in_oklab,var(--color-ballpoint)_60%,transparent)]",
              iconTone: "bg-white/15 text-white",
              noteTone: "text-white/75",
            },
            {
              href: "/classes",
              label: "Group classes",
              note: "Small groups, lower prices",
              icon: UsersThree,
              tone: "bg-highlighter text-ink [--glow:color-mix(in_oklab,var(--color-highlighter)_70%,transparent)]",
              iconTone: "bg-ink/10 text-ink",
              noteTone: "text-ink/70",
            },
            {
              href: "/courses",
              label: "Browse courses",
              note: "Every course taught on itakitaa",
              icon: BookOpenText,
              tone: "bg-paper text-ink border border-rule [--glow:rgb(20_26_51/0.12)]",
              iconTone: "bg-ballpoint-soft text-ballpoint",
              noteTone: "text-muted",
            },
          ].map((tile, i) => (
            <Link
              key={tile.href}
              href={tile.href}
              className={`lift shimmer relative flex items-center gap-3 overflow-hidden rounded-card p-4 ${tile.tone}`}
              style={{ ["--shimmer-delay" as string]: `${i * 1.2}s` }}
            >
              <span
                className={`flex size-11 shrink-0 items-center justify-center rounded-full ${tile.iconTone}`}
              >
                <tile.icon aria-hidden weight="bold" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{tile.label}</span>
                <span className={`block truncate text-small ${tile.noteTone}`}>
                  {tile.note}
                </span>
              </span>
              <ArrowRight
                aria-hidden
                weight="bold"
                className="size-4 shrink-0"
              />
            </Link>
          ))}
        </div>
      ) : null}

      {user.role === "STUDENT" ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-8">
            {upcoming.length > 0 ? (
              <section aria-labelledby="upcoming-heading">
                <h2 id="upcoming-heading" className="text-title font-bold">
                  Coming up
                </h2>
                {
                  <ul className="mt-3 space-y-2">
                    {upcoming.map((booking, i) => (
                      <li key={booking.id}>
                        <BookingRow
                          booking={toRow(booking)}
                          featured={i === 0}
                        />
                      </li>
                    ))}
                  </ul>
                }
              </section>
            ) : null}

            {past.length > 0 ? (
              <section aria-labelledby="past-heading">
                <h2 id="past-heading" className="text-title font-bold">
                  Earlier
                </h2>
                <ul className="mt-3 space-y-2">
                  {past.slice(0, 6).map((booking) => (
                    <li key={booking.id}>
                      <BookingRow booking={toRow(booking)} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <div className="space-y-5">
            <AccountCard user={user} />
            {suggestions.length > 0 ? (
              <SuggestedTutors tutors={suggestions} />
            ) : null}
            <HelpCard />
          </div>
        </div>
      ) : null}

      {user.role === "TUTOR" ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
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
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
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
    <aside
      className="h-fit rounded-card border border-rule bg-paper p-4 text-small shadow-[0_10px_30px_-20px_rgb(20_26_51/0.35)]"
      aria-labelledby="account-heading"
    >
      <div className="flex items-center gap-3">
        <Avatar
          name={user.name}
          photoUrl={null}
          className="size-11 shrink-0 rounded-full text-body"
        />
        <div className="min-w-0">
          <h2
            id="account-heading"
            className="truncate font-display text-body font-bold"
          >
            {user.name}
          </h2>
          <p className="text-muted">
            {user.emailVerifiedAt ? "Email verified" : "Email not verified"}
          </p>
        </div>
      </div>
      <dl className="mt-4 space-y-2 border-t border-rule pt-3">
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

function SuggestedTutors({ tutors }: { tutors: PublicTutorSearchResult[] }) {
  return (
    <section
      className="rounded-card border border-rule bg-paper p-4"
      aria-labelledby="suggested-heading"
    >
      <div className="flex items-center justify-between">
        <h2 id="suggested-heading" className="font-display text-body font-bold">
          Tutors you might like
        </h2>
        <Link
          href="/search"
          className="text-small font-semibold text-ballpoint"
        >
          See all
        </Link>
      </div>
      <ul className="mt-3 space-y-1">
        {tutors.map((tutor) => (
          <li key={tutor.id}>
            <Link
              href={`/tutors/${tutor.slug}`}
              className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-panel"
            >
              <Avatar
                name={tutor.name}
                photoUrl={tutor.photoUrl}
                className="size-10 shrink-0 rounded-full text-small"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-small font-semibold">
                  {tutor.name}
                </span>
                <span className="block truncate text-[0.75rem] text-muted">
                  {[tutor.department, universityShortName(tutor.university)]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <Price
                amount={tutor.hourlyRate}
                per="hour"
                className="text-small"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HelpCard() {
  return (
    <section
      className="rounded-card bg-panel p-4 text-small"
      aria-labelledby="help-heading"
    >
      <h2 id="help-heading" className="font-display text-body font-bold">
        Need help?
      </h2>
      <p className="mt-1 text-muted">
        Questions about a booking, payment or refund? We&apos;re here to help.
      </p>
      <div className="mt-3 flex gap-3 font-semibold text-ballpoint">
        <Link href="/support">Contact support</Link>
        <Link href="/faq">FAQ</Link>
      </div>
    </section>
  );
}
