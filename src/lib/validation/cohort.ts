import { z } from "zod";
import {
  COHORT_DESCRIPTION_MAX,
  COHORT_RULES,
  COHORT_TITLE_MAX,
} from "@/config/cohorts";

export const createCohortSchema = z.object({
  courseId: z
    .string()
    .trim()
    .min(1, "Choose which of your courses this class covers.")
    .max(64, "Choose a course from your profile."),
  title: z
    .string()
    .trim()
    .min(6, "Give the class a short title, like “EEE 201 midterm rescue”.")
    .max(COHORT_TITLE_MAX, `Keep the title under ${COHORT_TITLE_MAX} characters.`),
  description: z
    .string()
    .trim()
    .max(
      COHORT_DESCRIPTION_MAX,
      `Keep the description under ${COHORT_DESCRIPTION_MAX} characters.`,
    )
    .transform((value) => (value ? value : undefined))
    .optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the class date."),
  startTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):(00|30)$/, "Pick a start time on the hour or half hour."),
  durationMinutes: z.coerce
    .number({ error: "Choose how long the class runs." })
    .int("Choose how long the class runs.")
    .refine(
      (value) => (COHORT_RULES.durations as readonly number[]).includes(value),
      { message: "Choose one of the listed class lengths." },
    ),
  seatPrice: z.coerce
    .number({ error: "Set a price per seat in taka." })
    .int("Use whole taka for the seat price.")
    .min(
      COHORT_RULES.minSeatPrice,
      `A seat costs at least ৳${COHORT_RULES.minSeatPrice}.`,
    )
    .max(
      COHORT_RULES.maxSeatPrice,
      `A seat can cost at most ৳${COHORT_RULES.maxSeatPrice}.`,
    ),
  capacity: z.coerce
    .number({ error: "Choose how many seats to offer." })
    .int("Choose a whole number of seats.")
    .min(
      COHORT_RULES.baseSeats,
      `Offer at least ${COHORT_RULES.baseSeats} seats.`,
    )
    // The admin-set maximum is checked in the service.
    .max(
      COHORT_RULES.maxSeatsCeiling,
      `Offer at most ${COHORT_RULES.maxSeatsCeiling} seats.`,
    ),
  /** Required for classes longer than a free Google Meet group call. */
  longMeetConfirmed: z.boolean().optional(),
});

export type CreateCohortInput = z.infer<typeof createCohortSchema>;

export const cancelCohortSchema = z.object({
  note: z
    .string()
    .trim()
    .min(10, "Write a short reason the students will understand.")
    .max(500, "Please keep the reason under 500 characters."),
});

export type CancelCohortInput = z.infer<typeof cancelCohortSchema>;

export const cohortMaxSeatsSchema = z.object({
  maxSeats: z.coerce
    .number({ error: "Enter a number of seats." })
    .int("Use a whole number of seats.")
    .min(COHORT_RULES.maxSeatsFloor, `Use at least ${COHORT_RULES.maxSeatsFloor}.`)
    .max(COHORT_RULES.maxSeatsCeiling, `Use at most ${COHORT_RULES.maxSeatsCeiling}.`),
});

const dateField = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the new date.");
const timeField = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):(00|30)$/, "Pick a time on the hour or half hour.");

/** Move a session or a class after a tutor no-show or an agreed change. */
export const rescheduleSchema = z.object({
  date: dateField,
  startTime: timeField,
  reason: z.enum(["TUTOR_NO_SHOW", "AGREED_CHANGE"], {
    error: "Say why the session is moving.",
  }),
  note: z
    .string()
    .trim()
    .min(10, "Write a short note the student will understand.")
    .max(500, "Please keep the note under 500 characters."),
});

export type RescheduleInput = z.infer<typeof rescheduleSchema>;
