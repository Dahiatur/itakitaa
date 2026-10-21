import { z } from "zod";
import {
  DISPUTE_DETAILS_MAX_LENGTH,
  disputeReasons,
} from "@/config/completion";

export const openDisputeSchema = z.object({
  reason: z.enum(disputeReasons, {
    required_error: "Choose what went wrong.",
  }),
  details: z
    .string({ required_error: "Tell us a little about what happened." })
    .trim()
    .min(10, "Please add a little detail so our team can help.")
    .max(
      DISPUTE_DETAILS_MAX_LENGTH,
      `Keep the note under ${DISPUTE_DETAILS_MAX_LENGTH} characters.`,
    ),
});
