/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { SlotDisplayGroup } from "@/lib/slots";
import { postJson } from "@/lib/client-api";
import { HOLD_MINUTES, SESSION_MINUTES } from "@/config/booking";

export type BookingTutorSummary = {
  slug: string;
  name: string;
  photoUrl: string | null;
  hourlyRate: number;
  courses: Array<{
    id: string;
    courseName: string;
    universityCode: string | null;
  }>;
};

export function BookingForm({
  tutor,
  slotGroups,
  truncated,
}: {
  tutor: BookingTutorSummary;
  slotGroups: SlotDisplayGroup[];
  truncated: boolean;
}) {
  const router = useRouter();
  const [courseId, setCourseId] = useState(tutor.courses[0]?.id ?? "");
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedLabel = useMemo(() => {
    if (!selectedStart) return null;
    for (const group of slotGroups) {
      const slot = group.slots.find((row) => row.startAtIso === selectedStart);
      if (slot) return `${group.dateLabel} at ${slot.timeLabel}`;
    }
    return null;
  }, [selectedStart, slotGroups]);

  const firstName = tutor.name.split(/\s+/)[0] || tutor.name;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!courseId) {
      setError("Choose the course you need help with first.");
      return;
    }
    if (!selectedStart) {
      setError("Pick a time that works for you.");
      return;
    }

    setSubmitting(true);
    const result = await postJson<{ booking: { id: string } }>("/api/bookings", {
      tutorSlug: tutor.slug,
      courseId,
      startAt: selectedStart,
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error.message);
      if (
        result.error.code === "SLOT_TAKEN" ||
        result.error.code === "SLOT_UNAVAILABLE"
      ) {
        setSelectedStart(null);
        router.refresh();
      }
      return;
    }

    router.push(`/bookings/${result.data.booking.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <section className="card p-5 sm:p-6">
        <div className="flex items-start gap-3">
          {tutor.photoUrl ? (
            <img
              src={tutor.photoUrl}
              alt={`${tutor.name}'s profile photo`}
              className="h-14 w-14 shrink-0 rounded-full border border-line object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-dashed border-line bg-cream text-[10px] text-muted">
              No photo
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Book a session with {firstName}
            </h1>
            <p className="mt-1 text-sm text-muted">
              ৳{tutor.hourlyRate} for {SESSION_MINUTES} minutes · Dhaka time
            </p>
            <Link
              href={`/tutors/${tutor.slug}`}
              className="mt-1 inline-block text-sm font-semibold text-brand hover:text-brand-dark"
            >
              View {firstName}&apos;s full profile
            </Link>
          </div>
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <label htmlFor="booking-course" className="label">
            Which course do you need help with?
          </label>
          <select
            id="booking-course"
            className="field"
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
          >
            {tutor.courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.courseName}
                {course.universityCode ? ` · ${course.universityCode}` : ""}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="card p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-bold">Pick a time</h2>
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">
            {SESSION_MINUTES} minutes
          </span>
        </div>

        {slotGroups.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-line bg-cream px-4 py-5 text-sm leading-6 text-muted">
            <p className="font-semibold text-ink">
              {firstName} has no open times right now.
            </p>
            <p className="mt-1">
              Their weekly hours may all be booked, or they haven&apos;t
              published availability yet. Please check back soon — we never show
              made-up slots.
            </p>
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm leading-6 text-muted">
              All times are Dhaka time. Sessions start on the hour.
            </p>

            <div className="mt-4 space-y-4">
              {slotGroups.map((group) => (
                <div key={group.dateKey}>
                  <h3 className="text-sm font-bold text-ink">
                    {group.dateLabel}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {group.slots.map((slot) => {
                      const selected = selectedStart === slot.startAtIso;
                      return (
                        <label
                          key={slot.startAtIso}
                          className={`inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-3 py-2 text-sm font-semibold transition focus-within:ring-2 focus-within:ring-brand/30 ${
                            selected
                              ? "border-brand bg-brand text-white"
                              : "border-line bg-white text-ink hover:bg-cream"
                          }`}
                        >
                          <input
                            type="radio"
                            name="slot"
                            value={slot.startAtIso}
                            checked={selected}
                            onChange={() => {
                              setSelectedStart(slot.startAtIso);
                              setError(null);
                            }}
                            className="sr-only"
                          />
                          {slot.timeLabel}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {truncated ? (
              <p className="mt-4 text-xs leading-5 text-muted">
                Showing the earliest open times. More may appear after these are
                booked or as {firstName} adds hours.
              </p>
            ) : null}
          </>
        )}
      </section>

      <section className="card p-5 sm:p-6">
        {error ? (
          <div className="error-box" role="alert">
            {error}
          </div>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-muted">Your session</p>
            <p className="text-base font-bold">
              {selectedLabel ?? "No time picked yet"}
            </p>
            <p className="mt-1 text-sm text-muted">
              ৳{tutor.hourlyRate} · {SESSION_MINUTES} minutes
            </p>
          </div>
          <button
            type="submit"
            className="btn-primary w-full sm:w-auto"
            disabled={submitting || slotGroups.length === 0}
          >
            {submitting ? "Holding your time…" : "Hold this time"}
          </button>
        </div>

        <p className="mt-3 text-xs leading-5 text-muted">
          Booking holds the time for {HOLD_MINUTES} minutes. Payment comes next
          — we&apos;ll show the exact instructions before anything is charged,
          and you can cancel the hold from the booking page.
        </p>
      </section>
    </form>
  );
}
