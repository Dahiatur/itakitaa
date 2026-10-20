import { z } from "zod";

export const createBookingSchema = z.object({
  tutorSlug: z
    .string()
    .trim()
    .min(1, "Choose a tutor first.")
    .max(160, "That tutor link doesn't look right."),
  courseId: z
    .string()
    .trim()
    .min(1, "Choose the course you need help with.")
    .max(64, "Choose a course from the tutor's list."),
  startAt: z
    .string()
    .trim()
    .min(1, "Pick a time that works for you.")
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "That time didn't look right. Please pick a slot again.",
    }),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
