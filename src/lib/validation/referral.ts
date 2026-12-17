import { z } from "zod";

export const referralCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4, "Type the code your friend shared.")
    .max(20, "That code is too long."),
});

export const referralReviewSchema = z.object({
  action: z.enum(["APPROVE", "VOID"], { error: "Choose approve or void." }),
  reason: z
    .string()
    .trim()
    .min(10, "Write a short reason the team can understand.")
    .max(400, "Please keep the reason under 400 characters."),
});

export type ReferralReviewInput = z.infer<typeof referralReviewSchema>;
