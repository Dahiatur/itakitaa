import { z } from "zod";
import {
  DISPUTE_RESOLUTION_NOTE_MAX_LENGTH,
  DISPUTE_RESOLUTION_NOTE_MIN_LENGTH,
  disputeOutcomes,
} from "@/config/completion";
import {
  SUSPENSION_MAX_DAYS,
  strikeTypes,
} from "@/config/reviews";

const resolutionNote = z
  .string()
  .trim()
  .min(
    DISPUTE_RESOLUTION_NOTE_MIN_LENGTH,
    "Write a short note the team can understand.",
  )
  .max(
    DISPUTE_RESOLUTION_NOTE_MAX_LENGTH,
    `Please keep the note under ${DISPUTE_RESOLUTION_NOTE_MAX_LENGTH} characters.`,
  );

const optionalStrike = {
  strikeType: z
    .enum(strikeTypes, {
      error: "Choose a strike type.",
    })
    .optional(),
  strikeReason: z
    .string()
    .trim()
    .max(600, "Please keep the strike reason under 600 characters.")
    .optional(),
};

function checkStrike(
  value: { strikeType?: string; strikeReason?: string },
  context: z.RefinementCtx,
) {
  if (value.strikeType && (value.strikeReason?.length ?? 0) < 10) {
    context.addIssue({
      code: "custom",
      path: ["strikeReason"],
      message: "Write a short, factual reason for the strike.",
    });
  }

  if (!value.strikeType && value.strikeReason) {
    context.addIssue({
      code: "custom",
      path: ["strikeType"],
      message: "Choose a strike type as well.",
    });
  }
}

export const resolveDisputeSchema = z
  .object({
    outcome: z.enum(disputeOutcomes, {
      error: "Choose what should happen to the money.",
    }),
    refundAmount: z.coerce
      .number({ error: "Enter a whole taka amount." })
      .int("Enter a whole taka amount.")
      .min(0, "A refund can't be negative.")
      .optional(),
    payoutAmount: z.coerce
      .number({ error: "Enter a whole taka amount." })
      .int("Enter a whole taka amount.")
      .min(0, "A payout can't be negative.")
      .optional(),
    resolutionNote,
    /** The ready-made outcome the admin started from, for the audit log (D062). */
    templateKey: z
      .enum([
        "SESSION_HAPPENED",
        "TUTOR_ABSENT",
        "STUDENT_ABSENT",
        "CUT_SHORT",
        "POOR_SESSION",
      ])
      .optional(),
  })
  .superRefine((value, context) => {
    if (
      value.outcome === "RELEASE_PARTIAL" ||
      value.outcome === "REFUND_PARTIAL"
    ) {
      if (value.refundAmount === undefined) {
        context.addIssue({
          code: "custom",
          path: ["refundAmount"],
          message: "Enter the refund amount for a partial outcome.",
        });
      }

      if (value.outcome === "RELEASE_PARTIAL" && value.payoutAmount === undefined) {
        context.addIssue({
          code: "custom",
          path: ["payoutAmount"],
          message: "Enter the tutor payout for a partial release.",
        });
      }
    }
  });

export type ResolveDisputeInput = z.infer<typeof resolveDisputeSchema>;

export const resolveFlagSchema = z
  .object({
    status: z.enum(["RESOLVED", "DISMISSED"], {
      error: "Choose resolve or dismiss.",
    }),
    resolutionNote: resolutionNote,
    /** D068: deliver the held message or file to the other side. */
    releaseHeld: z.boolean().optional(),
    ...optionalStrike,
  })
  .superRefine(checkStrike);

export type ResolveFlagInput = z.infer<typeof resolveFlagSchema>;

export const resolveReportSchema = z
  .object({
    status: z.enum(["RESOLVED", "DISMISSED"], {
      error: "Choose resolve or dismiss.",
    }),
    resolutionNote: resolutionNote,
    accountAction: z
      .enum(["NONE", "SUSPEND", "BAN"], {
        error: "Choose an account action.",
      })
      .default("NONE"),
    suspendDays: z.coerce
      .number({ error: "Choose how many days to suspend." })
      .int("Choose a whole number of days.")
      .min(1, "Suspend for at least 1 day.")
      .max(
        SUSPENSION_MAX_DAYS,
        `Suspend for at most ${SUSPENSION_MAX_DAYS} days.`,
      )
      .optional(),
    accountReason: z
      .string()
      .trim()
      .max(600, "Please keep the account reason under 600 characters.")
      .optional(),
    ...optionalStrike,
  })
  .superRefine((value, context) => {
    checkStrike(value, context);

    if (value.accountAction !== "NONE") {
      if ((value.accountReason?.length ?? 0) < 10) {
        context.addIssue({
          code: "custom",
          path: ["accountReason"],
          message: "Write a short reason for the account action.",
        });
      }

      if (value.accountAction === "SUSPEND" && !value.suspendDays) {
        context.addIssue({
          code: "custom",
          path: ["suspendDays"],
          message: "Choose how many days to suspend.",
        });
      }
    }
  });

export type ResolveReportInput = z.infer<typeof resolveReportSchema>;

/* D065: people and safety */

const shortReason = z
  .string()
  .trim()
  .min(10, "Write a short reason (at least 10 characters).")
  .max(600, "Keep the reason under 600 characters.");

export const adminNoteSchema = z.object({
  body: z
    .string()
    .trim()
    .min(3, "Write the note first.")
    .max(2000, "Keep the note under 2,000 characters."),
});

export const phoneResetSchema = z.object({ reason: shortReason });

export const fraudWatchSchema = z.object({
  on: z.boolean(),
  reason: shortReason,
});

const adminRoleSchema = z.enum(["OWNER", "OPERATIONS", "FINANCE", "SUPPORT"], {
  message: "Pick one of the four roles.",
});

/** Team invites and role changes (D082). */
export const adminInviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("That email address doesn't look right.")),
  role: adminRoleSchema,
});

export const adminRoleChangeSchema = z.object({
  role: adminRoleSchema,
  reason: shortReason,
});

export const adminRemoveSchema = z.object({
  reason: shortReason,
});

export const acceptAdminInviteSchema = z.object({
  token: z.string().trim().min(20, "That invite link looks incomplete."),
  name: z.string().trim().min(2, "Tell us your name — at least 2 characters.").max(80),
  password: z
    .string()
    .min(12, "Use at least 12 characters. This account can confirm payments.")
    .max(100, "That password is a little too long."),
});

/** Admin two-factor login (D080). */
export const adminCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app."),
});

export const twoFactorResetSchema = adminCodeSchema.extend({ reason: shortReason });
