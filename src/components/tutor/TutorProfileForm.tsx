"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COURSE_SUGGESTIONS } from "@/config/courses";
import { UNIVERSITIES } from "@/config/universities";
import { postJson } from "@/lib/client-api";
import {
  MAX_BIO_LENGTH,
  MAX_HOURLY_RATE,
  MIN_HOURLY_RATE,
  tutorProfileSchema,
} from "@/lib/validation/tutor";
import { MediaUploadField } from "@/components/tutor/MediaUploadField";

export type TutorProfileFormInitial = {
  name: string;
  email: string;
  bio: string;
  hourlyRate: number;
  meetLink: string;
  university: string;
  department: string;
  year: number | null;
  gender: "MALE" | "FEMALE" | "OTHER" | "";
  photoKey: string | null;
  photoUrl: string | null;
  demoVideoKey: string | null;
  demoVideoUrl: string | null;
  courses: Array<{ courseName: string; universityCode?: string | null }>;
};

type ProfileResponse = {
  profile: { id: string; slug: string; status: string };
  outcome?: "sent" | "withdrawn" | "unchanged";
};

const OUTCOME_NOTES = {
  sent: "Sent for review. Your live profile stays as it is until we approve the changes.",
  withdrawn: "That matches your live profile, so we took your waiting change back.",
  unchanged: "Nothing has changed yet, so there's nothing to review.",
} as const;
type SubmitResponse = {
  profile: { id: string; status: string };
  message: string;
};

export function TutorProfileForm(props: {
  initial: TutorProfileFormInitial;
  rejectionReason?: string | null;
  /** An approved tutor: changes go to review, the live profile stays (D084). */
  live?: boolean;
}) {
  const router = useRouter();
  const { initial } = props;

  const [bio, setBio] = useState(initial.bio);
  const [rate, setRate] = useState(String(initial.hourlyRate));
  const [meetLink, setMeetLink] = useState(initial.meetLink);
  const [university, setUniversity] = useState(initial.university);
  const [department, setDepartment] = useState(initial.department);
  const [year, setYear] = useState(initial.year ? String(initial.year) : "");
  const [gender, setGender] = useState(initial.gender);

  const [photoKey, setPhotoKey] = useState<string | null>(initial.photoKey);
  const [photoUrl, setPhotoUrl] = useState<string | null>(initial.photoUrl);
  const [videoKey, setVideoKey] = useState<string | null>(
    initial.demoVideoKey,
  );
  const [videoUrl, setVideoUrl] = useState<string | null>(
    initial.demoVideoUrl,
  );

  const [courses, setCourses] = useState(
    initial.courses.length > 0
      ? initial.courses.map((course) => ({
          courseName: course.courseName,
          universityCode: course.universityCode || "",
        }))
      : [{ courseName: "", universityCode: "" }],
  );

  const [busy, setBusy] = useState<"save" | "submit" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  function errorFor(name: string): string | undefined {
    return fieldErrors[name];
  }

  function updateCourse(
    index: number,
    patch: Partial<{ courseName: string; universityCode: string }>,
  ) {
    setCourses((current) =>
      current.map((course, courseIndex) =>
        courseIndex === index ? { ...course, ...patch } : course,
      ),
    );
  }

  function buildPayload() {
    return {
      bio,
      hourlyRate: rate,
      meetLink,
      university,
      department,
      year,
      gender: gender || undefined,
      photoKey,
      demoVideoKey: videoKey,
      courses: courses
        .map((course) => ({
          courseName: course.courseName,
          universityCode: course.universityCode,
        }))
        .filter((course) => course.courseName.trim().length > 0),
    };
  }

  async function persist(): Promise<ProfileResponse | null> {
    setFormError(null);
    setFieldErrors({});
    setNotice(null);

    const parsed = tutorProfileSchema.safeParse(buildPayload());
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "form";
        if (!errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      setFormError("Some details need attention. Please check the notes below.");
      return null;
    }

    const result = await postJson<ProfileResponse>(
      "/api/tutor/profile",
      parsed.data,
    );

    if (!result.ok) {
      setFormError(result.error.message);
      setFieldErrors(result.error.fields ?? {});
      return null;
    }

    return result.data;
  }

  async function handleSendChanges() {
    setBusy("submit");
    const saved = await persist();
    setBusy(null);
    if (!saved?.outcome) return;
    setNotice(OUTCOME_NOTES[saved.outcome]);
    router.refresh();
      }

  async function handleSave() {
    setBusy("save");
    const saved = await persist();
    setBusy(null);
    if (!saved) return;

    setNotice("Draft saved. You can return and finish it at any time.");
    router.refresh();
  }

  async function handleSubmit() {
    setBusy("submit");
    const saved = await persist();
    if (!saved) {
      setBusy(null);
      return;
    }

    const submitted = await postJson<SubmitResponse>(
      "/api/tutor/profile/submit",
      {},
    );
    setBusy(null);

    if (!submitted.ok) {
      setFormError(submitted.error.message);
      setFieldErrors(submitted.error.fields ?? {});
      return;
    }

    router.push("/tutor/profile?submitted=1");
    router.refresh();
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => event.preventDefault()}
      noValidate
    >
      {props.rejectionReason ? (
        <div className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm leading-6 text-danger">
          <p className="font-semibold">Our team has requested changes.</p>
          <p className="mt-1">{props.rejectionReason}</p>
          <p className="mt-1">
            Please update your profile and send it again when you&apos;re ready.
          </p>
        </div>
      ) : null}

      {formError && !props.live ? <div className="error-box">{formError}</div> : null}
      {notice && !props.live ? <div className="success-box">{notice}</div> : null}

      <section className="card p-5">
        <h2 className="text-lg font-bold">The basics</h2>
        <p className="mt-1 text-sm text-muted">
          You&apos;re signed in as <strong>{initial.name}</strong> ({initial.email}).
        </p>

        <div className="mt-4">
          <MediaUploadField
            kind="photo"
            label="Profile photo"
            hint="A clear, friendly photo helps students trust you."
            valueKey={photoKey}
            valueUrl={photoUrl}
            disabled={busy !== null}
            onChange={(value) => {
              setPhotoKey(value.key);
              setPhotoUrl(value.url);
            }}
          />
          {errorFor("photoKey") ? (
            <p className="mt-1 text-sm text-danger">{errorFor("photoKey")}</p>
          ) : null}
        </div>

        <div className="mt-5">
          <label htmlFor="bio" className="label">
            A little about you
          </label>
          <textarea
            id="bio"
            className="field min-h-32 resize-y"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            placeholder="I'm a 3rd-year EEE student at SUST. I like breaking hard chapters into small steps, and I always start with what you already know."
            maxLength={MAX_BIO_LENGTH}
          />
          <div className="mt-1 flex items-start justify-between gap-3">
            <p className="text-xs leading-5 text-muted">
              Describe how you teach and what a student can expect from a
              session.
            </p>
            <span className="shrink-0 text-xs text-muted">
              {bio.length}/{MAX_BIO_LENGTH}
            </span>
          </div>
          {errorFor("bio") ? (
            <p className="mt-1 text-sm text-danger">{errorFor("bio")}</p>
          ) : null}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-bold">Your studies</h2>

        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="university" className="label">
              University
            </label>
            <input
              id="university"
              className="field"
              value={university}
              onChange={(event) => setUniversity(event.target.value)}
              list="university-suggestions"
              placeholder="Shahjalal University of Science and Technology"
            />
            <datalist id="university-suggestions">
              {UNIVERSITIES.map((item) => (
                <option key={item.shortName} value={item.name} />
              ))}
            </datalist>
            {errorFor("university") ? (
              <p className="mt-1 text-sm text-danger">
                {errorFor("university")}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="department" className="label">
                Department
              </label>
              <input
                id="department"
                className="field"
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                placeholder="EEE"
              />
              {errorFor("department") ? (
                <p className="mt-1 text-sm text-danger">
                  {errorFor("department")}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="year" className="label">
                Current year
              </label>
              <select
                id="year"
                className="field"
                value={year}
                onChange={(event) => setYear(event.target.value)}
              >
                <option value="">Select</option>
                <option value="1">1st year</option>
                <option value="2">2nd year</option>
                <option value="3">3rd year</option>
                <option value="4">4th year</option>
                <option value="5">5th year</option>
                <option value="6">6th year</option>
              </select>
              {errorFor("year") ? (
                <p className="mt-1 text-sm text-danger">{errorFor("year")}</p>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor="gender" className="label">
              Gender
            </label>
            <select
              id="gender"
              className="field"
              value={gender}
              onChange={(event) =>
                setGender(
                  event.target.value as TutorProfileFormInitial["gender"],
                )
              }
            >
              <option value="">Select one</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
            </select>
            <p className="mt-1 text-xs leading-5 text-muted">
              Students can filter for female tutors. We never show this publicly
              beyond that filter.
            </p>
            {errorFor("gender") ? (
              <p className="mt-1 text-sm text-danger">{errorFor("gender")}</p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-bold">Courses you teach</h2>
        <p className="mt-1 text-sm text-muted">
          Pick the courses you&apos;ve taken and can explain clearly. You can add
          up to 12.
        </p>

        <div className="mt-4 space-y-3">
          {courses.map((course, index) => (
            <div
              key={index}
              className="rounded-xl border border-line bg-cream/60 p-3"
            >
              <label
                htmlFor={`course-name-${index}`}
                className="label text-xs uppercase tracking-wide text-muted"
              >
                Course {index + 1}
              </label>
              <input
                id={`course-name-${index}`}
                className="field"
                value={course.courseName}
                onChange={(event) =>
                  updateCourse(index, { courseName: event.target.value })
                }
                list="course-suggestions"
                placeholder="Electrical Circuits I"
              />

              <div className="mt-2 flex items-end gap-2">
                <div className="flex-1">
                  <label
                    htmlFor={`course-code-${index}`}
                    className="label text-xs text-muted"
                  >
                    Course code (optional)
                  </label>
                  <input
                    id={`course-code-${index}`}
                    className="field py-2"
                    value={course.universityCode}
                    onChange={(event) =>
                      updateCourse(index, { universityCode: event.target.value })
                    }
                    placeholder="EEE 101"
                  />
                </div>
                <button
                  type="button"
                  className="btn-ghost min-h-10 px-3 py-2 text-sm"
                  disabled={courses.length <= 1 || busy !== null}
                  onClick={() =>
                    setCourses((current) =>
                      current.filter((_, courseIndex) => courseIndex !== index),
                    )
                  }
                >
                  Remove
                </button>
              </div>

              {errorFor(`courses.${index}.courseName`) ? (
                <p className="mt-1 text-sm text-danger">
                  {errorFor(`courses.${index}.courseName`)}
                </p>
              ) : null}
              {errorFor(`courses.${index}.universityCode`) ? (
                <p className="mt-1 text-sm text-danger">
                  {errorFor(`courses.${index}.universityCode`)}
                </p>
              ) : null}
            </div>
          ))}
        </div>

        <datalist id="course-suggestions">
          {COURSE_SUGGESTIONS.map((course) => (
            <option key={course} value={course} />
          ))}
        </datalist>

        <button
          type="button"
          className="btn-secondary mt-3 min-h-10 px-3 py-2 text-sm"
          disabled={courses.length >= 12 || busy !== null}
          onClick={() =>
            setCourses((current) => [
              ...current,
              { courseName: "", universityCode: "" },
            ])
          }
        >
          + Add another course
        </button>

        {errorFor("courses") ? (
          <p className="mt-2 text-sm text-danger">{errorFor("courses")}</p>
        ) : null}
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-bold">Rate and meeting link</h2>

        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="rate" className="label">
              Hourly rate (৳)
            </label>
            <input
              id="rate"
              type="number"
              inputMode="numeric"
              min={MIN_HOURLY_RATE}
              max={MAX_HOURLY_RATE}
              step={1}
              className="field"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
            />
            <p className="mt-1 text-xs leading-5 text-muted">
              ৳{MIN_HOURLY_RATE}–৳{MAX_HOURLY_RATE} per hour, in whole taka. You
              can change it later.
            </p>
            {errorFor("hourlyRate") ? (
              <p className="mt-1 text-sm text-danger">
                {errorFor("hourlyRate")}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="meet-link" className="label">
              Your personal Google Meet link
            </label>
            <input
              id="meet-link"
              type="url"
              className="field"
              value={meetLink}
              onChange={(event) => setMeetLink(event.target.value)}
              placeholder="https://meet.google.com/abc-defg-hij"
              autoComplete="off"
            />
            <p className="mt-1 text-xs leading-5 text-muted">
              Open Google Meet → New meeting → Create a link for later. Paste
              the whole https://meet.google.com/… link here. Students never see
              it until their payment is confirmed.
            </p>
            {errorFor("meetLink") ? (
              <p className="mt-1 text-sm text-danger">{errorFor("meetLink")}</p>
            ) : null}
          </div>

          <div className="border-t border-line pt-4">
            <MediaUploadField
              kind="video"
              label="Short demo video"
              hint="60–90 seconds is plenty: introduce yourself and solve one small example. A phone recording is fine."
              valueKey={videoKey}
              valueUrl={videoUrl}
              disabled={busy !== null}
              onChange={(value) => {
                setVideoKey(value.key);
                setVideoUrl(value.url);
              }}
            />
            {errorFor("demoVideoKey") ? (
              <p className="mt-1 text-sm text-danger">
                {errorFor("demoVideoKey")}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {props.live ? (
        <div className="card p-5">
          {formError ? <div className="error-box mb-3">{formError}</div> : null}
          {notice ? <div className="success-box mb-3">{notice}</div> : null}
          <p className="text-sm leading-6 text-muted">
            Our team checks every change before students see it, and emails you
            when it&apos;s done. Your profile stays live meanwhile.
          </p>
          <button
            type="button"
            className="btn-primary mt-4 w-full sm:w-auto"
            disabled={busy !== null}
            onClick={() => void handleSendChanges()}
          >
            {busy === "submit" ? "Sending…" : "Send changes for review"}
          </button>
        </div>
      ) : (
        <div className="card p-5">
          <p className="text-sm leading-6 text-muted">
            You can save a draft at any time. Once you submit, our team will
            review your profile and email you when it is live or if changes are
            needed.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
            <button
              type="button"
              className="btn-primary w-full sm:w-auto"
              disabled={busy !== null}
              onClick={() => void handleSubmit()}
            >
              {busy === "submit" ? "Sending for review…" : "Submit for review"}
            </button>
            <button
              type="button"
              className="btn-secondary w-full sm:w-auto"
              disabled={busy !== null}
              onClick={() => void handleSave()}
            >
              {busy === "save" ? "Saving…" : "Save draft"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
