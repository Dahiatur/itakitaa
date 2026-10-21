import { z } from "zod";
import {
  REVIEW_COMMENT_MAX_LENGTH,
  REVIEW_HIDDEN_REASON_MAX_LENGTH,
  REVIEW_MAX_RATING,
  REVIEW_MIN_RATING,
  SUSPENSION_MAX_DAYS,
  strikeTypes,
} from "@/config/reviews";

export const createReviewSchema = z.object({
  rating: z.coerce
    .number({ invalid_type_error: "Choose a rating from 1 to 5." })
    .int("Choose a whole number from 1 to 5.")
    .min(REVIEW_MIN_RATING, "Choose a rating from 1 to 5.")
    .max(REVIEW_MAX_RATING, "Choose a rating from 1 to 5."),
  comment: z
    .string()
    .trim()
    .max(
      REVIEW_COMMENT_MAX_LENGTH,
      `Please keep the note under ${REVIEW_COMMENT_MAX_LENGTH} characters.`,
    )
    .optional()
    .transform((value) => (value ? value : null)),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const hideReviewSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "Write a short reason the team can understand.")
    .max(
      REVIEW_HIDDEN_REASON_MAX_LENGTH,
      `Please keep the reason under ${REVIEW_HIDDEN_REASON_MAX_LENGTH} characters.`,
    ),
});

export type HideReviewInput = z.infer<typeof hideReviewSchema>;

export const issueStrikeSchema = z.object({
  type: z.enum(strikeTypes, {
    errorMap: () => ({ message: "Choose a strike type." }),
  }),
  reason: z
    .string()
    .trim()
    .min(10, "Write a short, factual reason for the strike.")
    .max(600, "Please keep the reason under 600 characters."),
});

export type IssueStrikeInput = z.infer<typeof issueStrikeSchema>;

export const tutorWarningSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "Write the warning the tutor will read.")
    .max(600, "Please keep the warning under 600 characters."),
});

export type TutorWarningInput = z.infer<typeof tutorWarningSchema>;

export const restrictUserSchema = z
  .object({
    action: z.enum(["SUSPEND", "BAN", "RESTORE"], {
      errorMap: () => ({ message: "Choose an account action." }),
    }),
    reason: z
      .string()
      .trim()
      .max(600, "Please keep the reason under 600 characters.")
      .optional(),
    suspendDays: z.coerce
      .number({ invalid_type_error: "Choose how many days to suspend." })
      .int("Choose a whole number of days.")
      .min(1, "Suspend for at least 1 day.")
      .max(SUSPENSION_MAX_DAYS, `Suspend for at most ${SUSPENSION_MAX_DAYS} days.`)
      .optional(),
  })
  .superRefine((value, context) => {
    if (value.action !== "RESTORE" && (value.reason?.length ?? 0) < 10) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Write a short reason the team can understand.",
      });
    }

    if (value.action === "SUSPEND" && !value.suspendDays) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["suspendDays"],
        message: "Choose how many days to suspend.",
      });
    }
  });

export type RestrictUserInput = z.infer<typeof restrictUserSchema>;
