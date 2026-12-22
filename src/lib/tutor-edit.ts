import type { TutorReviewCheckKey } from "@/lib/people";
import { dedupeCourses, type CourseRow, type TutorProfileInput } from "@/lib/validation/tutor";

/**
 * What an approved tutor asked to change (D084). Pure, so the tutor page, the
 * admin page and the service all agree on what "changed" means. Courses are
 * compared the way the save applies them: by name, ignoring case and order.
 */

export type TutorEditField = keyof TutorProfileInput;

export type TutorEditChange = {
  field: TutorEditField;
  label: string;
  before: string;
  after: string;
};

const LABELS: Record<TutorEditField, string> = {
  photoKey: "Profile photo",
  bio: "About",
  university: "University",
  department: "Department",
  year: "Current year",
  gender: "Gender",
  courses: "Courses",
  hourlyRate: "Hourly rate",
  meetLink: "Google Meet link",
  demoVideoKey: "Demo video",
};

/** The eye checks (D065) an admin repeats before approving each kind of change. */
const CHECKS: Partial<Record<TutorEditField, TutorReviewCheckKey[]>> = {
  photoKey: ["identity"],
  bio: ["contact"],
  university: ["university", "courses"],
  department: ["university", "courses"],
  year: ["courses"],
  courses: ["courses"],
  demoVideoKey: ["demo", "contact"],
};

function courseKey(rows: CourseRow[]): string {
  return dedupeCourses(rows)
    .map((c) => `${c.courseName.toLowerCase()}|${c.universityCode ?? ""}`)
    .sort()
    .join("\n");
}

function courseText(rows: CourseRow[]): string {
  return rows
    .map((c) => (c.universityCode ? `${c.courseName} (${c.universityCode})` : c.courseName))
    .join(", ");
}

function text(field: TutorEditField, input: TutorProfileInput): string {
  if (field === "courses") return courseText(input.courses);
  if (field === "hourlyRate") return `৳${input.hourlyRate}`;
  return String(input[field] ?? "");
}

export function diffTutorProfile(
  live: TutorProfileInput,
  proposed: TutorProfileInput,
): TutorEditChange[] {
  return (Object.keys(LABELS) as TutorEditField[])
    .filter((field) =>
      field === "courses"
        ? courseKey(live.courses) !== courseKey(proposed.courses)
        : (live[field] ?? "") !== (proposed[field] ?? ""),
    )
    .map((field) => ({
      field,
      label: LABELS[field],
      before: text(field, live),
      after: text(field, proposed),
    }));
}

export function checksForChanges(
  changes: readonly TutorEditChange[],
): TutorReviewCheckKey[] {
  return [...new Set(changes.flatMap((change) => CHECKS[change.field] ?? []))];
}
