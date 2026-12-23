import { z } from "zod";
import type { TutorEditField } from "@/lib/tutor-edit";

/**
 * The parts of a tutor profile an admin can ask to have changed (D091), with a
 * ready-made note for each so asking takes one tick. Pure, shared by both sides.
 */
export const TUTOR_CHANGE_SECTIONS = [
  {
    key: "photo",
    label: "Profile photo",
    anchor: "#about",
    fields: ["photoKey"],
    note: "Please upload a clear, well-lit photo of your face.",
  },
  {
    key: "about",
    label: "About you",
    anchor: "#about",
    fields: ["bio"],
    note: "Please describe how you teach in clear sentences, with no phone number or social media.",
  },
  {
    key: "studies",
    label: "Your studies",
    anchor: "#studies",
    fields: ["university", "department", "year", "gender"],
    note: "Please check your university, department and year.",
  },
  {
    key: "courses",
    label: "Courses",
    anchor: "#courses",
    fields: ["courses"],
    note: "Please keep only courses you have completed and can explain clearly.",
  },
  {
    key: "rate",
    label: "Hourly rate",
    anchor: "#rate-link",
    fields: ["hourlyRate"],
    note: "Please check your hourly rate.",
  },
  {
    key: "meetLink",
    label: "Google Meet link",
    anchor: "#rate-link",
    fields: ["meetLink"],
    note: "Your Meet link didn't work for us. Please create a new one and paste it in.",
  },
  {
    key: "video",
    label: "Demo video",
    anchor: "#video",
    fields: ["demoVideoKey"],
    note: "Please record 60 to 90 seconds explaining one topic from your courses, with clear sound.",
  },
] as const satisfies ReadonlyArray<{
  key: string;
  label: string;
  anchor: string;
  fields: readonly TutorEditField[];
  note: string;
}>;

export type TutorChangeSection = (typeof TUTOR_CHANGE_SECTIONS)[number]["key"];
export type TutorChangeItem = { section: TutorChangeSection; note: string };

export const CHANGE_NOTE_MAX = 300;
export const CHANGE_MESSAGE_MAX = 500;

const itemSchema = z.object({
  section: z.enum(TUTOR_CHANGE_SECTIONS.map((s) => s.key)),
  note: z
    .string()
    .trim()
    .min(5, "Say what to fix for each section you tick.")
    .max(CHANGE_NOTE_MAX, `Keep each note under ${CHANGE_NOTE_MAX} characters.`),
});

export const tutorChangeRequestSchema = z.object({
  items: z
    .array(itemSchema)
    .min(1, "Tick at least one section.")
    .refine((items) => new Set(items.map((i) => i.section)).size === items.length, "Each section once."),
  message: z
    .string()
    .trim()
    .max(CHANGE_MESSAGE_MAX, `Keep the message under ${CHANGE_MESSAGE_MAX} characters.`)
    .optional(),
});

export type TutorChangeRequestInput = z.infer<typeof tutorChangeRequestSchema>;

export function parseChangeItems(value: unknown): TutorChangeItem[] {
  const parsed = z.array(itemSchema).safeParse(value);
  return parsed.success ? parsed.data : [];
}

export function changeSection(key: TutorChangeSection) {
  return TUTOR_CHANGE_SECTIONS.find((s) => s.key === key)!;
}

export function sectionLabels(items: readonly TutorChangeItem[]): string {
  return items.map((i) => changeSection(i.section).label).join(", ");
}

export function changeListText(items: readonly TutorChangeItem[], message?: string | null): string {
  const lines = items.map((i) => `${changeSection(i.section).label}: ${i.note}`);
  if (message) lines.push(message);
  return lines.join("\n");
}

/** Asked sections where none of the fields differ in what the tutor sent. */
export function unchangedSections(
  items: readonly TutorChangeItem[],
  changedFields: readonly string[],
): TutorChangeSection[] {
  const changed = new Set(changedFields);
  return items
    .map((i) => i.section)
    .filter((key) => !changeSection(key).fields.some((field) => changed.has(field)));
}
