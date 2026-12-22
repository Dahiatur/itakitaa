/* eslint-disable @next/next/no-img-element */
"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { SlotDisplayGroup } from "@/lib/slots";
import { postJson } from "@/lib/client-api";
import { HOLD_MINUTES, SESSION_MINUTES } from "@/config/booking";
import {
  Button,
  EmptyState,
  Price,
  SlotPicker,
  chipClasses,
  type SlotDay,
} from "@/components/kit";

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
  initialCourse,
}: {
  tutor: BookingTutorSummary;
  slotGroups: SlotDisplayGroup[];
  truncated: boolean;
  /** Course name picked on the profile card. */
  initialCourse?: string;
}) {
  const router = useRouter();
  const [courseId, setCourseId] = useState(
    (tutor.courses.find((c) => c.courseName === initialCourse) ?? tutor.courses[0])?.id ?? "",
  );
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
    const result = await postJson<{ booking: { id: string } }>(
      "/api/bookings",
      {
        tutorSlug: tutor.slug,
        courseId,
        startAt: selectedStart,
      },
    );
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

  const days: SlotDay[] = slotGroups.map((group) => {
    const [weekday, ...rest] = group.dateLabel.split(", ");
    return {
      key: group.dateKey,
      weekday: weekday ?? group.dateLabel,
      date: rest.join(", "),
      slots: group.slots.map((slot) => ({
        value: slot.startAtIso,
        label: slot.timeLabel,
      })),
    };
  });

  return (
    <form onSubmit={handleSubmit} className="pb-36 md:pb-0" noValidate>
      <header className="flex items-start gap-3">
        {tutor.photoUrl ? (
          <img
            src={tutor.photoUrl}
            alt=""
            width={56}
            height={56}
            className="size-14 shrink-0 rounded-card object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="size-14 shrink-0 rounded-card bg-linear-135 from-ballpoint-soft to-ballpoint/45"
          />
        )}
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-bold">Book {firstName}</h1>
          <p className="mt-0.5 text-muted">
            <Price amount={tutor.hourlyRate} className="text-ink" /> for{" "}
            {SESSION_MINUTES} minutes on Google Meet
          </p>
        </div>
      </header>

      <section className="mt-6" aria-labelledby="course-heading">
        <h2 id="course-heading" className="text-title font-bold">
          1. Which course?
        </h2>
        {tutor.courses.length > 1 ? (
          <div
            role="radiogroup"
            aria-labelledby="course-heading"
            className="mt-3 flex flex-wrap gap-2"
          >
            {tutor.courses.map((course) => {
              const checked = course.id === courseId;
              return (
                <label
                  key={course.id}
                  className={chipClasses(
                    checked,
                    "min-h-11 cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ballpoint",
                  )}
                >
                  <input
                    type="radio"
                    name="course"
                    value={course.id}
                    checked={checked}
                    onChange={() => setCourseId(course.id)}
                    className="sr-only"
                  />
                  {course.courseName}
                  {course.universityCode ? (
                    <span className={checked ? "text-white/75" : "text-muted"}>
                      · {course.universityCode}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
        ) : (
          <p className="mt-2">
            {tutor.courses[0]?.courseName}
            {tutor.courses[0]?.universityCode ? (
              <span className="text-muted">
                {" "}
                · {tutor.courses[0].universityCode}
              </span>
            ) : null}
          </p>
        )}
      </section>

      <section className="mt-8" aria-labelledby="time-heading">
        <h2 id="time-heading" className="text-title font-bold">
          2. Pick a time
        </h2>
        <p className="mt-1 text-small text-muted">
          Sessions start on the hour.
        </p>
        {days.length === 0 ? (
          <EmptyState
            className="mt-3"
            title={`${firstName} has no open times right now`}
          >
            They may be fully booked or haven&apos;t published their
            availability yet. Please check back soon.
          </EmptyState>
        ) : (
          <div className="mt-3">
            <SlotPicker
              days={days}
              name="slot"
              onChange={(value) => {
                setSelectedStart(value);
                setError(null);
              }}
            />
            {truncated ? (
              <p className="mt-3 text-small text-muted">
                Showing the earliest available times. More will appear as{" "}
                {firstName} adds availability.
              </p>
            ) : null}
          </div>
        )}
      </section>

      <p className="mt-8 text-small text-muted">
        Your selected time is held for {HOLD_MINUTES} minutes while you pay with
        bKash. You won&apos;t be charged until you send the payment, and you can
        cancel the hold at any time.
      </p>

      {/* Summary + action: sticky above the mobile nav, inline on desktop. */}
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 border-t border-rule bg-paper/95 px-4 py-3 backdrop-blur-sm md:static md:mt-6 md:rounded-card md:border md:p-4 md:backdrop-blur-none">
        {error ? (
          <p
            role="alert"
            className="mb-2 text-small font-medium text-margin-text"
          >
            {error}
          </p>
        ) : null}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold" aria-live="polite">
              {selectedLabel ?? "No time selected"}
            </p>
            <p className="text-small text-muted">
              <Price
                amount={tutor.hourlyRate}
                className="font-sans font-normal text-muted"
              />{" "}
              · {SESSION_MINUTES} min
            </p>
          </div>
          <Button type="submit" disabled={submitting || days.length === 0}>
            {submitting ? "Holding…" : "Hold this time"}
          </Button>
        </div>
      </div>
    </form>
  );
}
