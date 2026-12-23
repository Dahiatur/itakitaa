"use client";

import { ArrowSquareOut, Check, Circle, Plus, Trash } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar, Badge } from "@/components/kit";
import { MediaUploadField } from "@/components/tutor/MediaUploadField";
import { COURSE_SUGGESTIONS } from "@/config/courses";
import { UNIVERSITIES } from "@/config/universities";
import { postJson } from "@/lib/client-api";
import { changeSection, type TutorChangeItem, type TutorChangeSection } from "@/lib/tutor-changes";
import {
  MAX_BIO_LENGTH,
  MAX_COURSES,
  MAX_HOURLY_RATE,
  MIN_BIO_LENGTH,
  MIN_HOURLY_RATE,
  tutorProfileSchema,
} from "@/lib/validation/tutor";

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
type SubmitResponse = {
  profile: { id: string; status: string };
  message: string;
};

const OUTCOME_NOTES = {
  sent: "Sent for review. Your live profile stays as it is until we approve the changes.",
  withdrawn: "That matches your live profile, so we took your waiting change back.",
  unchanged: "Nothing has changed yet, so there's nothing to review.",
} as const;

const YEARS = ["1st", "2nd", "3rd", "4th", "5th", "6th"];

export function TutorProfileForm(props: {
  initial: TutorProfileFormInitial;
  rejectionReason?: string | null;
  /** Sections an admin asked to have changed (D091). */
  asks?: TutorChangeItem[];
  askMessage?: string | null;
  /** An approved tutor: changes go to review, the live profile stays (D084). */
  live?: boolean;
  /** A change is waiting for an admin. */
  waiting?: boolean;
  /** The profile has been saved at least once. */
  saved?: boolean;
  publicHref?: string | null;
}) {
  const router = useRouter();
  const { initial, live } = props;

  const [bio, setBio] = useState(initial.bio);
  const [rate, setRate] = useState(String(initial.hourlyRate));
  const [meetLink, setMeetLink] = useState(initial.meetLink);
  const [university, setUniversity] = useState(initial.university);
  const [department, setDepartment] = useState(initial.department);
  const [year, setYear] = useState(initial.year ? String(initial.year) : "");
  const [gender, setGender] = useState(initial.gender);
  const [photoKey, setPhotoKey] = useState(initial.photoKey);
  const [photoUrl, setPhotoUrl] = useState(initial.photoUrl);
  const [videoKey, setVideoKey] = useState(initial.demoVideoKey);
  const [videoUrl, setVideoUrl] = useState(initial.demoVideoUrl);

  const nextCourseId = useRef(Math.max(initial.courses.length, 1));
  const [courses, setCourses] = useState(() =>
    (initial.courses.length > 0 ? initial.courses : [{ courseName: "", universityCode: "" }]).map(
      (course, id) => ({ id, courseName: course.courseName, universityCode: course.universityCode || "" }),
    ),
  );

  const [busy, setBusy] = useState<"save" | "submit" | null>(null);
  const [uploads, setUploads] = useState({ photo: false, video: false });
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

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
        .filter((course) => course.courseName.trim().length > 0)
        .map(({ courseName, universityCode }) => ({ courseName, universityCode })),
    };
  }

  // What was last saved or sent, to tell the tutor what would be lost.
  const current = JSON.stringify(buildPayload());
  const [baseline, setBaseline] = useState(current);
  const dirty = current !== baseline;
  const uploading = uploads.photo || uploads.video;
  const locked = busy !== null;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function showErrors(errors: Record<string, string>) {
    // Blank course rows are not sent, so map error positions back to the rows.
    const sent = courses.flatMap((course, index) => (course.courseName.trim() ? [index] : []));
    const mapped: Record<string, string> = {};
    for (const [key, message] of Object.entries(errors)) {
      const match = /^courses\.(\d+)(\..+)$/.exec(key);
      mapped[match ? `courses.${sent[Number(match[1])] ?? 0}${match[2]}` : key] = message;
    }
    setFieldErrors(mapped);
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]');
      first?.scrollIntoView({ block: "center" });
      first?.focus({ preventScroll: true });
    });
  }

  async function persist(): Promise<ProfileResponse | null> {
    setFormError(null);
    setFieldErrors({});
    setNotice(null);

    const snapshot = current;
    const parsed = tutorProfileSchema.safeParse(buildPayload());
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "form";
        if (!errors[key]) errors[key] = issue.message;
      }
      setFormError("Please fix the highlighted details first.");
      showErrors(errors);
      return null;
    }

    const result = await postJson<ProfileResponse>("/api/tutor/profile", parsed.data);
    if (!result.ok) {
      setFormError(result.error.message);
      showErrors(result.error.fields ?? {});
      return null;
    }

    setBaseline(snapshot);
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

    const submitted = await postJson<SubmitResponse>("/api/tutor/profile/submit", {});
    setBusy(null);
    if (!submitted.ok) {
      // The draft saved even though the submit didn't go through.
      setFormError([submitted.error.message, submitted.error.fields?.form].filter(Boolean).join(" "));
      showErrors(submitted.error.fields ?? {});
      router.refresh();
      return;
    }

    router.push("/tutor/profile?submitted=1");
    router.refresh();
  }

  const asks = props.asks ?? [];
  const asked = (...keys: TutorChangeSection[]) => asks.some((a) => keys.includes(a.section));
  /** The admin's note, next to the thing it is about. */
  function askNote(key: TutorChangeSection) {
    const item = asks.find((a) => a.section === key);
    return item ? (
      <p className="rounded-xl border border-margin/30 bg-margin-soft px-3 py-2 text-sm leading-6 text-margin-text">
        <span className="font-semibold">Change asked:</span> {item.note}
      </p>
    ) : null;
  }

  const shape = tutorProfileSchema.shape;
  const checklist = [
    { href: "#about", label: "Photo", done: Boolean(photoKey), asked: asked("photo") },
    { href: "#about", label: "About you", done: shape.bio.safeParse(bio).success, asked: asked("about") },
    {
      href: "#studies",
      label: "Your studies",
      asked: asked("studies"),
      done:
        shape.university.safeParse(university).success &&
        shape.department.safeParse(department).success &&
        Boolean(year) &&
        Boolean(gender),
    },
    {
      href: "#courses",
      label: "Courses",
      done: courses.some((c) => c.courseName.trim().length >= 2),
      asked: asked("courses"),
    },
    {
      href: "#rate-link",
      label: "Rate and Meet link",
      asked: asked("rate", "meetLink"),
      done: shape.hourlyRate.safeParse(rate).success && shape.meetLink.safeParse(meetLink).success,
    },
    { href: "#video", label: "Demo video", done: Boolean(videoKey), asked: asked("video") },
  ];
  const ready = checklist.filter((item) => item.done && !item.asked).length;

  const status = dirty
    ? live
      ? "You have changes that aren't sent yet."
      : "You have unsaved changes."
    : live
      ? props.waiting
        ? "Your changes are waiting for review."
        : props.rejectionReason || asks.length > 0
          ? "Make the changes asked for, then send them."
          : "No changes yet."
      : props.saved
        ? "Everything is saved."
        : "Not saved yet.";

  /** Ties an input to its hint and error for screen readers. */
  function aria(name: string, id: string) {
    const error = fieldErrors[name];
    return {
      id,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error ? `${id}-error` : `${id}-hint`,
    };
  }

  function errorText(name: string, id: string) {
    return fieldErrors[name] ? (
      <p id={`${id}-error`} className="mt-1 text-sm text-danger">
        {fieldErrors[name]}
      </p>
    ) : null;
  }

  return (
    <form
      className="mt-6 grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8"
      onSubmit={(event) => event.preventDefault()}
      noValidate
    >
      <aside className="card min-w-0 p-5 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
        <div className="flex items-center gap-3 lg:flex-col lg:text-center">
          <Avatar name={initial.name} photoUrl={photoUrl} className="size-18 rounded-full border border-rule" />
          <div className="min-w-0 lg:w-full">
            <p className="truncate font-display text-title font-bold">{initial.name}</p>
            <p className="truncate text-small text-muted">
              {[department, university].filter(Boolean).join(" · ") || initial.email}
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 lg:justify-center">
              <Badge tone={live ? "brand" : "neutral"}>{live ? "Live" : "Not live yet"}</Badge>
              <span className="text-small font-semibold">৳{rate || "–"} / hr</span>
            </p>
          </div>
        </div>

        <details className="group mt-4 border-t border-rule pt-3 lg:hidden">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold">
            <span>
              {ready} of {checklist.length} parts ready
            </span>
            <span className="text-ballpoint group-open:hidden">Show</span>
            <span className="hidden text-ballpoint group-open:inline">Hide</span>
          </summary>
          <Checklist items={checklist} />
        </details>
        <div className="mt-4 hidden border-t border-rule pt-3 lg:block">
          <p className="text-sm font-semibold">
            {ready} of {checklist.length} parts ready
          </p>
          <Checklist items={checklist} />
        </div>

        {props.saved ? (
          <div className="mt-3 border-t border-rule pt-3 text-sm">
            <Link
              href={props.publicHref ?? "/tutor/preview"}
              // A new tab keeps unsaved edits on this page.
              target="_blank"
              className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ballpoint hover:underline"
            >
              <ArrowSquareOut aria-hidden className="size-4" />
              {props.publicHref ? "See your public page" : "Preview your profile"}
            </Link>
            {dirty ? <p className="text-small text-muted">Your unsent edits aren&apos;t on it.</p> : null}
          </div>
        ) : null}
      </aside>

      <div className="min-w-0 max-w-3xl space-y-5">
        {asks.length > 0 || props.rejectionReason ? (
          <div className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm leading-6 text-danger">
            <p className="font-semibold">Our team has asked for changes.</p>
            {asks.length > 0 ? (
              <ul className="mt-1">
                {asks.map((item) => (
                  <li key={item.section}>
                    <a
                      href={changeSection(item.section).anchor}
                      className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                    >
                      {changeSection(item.section).label}
                    </a>
                    <span className="block">{item.note}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {props.askMessage ? <p className="mt-1">{props.askMessage}</p> : null}
            {props.rejectionReason ? <p className="mt-1 whitespace-pre-line">{props.rejectionReason}</p> : null}
            <p className="mt-1">Please update your profile and send it again when you&apos;re ready.</p>
          </div>
        ) : null}

        <Section id="about" title="Photo and about you" intro="The first things a student looks at.">
          <div data-invalid={fieldErrors.photoKey ? true : undefined} tabIndex={-1}>
            <MediaUploadField
              kind="photo"
              label="Profile photo"
              hint="A clear, friendly photo of your face."
              valueKey={photoKey}
              valueUrl={photoUrl}
              disabled={locked}
              onBusyChange={(photo) => setUploads((u) => ({ ...u, photo }))}
              onChange={(value) => {
                setPhotoKey(value.key);
                setPhotoUrl(value.url);
              }}
            />
            {errorText("photoKey", "photo")}
          </div>
          {askNote("photo")}

          <div>
            <label htmlFor="bio" className="label">
              A little about you
            </label>
            <textarea
              {...aria("bio", "bio")}
              className="field min-h-36 resize-y"
              value={bio}
              disabled={locked}
              onChange={(event) => setBio(event.target.value)}
              placeholder="I'm a 3rd-year EEE student at SUST. I like breaking hard chapters into small steps, and I always start with what you already know."
              maxLength={MAX_BIO_LENGTH}
            />
            <div className="mt-1 flex items-start justify-between gap-3 text-small text-muted">
              <p id="bio-hint">How you teach, and what a student can expect.</p>
              <span className="shrink-0 tabular-nums">
                {bio.trim().length < MIN_BIO_LENGTH
                  ? `${MIN_BIO_LENGTH - bio.trim().length} more to go`
                  : `${bio.length}/${MAX_BIO_LENGTH}`}
              </span>
            </div>
            {errorText("bio", "bio")}
          </div>
          {askNote("about")}
        </Section>

        <Section id="studies" title="Your studies">
          {askNote("studies")}
          <div>
            <label htmlFor="university" className="label">
              University
            </label>
            <input
              {...aria("university", "university")}
              className="field"
              value={university}
              disabled={locked}
              onChange={(event) => setUniversity(event.target.value)}
              list="university-suggestions"
              placeholder="Shahjalal University of Science and Technology"
            />
            <datalist id="university-suggestions">
              {UNIVERSITIES.map((item) => (
                <option key={item.shortName} value={item.name} />
              ))}
            </datalist>
            {errorText("university", "university")}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="department" className="label">
                Department
              </label>
              <input
                {...aria("department", "department")}
                className="field"
                value={department}
                disabled={locked}
                onChange={(event) => setDepartment(event.target.value)}
                placeholder="EEE"
              />
              {errorText("department", "department")}
            </div>
            <div>
              <label htmlFor="year" className="label">
                Current year
              </label>
              <select
                {...aria("year", "year")}
                className="field"
                value={year}
                disabled={locked}
                onChange={(event) => setYear(event.target.value)}
              >
                <option value="">Select</option>
                {YEARS.map((label, index) => (
                  <option key={label} value={index + 1}>
                    {label} year
                  </option>
                ))}
              </select>
              {errorText("year", "year")}
            </div>
            <div>
              <label htmlFor="gender" className="label">
                Gender
              </label>
              <select
                {...aria("gender", "gender")}
                className="field"
                value={gender}
                disabled={locked}
                onChange={(event) => setGender(event.target.value as TutorProfileFormInitial["gender"])}
              >
                <option value="">Select one</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
              {errorText("gender", "gender")}
            </div>
          </div>
          <p id="gender-hint" className="text-small text-muted">
            Gender is only used for the female or male tutor filter.
          </p>
        </Section>

        <Section
          id="courses"
          title="Courses you teach"
          intro={`Courses you've taken and can explain clearly, up to ${MAX_COURSES}.`}
        >
          {askNote("courses")}
          <ul className="space-y-3">
            {courses.map((course, index) => {
              const name = `courses.${index}.courseName`;
              const code = `courses.${index}.universityCode`;
              const update = (patch: { courseName?: string; universityCode?: string }) =>
                setCourses((rows) => rows.map((row) => (row.id === course.id ? { ...row, ...patch } : row)));
              return (
                <li
                  key={course.id}
                  className="grid grid-cols-[minmax(0,1fr)_2.75rem] items-end gap-2 border-b border-rule pb-3 last:border-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_9rem_2.75rem]"
                >
                  <div className="col-span-2 sm:col-span-1">
                    <label htmlFor={`course-name-${course.id}`} className="label">
                      Course {index + 1}
                    </label>
                    <input
                      id={`course-name-${course.id}`}
                      aria-invalid={fieldErrors[name] ? true : undefined}
                      aria-describedby={fieldErrors[name] ? `course-error-${course.id}` : undefined}
                      className="field"
                      value={course.courseName}
                      disabled={locked}
                      onChange={(event) => update({ courseName: event.target.value })}
                      list="course-suggestions"
                      placeholder="Electrical Circuits I"
                    />
                  </div>
                  <div>
                    <label htmlFor={`course-code-${course.id}`} className="label text-muted">
                      Code (optional)
                    </label>
                    <input
                      id={`course-code-${course.id}`}
                      aria-invalid={fieldErrors[code] ? true : undefined}
                      aria-describedby={fieldErrors[code] ? `course-error-${course.id}` : undefined}
                      className="field"
                      value={course.universityCode}
                      disabled={locked}
                      onChange={(event) => update({ universityCode: event.target.value })}
                      placeholder="EEE 101"
                    />
                  </div>
                  <button
                    type="button"
                    className="press flex size-11 items-center justify-center rounded-xl text-muted hover:bg-margin-soft hover:text-margin-text disabled:opacity-40"
                    aria-label={`Remove ${course.courseName.trim() || `course ${index + 1}`}`}
                    disabled={courses.length <= 1 || locked}
                    onClick={() => {
                      setFieldErrors({});
                      setCourses((rows) => rows.filter((row) => row.id !== course.id));
                      document.getElementById("add-course")?.focus();
                    }}
                  >
                    <Trash aria-hidden className="size-5" />
                  </button>
                  {fieldErrors[name] || fieldErrors[code] ? (
                    <p id={`course-error-${course.id}`} className="col-span-full text-sm text-danger">{fieldErrors[name] || fieldErrors[code]}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <datalist id="course-suggestions">
            {COURSE_SUGGESTIONS.map((course) => (
              <option key={course} value={course} />
            ))}
          </datalist>
          <button
            id="add-course"
            type="button"
            className="btn-secondary min-h-11 px-3 py-2 text-sm"
            disabled={courses.length >= MAX_COURSES || locked}
            onClick={() => {
              const id = nextCourseId.current++;
              setCourses((rows) => [...rows, { id, courseName: "", universityCode: "" }]);
            }}
          >
            <Plus aria-hidden className="size-4" /> Add course
          </button>
          {fieldErrors.courses ? (
            <div data-invalid tabIndex={-1}>
              {errorText("courses", "courses")}
            </div>
          ) : null}
        </Section>

        <Section id="rate-link" title="Rate and Meet link">
          <div className="max-w-48">
            <label htmlFor="rate" className="label">
              Hourly rate (৳)
            </label>
            <input
              {...aria("hourlyRate", "rate")}
              type="number"
              inputMode="numeric"
              min={MIN_HOURLY_RATE}
              max={MAX_HOURLY_RATE}
              step={1}
              className="field"
              value={rate}
              disabled={locked}
              onChange={(event) => setRate(event.target.value)}
            />
          </div>
          <div>
            <p id="rate-hint" className="-mt-3 text-small text-muted">
              ৳{MIN_HOURLY_RATE} to ৳{MAX_HOURLY_RATE}, in whole taka.
            </p>
            {errorText("hourlyRate", "rate")}
          </div>
          {askNote("rate")}
          <div>
            <label htmlFor="meet-link" className="label">
              Your personal Google Meet link
            </label>
            <input
              {...aria("meetLink", "meet-link")}
              type="url"
              className="field"
              value={meetLink}
              disabled={locked}
              onChange={(event) => setMeetLink(event.target.value)}
              placeholder="https://meet.google.com/abc-defg-hij"
              autoComplete="off"
            />
            <p id="meet-link-hint" className="mt-1 text-small text-muted">
              In Google Meet, choose New meeting, then Create a link for later. Students see it only after their
              payment is confirmed.
            </p>
            {errorText("meetLink", "meet-link")}
          </div>
          {askNote("meetLink")}
        </Section>

        <Section id="video" title="Demo video" intro="Introduce yourself and solve one small example. A phone recording is fine.">
          {askNote("video")}
          <div data-invalid={fieldErrors.demoVideoKey ? true : undefined} tabIndex={-1}>
            <MediaUploadField
              kind="video"
              label="Your video"
              hint="60 to 90 seconds is plenty."
              valueKey={videoKey}
              valueUrl={videoUrl}
              disabled={locked}
              onBusyChange={(video) => setUploads((u) => ({ ...u, video }))}
              onChange={(value) => {
                setVideoKey(value.key);
                setVideoUrl(value.url);
              }}
            />
            {errorText("demoVideoKey", "video-upload")}
          </div>
        </Section>

        {/* Stays in reach while scrolling; above the phone's bottom bar. */}
        <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 rounded-card border border-rule bg-paper p-2 shadow-lift md:bottom-4 md:p-4">
          {formError ? (
            <div role="alert" className="error-box mb-2 py-2 md:mb-3">
              {formError}
            </div>
          ) : null}
          {notice && !dirty ? (
            <div role="status" className="success-box mb-2 py-2 md:mb-3">
              {notice}
            </div>
          ) : null}
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            {/* On a phone the line only shows when there is something to say. */}
            <p
              className={dirty || uploading || props.waiting || props.rejectionReason || asks.length > 0 ? "px-1 text-small text-muted" : "sr-only sm:not-sr-only sm:text-small sm:text-muted"}
              role="status"
            >
              {uploading ? "Uploading your file…" : status}
            </p>
            <div className="flex gap-2">
              {live ? (
                <button
                  type="button"
                  className="btn-primary flex-1 sm:flex-none"
                  disabled={locked || uploading}
                  onClick={() => void handleSendChanges()}
                >
                  {busy === "submit" ? "Sending…" : "Send changes for review"}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn-secondary flex-1 sm:flex-none"
                    disabled={locked || uploading}
                    onClick={() => void handleSave()}
                  >
                    {busy === "save" ? "Saving…" : "Save draft"}
                  </button>
                  <button
                    type="button"
                    className="btn-primary flex-1 sm:flex-none"
                    disabled={locked || uploading}
                    onClick={() => void handleSubmit()}
                  >
                    {busy === "submit" ? "Sending…" : "Submit for review"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

function Checklist({ items }: { items: Array<{ href: string; label: string; done: boolean; asked: boolean }> }) {
  return (
    <ul className="mt-1">
      {items.map((item) => (
        <li key={item.label}>
          <a href={item.href} className="flex min-h-11 items-center gap-2.5 rounded-lg text-sm hover:text-ballpoint lg:min-h-9">
            {item.done && !item.asked ? (
              <Check aria-hidden weight="bold" className="size-4 text-ballpoint" />
            ) : (
              <Circle aria-hidden className="size-4 text-margin-text" />
            )}
            <span className="flex-1">{item.label}</span>
            {item.asked ? (
              <span className="text-small text-margin-text">Change asked</span>
            ) : item.done ? (
              <span className="sr-only">done</span>
            ) : (
              <span className="text-small text-margin-text">To do</span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Section(props: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={props.id} aria-labelledby={`${props.id}-title`} className="card scroll-mt-24 space-y-4 p-5 sm:p-6">
      <div>
        <h2 id={`${props.id}-title`} className="text-title font-bold">
          {props.title}
        </h2>
        {props.intro ? <p className="mt-0.5 text-sm text-muted">{props.intro}</p> : null}
      </div>
      {props.children}
    </section>
  );
}
