import { z } from "zod";
import {
  AVAILABILITY_STEP_MINUTES,
  MIN_AVAILABILITY_WINDOW_MINUTES,
} from "@/config/booking";

const minuteField = z.coerce
  .number({
    invalid_type_error: "Choose a time in 30-minute steps.",
  })
  .int("Choose a time in 30-minute steps.")
  .min(0, "Choose a start and end time.")
  .max(24 * 60, "Choose a start and end time.")
  .refine((value) => value % AVAILABILITY_STEP_MINUTES === 0, {
    message: `Use ${AVAILABILITY_STEP_MINUTES}-minute steps, like 9:00 or 9:30.`,
  });

export const availabilityWindowSchema = z
  .object({
    dayOfWeek: z.coerce
      .number({ invalid_type_error: "Choose a day of the week." })
      .int("Choose a day of the week.")
      .min(0, "Choose a day of the week.")
      .max(6, "Choose a day of the week."),
    startMinute: minuteField,
    endMinute: minuteField,
  })
  .superRefine((value, ctx) => {
    if (value.endMinute <= value.startMinute) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endMinute"],
        message: "The end time needs to be after the start time.",
      });
      return;
    }

    if (
      value.endMinute - value.startMinute <
      MIN_AVAILABILITY_WINDOW_MINUTES
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endMinute"],
        message: `Keep each window at least ${MIN_AVAILABILITY_WINDOW_MINUTES} minutes long.`,
      });
    }
  });

export type AvailabilityWindowInput = z.infer<typeof availabilityWindowSchema>;
