function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(body: string): string {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#FFF8EF;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#1D1B16;">
    <div style="max-width:560px;margin:0 auto;background:#FFFDF9;border:1px solid #E7DCCB;border-radius:20px;padding:28px;">
      <div style="font-size:22px;font-weight:800;color:#0F6B5A;margin-bottom:20px;">itakitaa</div>
      ${body}
      <p style="margin:28px 0 0;padding-top:18px;border-top:1px solid #E7DCCB;font-size:12px;color:#6B6257;">
        itakitaa — peer tutoring, made human.<br />
        If this wasn't you, you can ignore this email.
      </p>
    </div>
  </body>
</html>`;
}

function button(url: string, label: string): string {
  return `<p style="margin:24px 0;">
    <a href="${escapeHtml(url)}" style="display:inline-block;background:#0F6B5A;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px;">${escapeHtml(label)}</a>
  </p>
  <p style="font-size:13px;color:#6B6257;word-break:break-all;">Or paste this link: ${escapeHtml(url)}</p>`;
}

export function verificationEmail(input: { name: string; url: string }): {
  subject: string;
  html: string;
  text: string;
} {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  return {
    subject: "Verify your itakitaa email",
    html: layout(`
      <h1 style="font-size:22px;margin:0 0 12px;">Hi ${name}, one quick click.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">Verify your email so we know it's really you. This link works for 24 hours.</p>
      ${button(input.url, "Verify my email")}
      <p style="margin:0;line-height:1.6;">Once that's done, you can find a bhaiya or apu who actually gets the chapter.</p>
    `),
    text: `Hi ${input.name},\n\nVerify your itakitaa email (link valid for 24 hours):\n${input.url}\n\nIf this wasn't you, ignore this email.\n`,
  };
}

export function resetPasswordEmail(input: { name: string; url: string }): {
  subject: string;
  html: string;
  text: string;
} {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  return {
    subject: "Reset your itakitaa password",
    html: layout(`
      <h1 style="font-size:22px;margin:0 0 12px;">Hi ${name}, forgot your password?</h1>
      <p style="margin:0 0 8px;line-height:1.6;">It happens. Click below to set a new one. This link works for 1 hour.</p>
      ${button(input.url, "Set a new password")}
      <p style="margin:0;line-height:1.6;">If you didn't ask for this, you can safely ignore the email — your current password still works.</p>
    `),
    text: `Hi ${input.name},\n\nReset your itakitaa password (link valid for 1 hour):\n${input.url}\n\nIf you didn't ask for this, ignore this email.\n`,
  };
}

export function tutorApprovedEmail(input: {
  name: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  return {
    subject: "You're approved — welcome to itakitaa",
    html: layout(`
      <h1 style="font-size:22px;margin:0 0 12px;">You're in, ${name}.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">A human from our team read your profile and approved it. Thank you for the care you put into it.</p>
      <p style="margin:0 0 8px;line-height:1.6;">Students will be able to find you as soon as search opens. Keep your Google Meet link current — it's how you'll meet your students.</p>
      ${button(input.url, "See your profile")}
      <p style="margin:0;line-height:1.6;">Questions? Just reply to this email. We're a small team and we read everything.</p>
    `),
    text: `Hi ${input.name},\n\nYour itakitaa tutor profile is approved. Welcome aboard.\n\nSee your profile: ${input.url}\n\nKeep your Google Meet link current. Questions? Reply to this email.\n`,
  };
}

export function tutorRejectedEmail(input: {
  name: string;
  reason: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const reason = escapeHtml(input.reason);
  return {
    subject: "A quick note about your itakitaa profile",
    html: layout(`
      <h1 style="font-size:22px;margin:0 0 12px;">Hi ${name}, a small fix needed.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">We reviewed your profile and can't approve it just yet. Here's what our team noticed:</p>
      <p style="margin:0 0 12px;padding:14px 16px;background:#FFF8EF;border:1px solid #E7DCCB;border-radius:12px;line-height:1.6;">${reason}</p>
      <p style="margin:0 0 8px;line-height:1.6;">This is normal — most profiles need one small tweak. Update what you can and submit again whenever you're ready.</p>
      ${button(input.url, "Update my profile")}
      <p style="margin:0;line-height:1.6;">If something in this note doesn't make sense, reply and we'll explain.</p>
    `),
    text: `Hi ${input.name},\n\nWe reviewed your itakitaa profile and can't approve it just yet.\n\nWhat we noticed:\n${input.reason}\n\nUpdate your profile and submit again: ${input.url}\n\nQuestions? Reply to this email.\n`,
  };
}
