import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/current-user";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { HOLD_MINUTES } from "@/config/booking";
import { listStudentBookings, listTutorBookings } from "@/server/services/booking-service";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const roleLabel: Record<string, string> = {
  STUDENT: "Student",
  TUTOR: "Tutor",
  ADMIN: "Admin",
};

const bookingDate = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const bookingStatusLabel: Record<string, string> = {
  PENDING_PAYMENT: "Hold active",
  PAYMENT_SUBMITTED: "Payment in review",
  CONFIRMED: "Confirmed",
  COMPLETION_PENDING: "Finished — confirm",
  COMPLETED: "Completed",
  DISPUTED: "In review",
  CANCELLED: "Cancelled",
  EXPIRED: "Hold ended",
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/dashboard");

  if (!user.emailVerifiedAt) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">One last step</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Verify your email, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            We sent a verification link to <strong>{user.email}</strong>. Open
            it and you&apos;re in. This keeps the marketplace safe and makes
            sure tutors are reachable.
          </p>

          <div className="mt-5">
            <ResendVerificationForm
              defaultEmail={user.email}
              lockedEmail
            />
          </div>

          <div className="mt-6 border-t border-line pt-5">
            <SignOutButton />
          </div>
        </div>
      </div>
    );
  }

  const bookings =
    user.role === "STUDENT" ? await listStudentBookings(user.id) : [];
  const tutorBookings =
    user.role === "TUTOR" ? await listTutorBookings(user.id, undefined, 5) : [];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">
            {roleLabel[user.role] ?? user.role}
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Hi {user.name.split(" ")[0]} 👋
          </h1>
          <p className="mt-1 text-sm text-muted">
            Your email is verified. You&apos;re ready for the next step.
          </p>
        </div>
        <Link href="/" className="btn-secondary min-h-10 px-3 py-2 text-sm">
          Back to home
        </Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-base font-bold">Your account</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Name</dt>
              <dd className="text-right font-medium">{user.name}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Email</dt>
              <dd className="text-right font-medium">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Phone</dt>
              <dd className="text-right font-medium">{user.phone || "—"}</dd>
            </div>
            {user.university ? (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">University</dt>
                <dd className="text-right font-medium">{user.university}</dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-bold">What&apos;s next</h2>
          {user.role === "TUTOR" ? (
            <p className="mt-3 text-sm leading-6 text-muted">
              Add your bio, courses, hourly rate, photo, and demo video. Once a
              human approves your profile, publish the weekly hours students can
              book.
            </p>
          ) : user.role === "ADMIN" ? (
            <p className="mt-3 text-sm leading-6 text-muted">
              You&apos;re an admin. Tutor verification, payments, refunds,
              payouts, chats, reports, reviews, warnings, and account limits
              are live. The dispute queue is read-only for now.
            </p>
          ) : (
            <p className="mt-3 text-sm leading-6 text-muted">
              Search approved tutors by course and university, then hold an open
              time for {HOLD_MINUTES} minutes. Send the exact amount by bKash and
              submit the transaction ID; a human confirms it.
            </p>
          )}
          {user.role === "TUTOR" ? (
            <>
              <Link href="/tutor/profile" className="btn-primary mt-4 w-full">
                Open your tutor profile
              </Link>
              <Link
                href="/tutor/availability"
                className="btn-secondary mt-2 w-full"
              >
                Edit weekly availability
              </Link>
              <Link
                href="/tutor/classes"
                className="btn-secondary mt-2 w-full"
              >
                Run a group class
              </Link>
              <Link
                href="/tutor/bookings"
                className="btn-secondary mt-2 w-full"
              >
                See your bookings
              </Link>
            </>
          ) : null}
          {user.role === "STUDENT" ? (
            <>
              <Link href="/search" className="btn-primary mt-4 w-full">
                Find a tutor
              </Link>
              <Link href="/classes" className="btn-secondary mt-2 w-full">
                Browse group classes
              </Link>
              <Link
                href="/tutor/profile"
                className="btn-secondary mt-2 w-full"
              >
                Want to tutor? Start here
              </Link>
            </>
          ) : null}
          {user.role === "ADMIN" ? (
            <Link href="/admin" className="btn-primary mt-4 w-full">
              Open admin console
            </Link>
          ) : null}
        </div>
      </div>

      {user.role === "STUDENT" ? (
        <div className="card mt-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold">Your sessions</h2>
            <Link
              href="/search"
              className="text-sm font-semibold text-brand hover:text-brand-dark"
            >
              Find a tutor
            </Link>
          </div>

          {bookings.length === 0 ? (
            <p className="mt-2 text-sm leading-6 text-muted">
              No bookings yet. When you hold a time with a tutor, it shows up
              here with its countdown.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {bookings.map((booking) => (
                <li key={booking.id}>
                  <Link
                    href={`/bookings/${booking.id}`}
                    className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {booking.courseName}
                        {booking.cohort ? ` · Group: ${booking.cohort.title}` : ""}
                      </span>
                      <span className="block text-xs text-muted">
                        {booking.tutor.user.name} ·{" "}
                        {bookingDate.format(booking.startAt)} (Dhaka)
                      </span>
                    </span>
                    <span className="pill w-fit bg-cream text-muted">
                      {bookingStatusLabel[booking.status] ?? booking.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {user.role === "TUTOR" ? (
        <div className="card mt-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold">Your sessions</h2>
            <Link
              href="/tutor/bookings"
              className="text-sm font-semibold text-brand hover:text-brand-dark"
            >
              All bookings
            </Link>
          </div>

          {tutorBookings.length === 0 ? (
            <p className="mt-2 text-sm leading-6 text-muted">
              No bookings yet. When a student holds a time with you, it appears
              here with their name and your chat.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {tutorBookings.map((booking) => (
                <li key={booking.id}>
                  <Link
                    href={`/bookings/${booking.id}`}
                    className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {booking.courseName}
                        {booking.cohort ? ` · Group: ${booking.cohort.title}` : ""}
                      </span>
                      <span className="block text-xs text-muted">
                        {booking.student.name} ·{" "}
                        {bookingDate.format(booking.startAt)} (Dhaka)
                      </span>
                    </span>
                    <span className="pill w-fit bg-cream text-muted">
                      {bookingStatusLabel[booking.status] ?? booking.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <div className="mt-4 flex items-center justify-between rounded-xl border border-line bg-paper px-4 py-3 text-sm">
        <span className="text-muted">
          Email verified{" "}
          {new Intl.DateTimeFormat("en-BD", {
            dateStyle: "medium",
            timeZone: "Asia/Dhaka",
          }).format(user.emailVerifiedAt)}
        </span>
        <SignOutButton />
      </div>
    </div>
  );
}
