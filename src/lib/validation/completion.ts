import { z } from "zod";
import {
  DISPUTE_DETAILS_MAX_LENGTH,
  disputeReasons,
} from "@/config/completion";

export const openDisputeSchema = z.object({
  reason: z.enum(disputeReasons, {
    error: "Choose what went wrong.",
  }),
  details: z
    .string({ error: "Tell us a little about what happened." })
    .trim()
    .min(10, "Please add a little detail so our team can help.")
    .max(
      DISPUTE_DETAILS_MAX_LENGTH,
      `Keep the note under ${DISPUTE_DETAILS_MAX_LENGTH} characters.`,
    ),
});

/** One person's side of an open dispute (D062). */
export const disputeStatementSchema = z.object({
  body: z
    .string({ error: "Tell us your side of what happened." })
    .trim()
    .min(10, "Please add a little detail so our team can weigh it fairly.")
    .max(
      DISPUTE_DETAILS_MAX_LENGTH,
      `Keep it under ${DISPUTE_DETAILS_MAX_LENGTH} characters.`,
    ),
});
