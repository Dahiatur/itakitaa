import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { PhoneVerificationPanel } from "@/components/auth/PhoneVerificationPanel";
import { BookingForm } from "@/components/booking/BookingForm";
import { MAX_BOOKABLE_SLOTS_SHOWN, SESSION_MINUTES } from "@/config/booking";
import { getCurrentUser } from "@/lib/current-user";
import { maskPhone } from "@/lib/phone-verification";
import { groupSlotsForDisplay } from "@/lib/slots";
import {
  getBookableTutorBySlug,
  getTutorSlots,
} from "@/server/services/booking-service";
import { isPhoneVerificationRequired } from "@/server/services/phone-verification-service";

export const metadata: Metadata = {
  title: "Book a session",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function BookTutorPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/book/${slug}`);

  if (!user.emailVerifiedAt) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">One last step</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Verify your email before booking
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            We sent a verification link to <strong>{user.email}</strong>. It
            keeps the marketplace safe and makes sure tutors can reach you.
          </p>
          <Link href="/dashboard" className="btn-primary mt-5">
            Open your dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (
    user.role === "STUDENT" &&
    isPhoneVerificationRequired() &&
    !user.phoneVerifiedAt &&
    user.phone
  ) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">One last step</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Confirm your phone before booking
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            It keeps fake accounts out and lets your tutor reach you if
            something goes wrong.
          </p>
          <div className="mt-5">
            <PhoneVerificationPanel maskedPhone={maskPhone(user.phone)} />
          </div>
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
            This is your own profile
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            You can&apos;t book a session with yourself. Students will see this
            page from your public profile.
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
            Booking is for student accounts
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            Tutor and admin accounts can&apos;t place bookings. If you need a
            hand with this, please contact support.
          </p>
          <Link href="/dashboard" className="btn-secondary mt-5">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const slots = await getTutorSlots(tutor.id);
  const shown = slots.slice(0, MAX_BOOKABLE_SLOTS_SHOWN);
  const slotGroups = groupSlotsForDisplay(shown);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/tutors/${tutor.slug}`}
        className="text-sm font-semibold text-brand hover:text-brand-dark"
      >
        ← Back to {tutor.name.split(/\s+/)[0] || tutor.name}
      </Link>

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
        />
      </div>

      <p className="mt-4 text-center text-xs leading-5 text-muted">
        Sessions are {SESSION_MINUTES} minutes on Google Meet. The Meet link
        appears only after payment is confirmed, so nobody can join early.
      </p>
    </div>
  );
}
