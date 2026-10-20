import { sendEmail } from "@/lib/email/provider";
import {
  resetPasswordEmail,
  verificationEmail,
} from "@/lib/email/templates";

export async function sendVerificationEmail(input: {
  to: string;
  name: string;
  url: string;
}): Promise<void> {
  const email = verificationEmail({ name: input.name, url: input.url });
  await sendEmail({ to: input.to, ...email });
}

export async function sendPasswordResetEmail(input: {
  to: string;
  name: string;
  url: string;
}): Promise<void> {
  const email = resetPasswordEmail({ name: input.name, url: input.url });
  await sendEmail({ to: input.to, ...email });
}
