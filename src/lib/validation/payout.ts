import { z } from "zod";
import { normalizeBkashNumber, normalizeTrxId } from "@/lib/payouts";

/** Validation for payout numbers, weekly batches and Finance (D081). */

const bkashNumber = z
  .string()
  .trim()
  .min(1, "Enter your bKash number.")
  .transform((value, ctx) => {
    const number = normalizeBkashNumber(value);
    if (!number) {
      ctx.addIssue({
        code: "custom",
        message: "That doesn't look like a Bangladeshi mobile number. Try 01XXXXXXXXX.",
      });
      return z.NEVER;
    }
    return number;
  });

export const payoutNumberSchema = z
  .object({
    number: bkashNumber,
    confirmNumber: z.string().trim().min(1, "Type the number again to make sure it's right."),
    accountName: z
      .string()
      .trim()
      .min(2, "Enter the name on this bKash account.")
      .max(80, "That name is a little long. Use the name bKash shows."),
    personalAccount: z.literal(true, {
      error: "Payouts can only go to a personal bKash account, not an agent or merchant account.",
    }),
  })
  .superRefine((value, ctx) => {
    if (normalizeBkashNumber(value.confirmNumber) !== value.number) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmNumber"],
        message: "The two numbers don't match. Check each digit.",
      });
    }
  });

export type PayoutNumberInput = z.infer<typeof payoutNumberSchema>;

export const payoutNumberConfirmSchema = z.object({
  token: z.string().trim().min(16, "That confirm link isn't complete. Open it from the email again."),
});

const trxId = z
  .string()
  .trim()
  .transform(normalizeTrxId)
  .refine((value) => /^[A-Z0-9]{4,40}$/.test(value), {
    message: "Add the bKash transaction ID: letters and numbers only, like BKH8X2Q9L1.",
  });

export const markTransferSentSchema = z.object({
  trxId,
  /** The total the admin saw, so a payout cancelled since then is caught. */
  amount: z.number().int().positive(),
  nameChecked: z.boolean().optional(),
  /** The account name the admin was shown when ticking. */
  accountName: z.string().optional(),
  overrideHold: z.boolean().optional(),
  /** The hold the admin ticked, so a different one that appeared since is shown first. */
  seenHold: z.string().optional(),
});

export const markTransferFailedSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Say what went wrong, for example \"wrong number\" or \"wallet limit reached\".")
    .max(500, "Keep the reason under 500 characters."),
});

export const payNowSchema = z.object({
  trxId,
  /** The payout number the admin was shown. */
  toNumber: z.string().nullable(),
  overrideHold: z.boolean().optional(),
  /** The hold the admin ticked, so a different one that appeared since is shown first. */
  seenHold: z.string().optional(),
  reason: z
    .string()
    .trim()
    .min(5, "Say why this payout can't wait for the weekly batch.")
    .max(500, "Keep the reason under 500 characters."),
});
