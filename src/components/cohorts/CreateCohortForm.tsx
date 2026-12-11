"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COHORT_RULES } from "@/config/cohorts";
import { postJson, type ApiFieldErrors } from "@/lib/client-api";
import { fullClassGross, seatPriceAt, seatPriceStepFor } from "@/lib/cohorts";

type Course = { id: string; courseName: string };

export function CreateCohortForm({
  courses,
  minDate,
  maxDate,
  maxSeats,
  commissionPercent,
}: {
  courses: Course[];
  /** Admin-set maximum seats per class. */
  maxSeats: number;
  /** The live group-class rate from the settings centre (D059). */
  commissionPercent: number;
  /** YYYY-MM-DD in Dhaka time. */
  minDate: string;
  maxDate: string;
}) {
  const router = useRouter();
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(minDate);
  const [startTime, setStartTime] = useState("19:00");
  const [durationMinutes, setDuration] = useState("60");
  const [longMeetConfirmed, setLongMeetConfirmed] = useState(false);
  const [seatPrice, setSeatPrice] = useState("300");
  const [capacity, setCapacity] = useState(String(maxSeats));
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<ApiFieldErrors>({});
  const [saved, setSaved] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const price = Number(seatPrice);
  const seats = Number(capacity);
  const validPreview =
    Number.isInteger(price) &&
    price >= COHORT_RULES.minSeatPrice &&
    Number.isInteger(seats) &&
    seats >= COHORT_RULES.baseSeats &&
    seats <= maxSeats;
  const step = validPreview ? seatPriceStepFor(price) : 0;
  const ladder = { basePrice: price, step, baseSeats: COHORT_RULES.baseSeats };
  const lastSeat = validPreview ? seatPriceAt({ ...ladder, seatNumber: seats }) : 0;
  const fullGross = validPreview ? fullClassGross({ ...ladder, capacity: seats }) : 0;
  const keep = (gross: number) =>
    gross - Math.floor((gross * commissionPercent) / 100);
  const longClass = Number(durationMinutes) > COHORT_RULES.freeMeetGroupLimitMinutes;

  const times: string[] = [];
  for (let h = 6; h <= 23; h += 1) {
    for (const m of ["00", "30"]) times.push(`${String(h).padStart(2, "0")}:${m}`);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFields({});
    setSaved(null);
    setSubmitting(true);
    const result = await postJson<{ cohort: { code: string } }>(
      "/api/tutor/cohorts",
      {
        courseId,
        title,
        description,
        date,
        startTime,
        durationMinutes,
        seatPrice,
        capacity,
        longMeetConfirmed: longClass ? longMeetConfirmed : undefined,
      },
    );
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error.message);
      setFields(result.error.fields ?? {});
      return;
    }

    setSaved(result.data.cohort.code);
    setTitle("");
    setDescription("");
    router.refresh();
  }

  function fieldError(name: string) {
    return fields[name] ? (
      <p className="mt-1 text-xs text-danger">{fields[name]}</p>
    ) : null;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="cohort-course" className="label">Course</label>
        <select
          id="cohort-course"
          className="field"
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
        >
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.courseName}
            </option>
          ))}
        </select>
        {fieldError("courseId")}
      </div>

      <div>
        <label htmlFor="cohort-title" className="label">Class title</label>
        <input
          id="cohort-title"
          className="field"
          value={title}
          maxLength={80}
          placeholder="EEE 201 midterm rescue: circuits in one evening"
          onChange={(e) => setTitle(e.target.value)}
        />
        {fieldError("title")}
      </div>

      <div>
        <label htmlFor="cohort-description" className="label">
          What you&apos;ll cover <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="cohort-description"
          className="field min-h-24"
          value={description}
          maxLength={1000}
          onChange={(e) => setDescription(e.target.value)}
        />
        {fieldError("description")}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="cohort-date" className="label">Date</label>
          <input
            id="cohort-date"
            type="date"
            className="field"
            value={date}
            min={minDate}
            max={maxDate}
            onChange={(e) => setDate(e.target.value)}
          />
          {fieldError("date")}
        </div>
        <div>
          <label htmlFor="cohort-time" className="label">Start (Dhaka)</label>
          <select
            id="cohort-time"
            className="field"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          >
            {times.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          {fieldError("startTime")}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label htmlFor="cohort-duration" className="label">Length</label>
          <select
            id="cohort-duration"
            className="field"
            value={durationMinutes}
            onChange={(e) => setDuration(e.target.value)}
          >
            {COHORT_RULES.durations.map((d) => (
              <option key={d} value={d}>{d} min</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="cohort-price" className="label">৳ base seat</label>
          <input
            id="cohort-price"
            type="number"
            inputMode="numeric"
            className="field"
            min={COHORT_RULES.minSeatPrice}
            max={COHORT_RULES.maxSeatPrice}
            value={seatPrice}
            onChange={(e) => setSeatPrice(e.target.value)}
          />
          {fieldError("seatPrice")}
        </div>
        <div>
          <label htmlFor="cohort-capacity" className="label">Seats</label>
          <input
            id="cohort-capacity"
            type="number"
            inputMode="numeric"
            className="field"
            min={COHORT_RULES.baseSeats}
            max={maxSeats}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
          />
          {fieldError("capacity")}
        </div>
      </div>

      {fieldError("durationMinutes")}
      {longClass ? (
        <label className="flex items-start gap-2 rounded-xl border border-accent/30 bg-accent-soft/60 px-4 py-3 text-sm leading-6 text-ink">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4"
            checked={longMeetConfirmed}
            onChange={(e) => setLongMeetConfirmed(e.target.checked)}
          />
          <span>
            My Google account allows group calls longer than{" "}
            {COHORT_RULES.freeMeetGroupLimitMinutes} minutes. Free accounts end
            calls with 3 or more people at {COHORT_RULES.freeMeetGroupLimitMinutes}{" "}
            minutes.
          </span>
        </label>
      ) : null}

      {validPreview ? (
        <p className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
          The first {COHORT_RULES.baseSeats} seats cost{" "}
          <strong className="text-ink">৳{price}</strong>
          {seats > COHORT_RULES.baseSeats ? (
            <>
              , then each seat costs ৳{step} more, up to{" "}
              <strong className="text-ink">৳{lastSeat}</strong> for seat {seats}
            </>
          ) : null}
          . A full class pays you{" "}
          <strong className="text-ink">৳{keep(fullGross)}</strong> after the{" "}
          {commissionPercent}% group-class commission. The class
          runs if at least {COHORT_RULES.baseSeats} students have paid{" "}
          {COHORT_RULES.fillDeadlineHours} hours before the start; otherwise we
          cancel it and refund everyone.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="error-box">{error}</p>
      ) : null}
      {saved ? (
        <p role="status" className="rounded-xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-brand-dark">
          Class published. Share it with your students: /classes/{saved}
        </p>
      ) : null}

      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
        {submitting ? "Publishing…" : "Publish class"}
      </button>
    </form>
  );
}
