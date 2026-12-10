import { z } from "zod";
import { isUniversityEmail } from "@/config/universities";

export const GENDERS = ["MALE", "FEMALE", "OTHER"] as const;
export const ROLES = ["STUDENT", "TUTOR"] as const;

export function normalizePhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+880")) return `0${digits.slice(4)}`;
  if (digits.startsWith("880")) return `0${digits.slice(3)}`;
  return digits;
}

const phoneSchema = z
  .string()
  .trim()
  .min(1, "We need a phone number so we can reach you if something goes wrong.")
  .transform(normalizePhone)
  .refine((value) => /^01[3-9]\d{8}$/.test(value), {
    message: "That doesn't look like a Bangladeshi mobile number. Try 01XXXXXXXXX.",
  });

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("That email address doesn't look right."));

const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters — it's the only lock on your account.")
  .max(100, "That password is a little too long.");

export const registerSchema = z
  .object({
    role: z.enum(ROLES),
    name: z
      .string()
      .trim()
      .min(2, "Tell us your name — at least 2 characters.")
      .max(80, "That name is a little too long."),
    email: emailSchema,
    password: passwordSchema,
    phone: phoneSchema,
    gender: z.enum(GENDERS).optional(),
    university: z.string().trim().max(140).optional(),
    department: z.string().trim().max(120).optional(),
    year: z.coerce.number().int().min(1).max(6).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.role !== "TUTOR") return;

    if (!isUniversityEmail(value.email)) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message:
          "Tutors need a university email (ending in .edu.bd or .ac.bd). It's how students know you're real.",
      });
    }

    if (!value.gender) {
      ctx.addIssue({
        code: "custom",
        path: ["gender"],
        message: "Please choose a gender — students use this filter for safety.",
      });
    }

    if (!value.department) {
      ctx.addIssue({
        code: "custom",
        path: ["department"],
        message: "Which department are you in?",
      });
    }

    if (!value.year) {
      ctx.addIssue({
        code: "custom",
        path: ["year"],
        message: "Which year are you in?",
      });
    }
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const resendVerificationSchema = z.object({
  email: emailSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(20, "That reset link looks incomplete."),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(20, "That verification link looks incomplete."),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const verifyPhoneCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "The code is the 6 digits from the SMS."),
});
