import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { BookingForm } from "@/components/booking/BookingForm";
import { MAX_BOOKABLE_SLOTS_SHOWN, SESSION_MINUTES } from "@/config/booking";
import { getCurrentUser } from "@/lib/current-user";
import { sessionFeeFor } from "@/lib/booking";
import { previewDiscount } from "@/server/services/referral-service";
import { groupSlotsForDisplay } from "@/lib/slots";
import {
  getBookableTutorBySlug,
  getTutorSlots,
} from "@/server/services/booking-service";

export const metadata: Metadata = {
  title: "Book a session",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function BookTutorPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ course?: string }>;
}) {
  const { slug } = await params;
  const { course } = await searchParams;
  const user = await getCurrentUser();
  if (!user) {
    const back = course ? `/book/${slug}?course=${encodeURIComponent(course)}` : `/book/${slug}`;
    redirect(`/login?callbackUrl=${encodeURIComponent(back)}`);
  }

  if (!user.emailVerifiedAt) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">One last step</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Please verify your email
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            We&apos;ve sent a verification link to <strong>{user.email}</strong>.
            Once your email is verified, you can book sessions.
          </p>
          <Link href="/dashboard" className="btn-primary mt-5">
            Open your dashboard
          </Link>
        </div>
      </div>
    );
  }

  const tutor = await getBookableTutorBySlug(slug);
  if (!tutor) notFound();

  if (tutor.userId === user.id) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">Your profile</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            This is your profile
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            You can&apos;t book a session with yourself. This is the booking
            page students will see.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Link href={`/tutors/${tutor.slug}`} className="btn-primary">
              View your public profile
            </Link>
            <Link href="/tutor/availability" className="btn-secondary">
              Edit your availability
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (user.role !== "STUDENT") {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">Students only</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Bookings are for student accounts
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            Tutor and admin accounts can&apos;t book sessions. Please contact
            support if you need help.
          </p>
          <Link href="/dashboard" className="btn-secondary mt-5">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const [slots, discount] = await Promise.all([
    getTutorSlots(tutor.id),
    previewDiscount(user.id, sessionFeeFor(tutor.hourlyRate, SESSION_MINUTES)),
  ]);
  const shown = slots.slice(0, MAX_BOOKABLE_SLOTS_SHOWN);
  const slotGroups = groupSlotsForDisplay(shown);

  return (
    <div>
      <Link
        href={`/tutors/${tutor.slug}`}
        className="text-sm font-semibold text-brand hover:text-brand-dark"
      >
        ← Back to {tutor.name.split(/\s+/)[0] || tutor.name}
      </Link>

      {discount ? (
        <p className="mt-4 rounded-card border border-highlighter-ink/20 bg-highlighter-soft px-4 py-3 text-sm leading-6">
          <strong>
            ৳{discount.amount} off this session.
          </strong>{" "}
          {discount.source === "REFERRAL_WELCOME"
            ? "Your friend's invite discount comes off automatically when you book."
            : "Your invite reward comes off automatically when you book."}
        </p>
      ) : null}

      <div className="mt-4">
        <BookingForm
          tutor={{
            slug: tutor.slug,
            name: tutor.name,
            photoUrl: tutor.photoUrl,
            hourlyRate: tutor.hourlyRate,
            courses: tutor.courses,
          }}
          slotGroups={slotGroups}
          truncated={slots.length > shown.length}
          initialCourse={course}
        />
      </div>

      <p className="mt-4 text-center text-xs leading-5 text-muted">
        Sessions are {SESSION_MINUTES} minutes on Google Meet. The meeting link
        appears once your payment is confirmed.
      </p>
    </div>
  );
}
