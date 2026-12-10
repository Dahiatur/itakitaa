import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/current-user";
import { listTutorBookings } from "@/server/services/booking-service";

export const metadata: Metadata = { title: "Your bookings" };
export const dynamic = "force-dynamic";

const bookingDate = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const statusLabel: Record<string, string> = {
  PENDING_PAYMENT: "Hold active",
  PAYMENT_SUBMITTED: "Payment in review",
  CONFIRMED: "Confirmed",
  COMPLETION_PENDING: "Finished",
  COMPLETED: "Completed",
  DISPUTED: "In review",
  CANCELLED: "Cancelled",
  EXPIRED: "Ended",
};

export default async function TutorBookingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/tutor/bookings");
  if (user.role !== "TUTOR") notFound();

  const bookings = await listTutorBookings(user.id);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Tutor</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Your bookings
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Open a booking to see the session details, join link, and chat with
            the student.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/tutor/availability"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Availability
          </Link>
          <Link
            href="/dashboard"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Dashboard
          </Link>
        </div>
      </div>

      <div className="card mt-6 p-5">
        {bookings.length === 0 ? (
          <div className="py-6 text-sm leading-6 text-muted">
            <p>No bookings yet.</p>
            <p className="mt-1">
              When a student holds a time with you, it appears here. Keep your
              availability up to date so they can find you.
            </p>
            <Link
              href="/tutor/availability"
              className="btn-primary mt-4 inline-block"
            >
              Edit weekly availability
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {bookings.map((booking) => (
              <li key={booking.id}>
                <Link
                  href={`/bookings/${booking.id}`}
                  className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {booking.courseName}
                      {booking.cohort ? ` · Group: ${booking.cohort.title}` : ""}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {booking.student.name} ·{" "}
                      {bookingDate.format(booking.startAt)} (Dhaka)
                    </span>
                    <span className="mt-1 block font-mono text-[11px] text-muted">
                      {booking.code}
                    </span>
                  </span>
                  <span className="pill w-fit bg-cream text-muted">
                    {statusLabel[booking.status] ?? booking.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
