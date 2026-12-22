import { sendEmail } from "@/lib/email/provider";
import {
  meetLinkChangedEmail,
  tutorApprovedEmail,
  tutorEditApprovedEmail,
  tutorEditRejectedEmail,
  tutorRejectedEmail,
  tutorReinstatedEmail,
  tutorSuspendedEmail,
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

export async function sendTutorSuspendedEmail(input: {
  to: string;
  name: string;
  reason: string;
}): Promise<void> {
  const email = tutorSuspendedEmail({ name: input.name, reason: input.reason });
  await sendEmail({ to: input.to, ...email });
}

export async function sendTutorReinstatedEmail(input: {
  to: string;
  name: string;
  url: string;
}): Promise<void> {
  const email = tutorReinstatedEmail({ name: input.name, url: input.url });
  await sendEmail({ to: input.to, ...email });
}

export async function sendTutorEditApprovedEmail(input: {
  to: string;
  name: string;
  url: string;
}): Promise<void> {
  const email = tutorEditApprovedEmail({ name: input.name, url: input.url });
  await sendEmail({ to: input.to, ...email });
}

export async function sendTutorEditRejectedEmail(input: {
  to: string;
  name: string;
  reason: string;
  url: string;
}): Promise<void> {
  const email = tutorEditRejectedEmail(input);
  await sendEmail({ to: input.to, ...email });
}

export async function sendMeetLinkChangedEmail(input: {
  to: string;
  name: string;
  courseName: string;
  url: string;
}): Promise<void> {
  const email = meetLinkChangedEmail(input);
  await sendEmail({ to: input.to, ...email });
}
