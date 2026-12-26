import { z } from "zod";

export const MIN_HOURLY_RATE = 150;
export const MAX_HOURLY_RATE = 350;
export const MIN_BIO_LENGTH = 60;
export const MAX_BIO_LENGTH = 1500;
export const MAX_COURSES = 12;
export const MEET_LINK_EXAMPLE = "https://meet.google.com/abc-defg-hij";

/**
 * Only Google Meet links are accepted. We deliberately reject lookalike hosts
 * (meet.google.com.evil.test), plain http, and empty paths.
 */
export function isValidMeetLink(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return false;
  }

  if (url.protocol !== "https:") return false;
  if (url.hostname !== "meet.google.com") return false;
  if (url.port) return false;
  if (url.username || url.password) return false;

  // Meet links are /abc-defg-hij, sometimes with /lookup/... or a query string.
  return /^\/[a-z0-9][a-z0-9-]*(\/[a-z0-9._-]+)*$/i.test(url.pathname);
}

export function normalizeCourseName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export type CourseRow = {
  courseName: string;
  universityCode?: string;
};

export function dedupeCourses(rows: CourseRow[]): CourseRow[] {
  const seen = new Set<string>();
  const result: CourseRow[] = [];

  for (const row of rows) {
    const courseName = normalizeCourseName(row.courseName);
    if (!courseName) continue;
    const key = courseName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const universityCode = (row.universityCode || "").trim().toUpperCase();
    result.push(
      universityCode ? { courseName, universityCode } : { courseName },
    );
  }

  return result;
}

const courseSchema = z.object({
  courseName: z
    .string()
    .trim()
    .min(2, "Course names need at least 2 characters.")
    .max(120, "That course name is a little too long."),
  universityCode: z
    .string()
    .trim()
    .max(24, "Course codes are usually short, like EEE 101.")
    .optional()
    .default(""),
});

export const tutorProfileSchema = z.object({
  bio: z
    .string()
    .trim()
    .min(
      MIN_BIO_LENGTH,
      "Tell students a little more — at least a couple of sentences (60 characters).",
    )
    .max(MAX_BIO_LENGTH, "That bio is a little too long. Keep it under 1500 characters."),
  hourlyRate: z.coerce
    .number({
      error: "Enter your hourly rate in whole taka.",
    })
    .int("Use a whole number of taka — no decimals.")
    .min(MIN_HOURLY_RATE, "The minimum hourly rate is ৳150.")
    .max(MAX_HOURLY_RATE, "The maximum hourly rate is ৳350."),
  meetLink: z
    .string()
    .trim()
    .min(1, "Add your personal Google Meet link.")
    .refine(isValidMeetLink, {
      message:
        "That should be your personal Google Meet link, starting with https://meet.google.com/.",
    }),
  university: z
    .string()
    .trim()
    .min(2, "Tell students which university you attend.")
    .max(140, "That university name is a little too long."),
  department: z
    .string()
    .trim()
    .min(2, "Which department are you in?")
    .max(120, "That department name is a little too long."),
  year: z.coerce
    .number()
    .int()
    .min(1, "Choose your current year.")
    .max(6, "Choose your current year."),
  gender: z.enum(["MALE", "FEMALE", "OTHER"], {
    error: "Please choose a gender.",
  }),
  photoKey: z
    .string()
    .trim()
    .max(300)
    .nullable()
    .optional()
    .transform((value) => value || null),
  demoVideoKey: z
    .string()
    .trim()
    .max(300)
    .nullable()
    .optional()
    .transform((value) => value || null),
  courses: z
    .array(courseSchema)
    .min(1, "Add at least one course you can teach.")
    .max(MAX_COURSES, `You can add up to ${MAX_COURSES} courses.`)
    .transform(dedupeCourses)
    .refine((rows) => rows.length >= 1, {
      message: "Add at least one course you can teach.",
    }),
});

export type TutorProfileInput = z.infer<typeof tutorProfileSchema>;

export const tutorRejectionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(
      10,
      "Give the tutor a clear reason (at least 10 characters) so they know what to fix.",
    )
    .max(600, "Keep the reason under 600 characters."),
  templateKey: z.string().trim().max(40).optional().nullable(),
});

export const tutorApprovalSchema = z.object({
  checks: z.array(z.string().trim().max(40)).max(20).default([]),
});

/** A new profile is approved for the exact version the admin read. */
export const tutorProfileApprovalSchema = tutorApprovalSchema.extend({
  version: z.iso.datetime(),
});

export const tutorStatusChangeSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "Write a short reason (at least 10 characters).")
    .max(600, "Keep the reason under 600 characters."),
});
