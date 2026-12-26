import { z } from "zod";
import { STATEMENT_MAX_BYTES } from "@/lib/bkash-statement";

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
  .transform((value) => (value ? value : undefined))
  .optional();

export const submitPaymentSchema = z.object({
  senderPhone,
  trxId,
  claimedAmount: z.coerce
    .number({ error: "Enter the amount you sent, in taka." })
    .int("Enter a whole taka amount, without paisa.")
    .min(1, "Enter the amount you sent, in taka.")
    .max(100_000, "That amount looks too large. Check it and try again."),
  studentNote: optionalNote,
});

export type SubmitPaymentInput = z.infer<typeof submitPaymentSchema>;

export const confirmPaymentSchema = z.object({
  note: optionalNote,
  /** The admin saw the "TrxID used elsewhere" warning and confirms anyway. */
  acknowledgeDuplicate: z.boolean().optional(),
  /** The admin saw that the tutor is banned, suspended or paused and confirms anyway. */
  acknowledgeRestrictedTutor: z.boolean().optional(),
});

export const rejectPaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "Write a short, human reason the student will understand.")
    .max(600, "Please keep the reason under 600 characters."),
  moneyReceived: z.boolean({
    error: "Tell us whether the money reached our bKash account.",
  }),
  /** What actually arrived, when less than the amount due. */
  receivedAmount: z
    .number()
    .int("Enter the amount received in whole taka.")
    .min(1, "The amount received must be at least ৳1.")
    .optional(),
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
    error: "Choose who cancelled the booking.",
  }),
  note: optionalNote,
});

export const adminNoShowSchema = z.object({
  party: z.enum(["STUDENT", "TUTOR"], {
    error: "Choose whether the student or tutor didn't join.",
  }),
  note: optionalNote,
});

const statementColumnIndex = z.number().int().min(0).max(200);

/** A bKash statement CSV sent for matching (D061). */
export const statementMatchSchema = z.object({
  csv: z
    .string()
    .min(1, "Choose a statement file first.")
    .max(STATEMENT_MAX_BYTES, "That file is too large. Export a shorter date range."),
  override: z
    .object({
      headerRow: z.number().int().min(0).max(1000).optional(),
      columns: z.object({
        trxId: statementColumnIndex,
        amount: statementColumnIndex,
        sender: statementColumnIndex.nullable(),
        time: statementColumnIndex.nullable(),
      }),
    })
    .optional(),
});

export const statementConfirmSchema = statementMatchSchema.extend({
  paymentIds: z.array(z.string().min(1).max(64)).min(1, "Pick at least one payment.").max(200),
});

/** One TrxID for every pending refund on a booking (D062). */
export const markBookingRefundsPaidSchema = z.object({
  trxId: markRefundPaidSchema.shape.trxId,
  refundIds: z
    .array(z.string().min(1).max(40))
    .min(1, "Refresh the queue and try again.")
    .max(10),
});

/** Tutor missed a group class that already started (D062). */
export const cohortTutorNoShowSchema = z.object({
  note: z
    .string({ error: "Write what happened." })
    .trim()
    .min(10, "Write a short reason for the record, at least 10 characters.")
    .max(500, "Keep the reason under 500 characters."),
});
