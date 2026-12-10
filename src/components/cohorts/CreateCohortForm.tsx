"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COHORT_RULES } from "@/config/cohorts";
import { postJson, type ApiFieldErrors } from "@/lib/client-api";

type Course = { id: string; courseName: string };

export function CreateCohortForm({
  courses,
  minDate,
  maxDate,
}: {
  courses: Course[];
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
  const [durationMinutes, setDuration] = useState("120");
  const [seatPrice, setSeatPrice] = useState("300");
  const [capacity, setCapacity] = useState(String(COHORT_RULES.maxCapacity));
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<ApiFieldErrors>({});
  const [saved, setSaved] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const price = Number(seatPrice);
  const seats = Number(capacity);
  const perSeatPayout = Number.isInteger(price)
    ? price - Math.floor((price * COHORT_RULES.commissionPercent) / 100)
    : null;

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
          <label htmlFor="cohort-price" className="label">৳ per seat</label>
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
            min={COHORT_RULES.minCapacity}
            max={COHORT_RULES.maxCapacity}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
          />
          {fieldError("capacity")}
        </div>
      </div>

      {perSeatPayout !== null && Number.isInteger(seats) && seats > 0 ? (
        <p className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
          You keep <strong className="text-ink">৳{perSeatPayout}</strong> per
          seat after the {COHORT_RULES.commissionPercent}% group-class
          commission, so a full class pays you{" "}
          <strong className="text-ink">৳{perSeatPayout * seats}</strong>. The
          class runs if at least {Math.min(COHORT_RULES.minSeatsToRun, seats)}{" "}
          students have paid {COHORT_RULES.fillDeadlineHours} hours before the
          start; otherwise we cancel it and refund everyone.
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
