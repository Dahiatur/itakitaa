import { sendTrackedEmail } from "@/lib/email/tracked";
import {
  resetPasswordEmail,
  verificationEmail,
} from "@/lib/email/templates";

type AuthEmailInput = {
  to: string;
  name: string;
  url: string;
  userId: string;
  /** Hash of the one-time token, so each link is logged once. */
  tokenHash: string;
};

/**
 * Auth emails go through EmailLog like every other email, so a failed send
 * shows up with its error in the database instead of only in short-lived
 * runtime logs (D063). Throws when the send failed so callers can tell the user.
 */
export async function sendVerificationEmail(input: AuthEmailInput): Promise<void> {
  const email = verificationEmail({ name: input.name, url: input.url });
  const result = await sendTrackedEmail({
    dedupeKey: `verify-email:${input.tokenHash}`,
    type: "VERIFY_EMAIL",
    to: input.to,
    userId: input.userId,
    ...email,
  });
  if (result === "failed") throw new Error("Verification email failed to send.");
}

export async function sendPasswordResetEmail(input: AuthEmailInput): Promise<void> {
  const email = resetPasswordEmail({ name: input.name, url: input.url });
  const result = await sendTrackedEmail({
    dedupeKey: `reset-password:${input.tokenHash}`,
    type: "RESET_PASSWORD",
    to: input.to,
    userId: input.userId,
    ...email,
  });
  if (result === "failed") throw new Error("Password reset email failed to send.");
}
