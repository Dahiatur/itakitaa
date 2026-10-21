import { z } from "zod";

const senderPhone = z
  .string()
  .trim()
  .min(11, "Enter the 11-digit bKash number you sent from.")
  .max(24, "That number looks too long. Check it and try again.")
  .transform((value) => value.replace(/[\s-]/g, ""))
  .refine((value) => /^01[3-9]\d{8}$/.test(value), {
    message: "Enter the 11-digit bKash number you sent from, like 01XXXXXXXXX.",
  });

const trxId = z
  .string()
  .trim()
  .min(6, "Copy the transaction ID from your bKash message.")
  .max(32, "That transaction ID looks too long. Check it and try again.")
  .transform((value) => value.replace(/\s+/g, "").toUpperCase())
  .refine((value) => /^[A-Z0-9]+$/.test(value), {
    message: "A bKash transaction ID uses letters and numbers only.",
  });

const optionalNote = z
  .string()
  .trim()
  .max(500, "Please keep the note under 500 characters.")
  .optional()
  .transform((value) => (value ? value : undefined));

export const submitPaymentSchema = z.object({
  senderPhone,
  trxId,
  claimedAmount: z.coerce
    .number({ invalid_type_error: "Enter the amount you sent, in taka." })
    .int("Enter a whole taka amount, without paisa.")
    .min(1, "Enter the amount you sent, in taka.")
    .max(100_000, "That amount looks too large. Check it and try again."),
  studentNote: optionalNote,
});

export type SubmitPaymentInput = z.infer<typeof submitPaymentSchema>;

export const confirmPaymentSchema = z.object({
  note: optionalNote,
});

export const rejectPaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "Write a short, human reason the student will understand.")
    .max(600, "Please keep the reason under 600 characters."),
  moneyReceived: z.boolean({
    invalid_type_error: "Tell us whether the money reached our bKash account.",
  }),
});

export type RejectPaymentInput = z.infer<typeof rejectPaymentSchema>;

export const markRefundPaidSchema = z.object({
  trxId: z
    .string()
    .trim()
    .min(4, "Add the bKash transaction ID from the refund you sent.")
    .max(40, "That transaction ID looks too long.")
    .transform((value) => value.replace(/\s+/g, "").toUpperCase()),
  note: optionalNote,
});

export const markPayoutPaidSchema = markRefundPaidSchema;

export const adminCancelBookingSchema = z.object({
  cancelledBy: z.enum(["STUDENT", "TUTOR", "ADMIN"], {
    errorMap: () => ({ message: "Choose who cancelled the booking." }),
  }),
  note: optionalNote,
});

export const adminNoShowSchema = z.object({
  party: z.enum(["STUDENT", "TUTOR"], {
    errorMap: () => ({ message: "Choose whether the student or tutor didn't join." }),
  }),
  note: optionalNote,
});
