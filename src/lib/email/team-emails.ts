import { sendEmail } from "@/lib/email/provider";
import { button, escapeHtml, H1, IGNORE_NOTE, layout } from "@/lib/email/templates";
import { ADMIN_ROLE_LABELS, type AdminRole } from "@/lib/admin-roles";

export function adminInviteEmail(input: {
  inviterName: string;
  role: AdminRole;
  url: string;
  days: number;
}): { subject: string; html: string; text: string } {
  const inviter = escapeHtml(input.inviterName);
  const role = ADMIN_ROLE_LABELS[input.role];
  return {
    subject: `${input.inviterName} invited you to the itakitaa team`,
    html: layout(`
      <h1 style="${H1}">You're invited to the itakitaa team</h1>
      <p style="margin:0 0 8px;line-height:1.6;">${inviter} added you to the admin panel as <strong>${escapeHtml(role)}</strong>. Open the link to set your name and password.</p>
      <p style="margin:0 0 8px;line-height:1.6;">The link works once and runs out in ${input.days} days. If you weren't expecting this, you can ignore it.</p>
      ${button(input.url, "Join the team")}
    `, IGNORE_NOTE),
    text: `${input.inviterName} added you to the itakitaa admin panel as ${role}.\n\nJoin the team: ${input.url}\n\nThe link works once and runs out in ${input.days} days. If you weren't expecting this, you can ignore it.\n`,
  };
}

export async function sendAdminInviteEmail(input: {
  to: string;
  inviterName: string;
  role: AdminRole;
  url: string;
  days: number;
}): Promise<void> {
  const email = adminInviteEmail(input);
  await sendEmail({ to: input.to, ...email });
}
