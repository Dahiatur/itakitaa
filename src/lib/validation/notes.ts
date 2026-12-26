import { z } from "zod";
import { NOTE_LIMITS } from "@/config/notes";
import { containsPhoneOrEmail } from "@/lib/flags";

const NO_CONTACT = "Please leave phone numbers and email addresses out of the note.";
const noContact = (value: string) => !containsPhoneOrEmail(value);

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `Please keep ${label} under ${max} characters.`)
    .refine(noContact, NO_CONTACT)
    .optional()
    .transform((value) => (value ? value : null));

export const sessionNoteSchema = z.object({
  topics: z
    .string()
    .trim()
    .min(NOTE_LIMITS.topics.min, "Write a line or two on what you covered.")
    .max(NOTE_LIMITS.topics.max, `Please keep this under ${NOTE_LIMITS.topics.max} characters.`)
    .refine(noContact, NO_CONTACT),
  progress: optionalText(NOTE_LIMITS.progress.max, "how it went"),
  homework: optionalText(NOTE_LIMITS.homework.max, "the homework"),
  nextSteps: optionalText(NOTE_LIMITS.nextSteps.max, "the next steps"),
  /** Group classes only: copy the note to every student in the class. */
  wholeClass: z.boolean().optional().default(false),
});

export type SessionNoteInput = z.infer<typeof sessionNoteSchema>;

export const parentContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Add their name so the email greets them properly.")
    .max(80, "That name is a little too long."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("That email address doesn't look right.")),
});

export type ParentContactInput = z.infer<typeof parentContactSchema>;
