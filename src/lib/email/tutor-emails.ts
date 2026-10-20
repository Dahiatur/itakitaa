import { sendEmail } from "@/lib/email/provider";
import {
  tutorApprovedEmail,
  tutorRejectedEmail,
} from "@/lib/email/templates";

export async function sendTutorApprovedEmail(input: {
  to: string;
  name: string;
  url: string;
}): Promise<void> {
  const email = tutorApprovedEmail({ name: input.name, url: input.url });
  await sendEmail({ to: input.to, ...email });
}

export async function sendTutorRejectedEmail(input: {
  to: string;
  name: string;
  reason: string;
  url: string;
}): Promise<void> {
  const email = tutorRejectedEmail({
    name: input.name,
    reason: input.reason,
    url: input.url,
  });
  await sendEmail({ to: input.to, ...email });
}
