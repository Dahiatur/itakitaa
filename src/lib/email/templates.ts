import { EMAIL_TOKENS } from "@/lib/email/theme";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const T = EMAIL_TOKENS;
const BODY_FONT = "'Hind Siliguri','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const DISPLAY_FONT = "'Anek Latin','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const H1 = `font-family:${DISPLAY_FONT};font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-0.01em;color:#141a33;margin:0 0 14px;`;
export const NOTE_BOX = `background:#f5f7fe;border:1px solid #dde3f6;border-radius:${T.radius};line-height:1.6;`;

/**
 * The shell every email shares (D064): the wordmark in the brand colour, a
 * white card with the site's corners, and a footer band like the site footer.
 * Colours, corners and logo are placeholders filled at send time from the
 * published Design settings (see `applyEmailTheme`). Tables and inline styles
 * because that is what mail apps render reliably.
 */
export function layout(body: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <link href="https://fonts.googleapis.com/css2?family=Anek+Latin:wght@600;700&family=Hind+Siliguri:wght@400;600&display=swap" rel="stylesheet" />
  </head>
  <body style="margin:0;padding:0;background:#f5f7fe;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f5f7fe;">
      <tr>
        <td align="center" style="padding:28px 12px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
            <tr>
              <td style="padding:0 4px 18px;">
                <a href="${T.site}" style="text-decoration:none;"><img src="${T.logo}" width="146" height="33" alt="itakitaa" style="display:block;border:0;width:146px;height:33px;" /></a>
              </td>
            </tr>
            <tr>
              <td style="background:#ffffff;border:1px solid #dde3f6;border-radius:${T.radius};padding:32px 28px;font-family:${BODY_FONT};font-size:16px;line-height:1.6;color:#141a33;">
                ${body}
              </td>
            </tr>
            <tr><td style="height:12px;line-height:12px;font-size:0;">&nbsp;</td></tr>
            <tr>
              <td style="background:${T.band};border-radius:${T.radius};padding:24px 28px;font-family:${BODY_FONT};font-size:13px;line-height:1.6;color:#c9cee0;">
                <img src="${T.logoOnBand}" width="96" height="22" alt="itakitaa" style="display:block;border:0;width:96px;height:22px;margin:0 0 10px;" />
                Peer tutoring from verified university students who have already passed your course.<br />
                <span style="color:#9aa1bd;">If this wasn't you, you can ignore this email.</span>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function button(url: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
    <tr>
      <td style="background:${T.brand};border-radius:${T.radius};">
        <a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 22px;font-family:${BODY_FONT};font-size:16px;font-weight:600;color:${T.brandText};text-decoration:none;border-radius:${T.radius};">${escapeHtml(label)}</a>
      </td>
    </tr>
  </table>
  <p style="margin:0 0 16px;font-size:13px;color:#545a74;word-break:break-all;">Or paste this link: <a href="${escapeHtml(url)}" style="color:#545a74;">${escapeHtml(url)}</a></p>`;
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
      <h1 style="${H1}">Hi ${name}, one quick click.</h1>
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
      <h1 style="${H1}">Hi ${name}, forgot your password?</h1>
      <p style="margin:0 0 8px;line-height:1.6;">It happens. Click below to set a new one. This link works for 1 hour.</p>
      ${button(input.url, "Set a new password")}
      <p style="margin:0;line-height:1.6;">If you didn't ask for this, you can safely ignore the email — your current password still works.</p>
    `),
    text: `Hi ${input.name},\n\nReset your itakitaa password (link valid for 1 hour):\n${input.url}\n\nIf you didn't ask for this, ignore this email.\n`,
  };
}

/** Sent when ten wrong passwords pause the password login (D079). */
export function accountLockedEmail(input: { name: string; resetUrl: string }): {
  subject: string;
  html: string;
  text: string;
} {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  return {
    subject: "We paused password login on your itakitaa account",
    html: layout(`
      <h1 style="${H1}">Hi ${name}, someone kept trying your password</h1>
      <p style="margin:0 0 8px;line-height:1.6;">After 10 wrong passwords in a row we paused password login on your account for 15 minutes. If that was you, just wait and try again.</p>
      <p style="margin:0 0 8px;line-height:1.6;">If it wasn't you, set a new password now. You can also log in with Google at any time.</p>
      ${button(input.resetUrl, "Set a new password")}
    `),
    text: `Hi ${input.name},\n\nAfter 10 wrong passwords in a row we paused password login on your itakitaa account for 15 minutes. If that was you, wait and try again.\n\nIf it wasn't you, set a new password: ${input.resetUrl}\nYou can also log in with Google at any time.\n`,
  };
}

/**
 * Security alert for an admin account (D080): two-factor turned on, a
 * recovery code used, a phone changed, a reset by another admin.
 */
export function adminSecurityAlertEmail(input: {
  name: string;
  headline: string;
  detail: string;
  whenText: string;
  securityUrl: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  return {
    subject: `Security alert on your itakitaa admin account: ${input.headline}`,
    html: layout(`
      <h1 style="${H1}">Hi ${name}, ${escapeHtml(input.headline.toLowerCase())}</h1>
      <p style="margin:0 0 8px;line-height:1.6;">${escapeHtml(input.detail)}</p>
      <p style="margin:0 0 8px;line-height:1.6;">When: ${escapeHtml(input.whenText)} (Dhaka time).</p>
      <p style="margin:0 0 8px;line-height:1.6;">If this wasn't you or your team, reset your password now and ask the other admin to reset your two-factor login.</p>
      ${button(input.securityUrl, "Open admin security")}
    `),
    text: `Hi ${input.name},\n\n${input.headline}.\n${input.detail}\nWhen: ${input.whenText} (Dhaka time).\n\nIf this wasn't you or your team, reset your password now and ask the other admin to reset your two-factor login.\n\nAdmin security: ${input.securityUrl}\n`,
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
      <h1 style="${H1}">You're in, ${name}.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">A human from our team read your profile and approved it. Thank you for the care you put into it.</p>
      <p style="margin:0 0 8px;line-height:1.6;">Students will be able to find you as soon as search opens. Keep your Google Meet link current — it's how you'll meet your students.</p>
      ${button(input.url, "See your profile")}
      <p style="margin:0;line-height:1.6;">Questions? Just reply to this email. We're a small team and we read everything.</p>
    `),
    text: `Hi ${input.name},\n\nYour itakitaa tutor profile is approved. Welcome aboard.\n\nSee your profile: ${input.url}\n\nKeep your Google Meet link current. Questions? Reply to this email.\n`,
  };
}

export function paymentSubmittedAdminEmail(input: {
  studentName: string;
  tutorName: string;
  bookingCode: string;
  amount: number;
  trxId: string;
  senderPhone: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const studentName = escapeHtml(input.studentName);
  const tutorName = escapeHtml(input.tutorName);
  const code = escapeHtml(input.bookingCode);
  const trxId = escapeHtml(input.trxId);
  const senderPhone = escapeHtml(input.senderPhone);

  return {
    subject: `Payment submitted: ${input.bookingCode} (৳${input.amount})`,
    html: layout(`
      <h1 style="${H1}">Payment waiting for review</h1>
      <p style="margin:0 0 8px;line-height:1.6;">${studentName} submitted payment details for a session with ${tutorName}.</p>
      <p style="margin:0 0 8px;line-height:1.6;">Booking <strong>${code}</strong> · ৳${input.amount}<br />
      Sender: ${senderPhone}<br />Trx ID: ${trxId}</p>
      <p style="margin:0 0 8px;line-height:1.6;">Match the sender, transaction ID, and exact amount against bKash before confirming. The slot is reserved for 12 hours.</p>
      ${button(input.url, "Review this payment")}
    `),
    text: `Payment waiting for review\n\n${input.studentName} submitted payment details for a session with ${input.tutorName}.\n\nBooking: ${input.bookingCode}\nAmount: ৳${input.amount}\nSender: ${input.senderPhone}\nTrx ID: ${input.trxId}\n\nReview: ${input.url}\n\nThe slot is reserved for 12 hours.\n`,
  };
}

export function paymentReviewExpiredAdminEmail(input: {
  bookingCode: string;
  studentName: string;
  tutorName: string;
  amount: number;
  url: string;
}): { subject: string; html: string; text: string } {
  const studentName = escapeHtml(input.studentName);
  const tutorName = escapeHtml(input.tutorName);
  const code = escapeHtml(input.bookingCode);

  return {
    subject: `Urgent: payment review expired for ${input.bookingCode}`,
    html: layout(`
      <h1 style="${H1}">Payment review expired</h1>
      <p style="margin:0 0 8px;line-height:1.6;">The 12-hour review window closed before booking <strong>${code}</strong> was checked.</p>
      <p style="margin:0 0 8px;line-height:1.6;">${studentName} · ${tutorName} · ৳${input.amount}</p>
      <p style="margin:0 0 8px;line-height:1.6;">The booking is now expired, the slot is free, and a full refund task has been created. The payment was <strong>never verified</strong>: check the bKash statement for the amount before sending. Please handle it today and check why the queue wasn't reached in time.</p>
      ${button(input.url, "Open the refund queue")}
    `),
    text: `Payment review expired\n\nBooking ${input.bookingCode} was not checked within 12 hours.\n${input.studentName} · ${input.tutorName} · ৳${input.amount}\n\nThe booking is expired, the slot is free, and a full refund task exists. The payment was never verified: check the bKash statement for the amount before sending. Handle it today.\n\n${input.url}\n`,
  };
}

export function paymentConfirmedStudentEmail(input: {
  name: string;
  tutorName: string;
  courseName: string;
  startAtLabel: string;
  amount: number;
  meetLink: string | null;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const tutorName = escapeHtml(input.tutorName);
  const courseName = escapeHtml(input.courseName);
  const startAtLabel = escapeHtml(input.startAtLabel);
  const meet = input.meetLink
    ? `<p style="margin:0 0 8px;line-height:1.6;">Join here: <a href="${escapeHtml(input.meetLink)}">${escapeHtml(input.meetLink)}</a></p>`
    : `<p style="margin:0 0 8px;line-height:1.6;">Your tutor's meeting link isn't on file yet. Open the booking page or reply to this email and we'll help.</p>`;

  return {
    subject: "Your itakitaa session is confirmed",
    html: layout(`
      <h1 style="${H1}">You're confirmed, ${name}.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">We checked your payment of ৳${input.amount}. Your session with ${tutorName} for ${courseName} is booked for ${startAtLabel} (Dhaka time).</p>
      ${meet}
      ${button(input.url, "Open your booking")}
      <p style="margin:0;line-height:1.6;">Please join a minute early. If something changes, cancel from the booking page so the time can go to someone else.</p>
    `),
    text: `You're confirmed.\n\nWe checked your payment of ৳${input.amount}. Your session with ${input.tutorName} for ${input.courseName} is booked for ${input.startAtLabel} (Dhaka time).\n\n${input.meetLink ? `Join here: ${input.meetLink}\n\n` : "Your tutor's meeting link isn't on file yet.\n\n"}Open your booking: ${input.url}\n`,
  };
}

export function paymentConfirmedTutorEmail(input: {
  name: string;
  studentName: string;
  courseName: string;
  startAtLabel: string;
  amount: number;
  tutorPayout: number;
  meetLink: string | null;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const studentName = escapeHtml(input.studentName);
  const courseName = escapeHtml(input.courseName);
  const startAtLabel = escapeHtml(input.startAtLabel);
  const meet = input.meetLink
    ? `<p style="margin:0 0 8px;line-height:1.6;">Your meeting link: <a href="${escapeHtml(input.meetLink)}">${escapeHtml(input.meetLink)}</a></p>`
    : `<p style="margin:0 0 8px;line-height:1.6;">Your profile has no meeting link yet. Add one so the student can join.</p>`;

  return {
    subject: `New confirmed session: ${input.courseName}`,
    html: layout(`
      <h1 style="${H1}">You have a confirmed session, ${name}.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">${studentName} booked ${courseName} for ${startAtLabel} (Dhaka time). Payment is confirmed and held safely by itakitaa.</p>
      ${meet}
      <p style="margin:0 0 8px;line-height:1.6;">Your payout after the session is ৳${input.tutorPayout} (the student paid ৳${input.amount}; platform commission is ৳${input.amount - input.tutorPayout}). Payouts are sent after completion.</p>
      ${button(input.url, "Open the booking")}
    `),
    text: `You have a confirmed session.\n\n${input.studentName} booked ${input.courseName} for ${input.startAtLabel} (Dhaka time).\n\n${input.meetLink ? `Meeting link: ${input.meetLink}\n\n` : "Your profile has no meeting link yet.\n\n"}Payout after the session: ৳${input.tutorPayout} (student paid ৳${input.amount}).\n\nOpen the booking: ${input.url}\n`,
  };
}

export function paymentRejectedEmail(input: {
  name: string;
  bookingCode: string;
  reason: string;
  refundAmount: number;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const code = escapeHtml(input.bookingCode);
  const reason = escapeHtml(input.reason);
  const refundLine =
    input.refundAmount > 0
      ? `<p style="margin:0 0 8px;line-height:1.6;">We'll send ৳${input.refundAmount} back to your bKash number. No action is needed from you.</p>`
      : `<p style="margin:0 0 8px;line-height:1.6;">No money was charged, so there is nothing to refund.</p>`;

  return {
    subject: `A note about your itakitaa payment (${input.bookingCode})`,
    html: layout(`
      <h1 style="${H1}">Hi ${name}, we couldn't confirm that payment.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">Booking <strong>${code}</strong> wasn't confirmed. Here's what our team found:</p>
      <p style="margin:0 0 12px;padding:14px 16px;${NOTE_BOX}">${reason}</p>
      ${refundLine}
      <p style="margin:0 0 8px;line-height:1.6;">The time has been released. You can book again whenever you're ready.</p>
      ${button(input.url, "Find another time")}
    `),
    text: `Hi ${input.name},\n\nWe couldn't confirm payment for booking ${input.bookingCode}.\n\nReason: ${input.reason}\n\n${input.refundAmount > 0 ? `We'll send ৳${input.refundAmount} back to your bKash number.\n\n` : "No money was charged.\n\n"}The time has been released. Book again: ${input.url}\n`,
  };
}

export function bookingCancelledEmail(input: {
  name: string;
  bookingCode: string;
  reason: string;
  refundAmount: number;
  goodwill: number;
  url: string;
  recipient?: "student" | "tutor";
}): { subject: string; html: string; text: string } {
  if (input.recipient === "tutor") return bookingCancelledTutorEmail(input);
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const code = escapeHtml(input.bookingCode);
  const reason = escapeHtml(input.reason);
  const total = input.refundAmount + input.goodwill;
  const goodwillLine =
    input.goodwill > 0
      ? `<p style="margin:0 0 8px;line-height:1.6;">That includes ৳${input.goodwill} goodwill from itakitaa for the disruption.</p>`
      : "";

  return {
    subject: `Booking cancelled (${input.bookingCode})`,
    html: layout(`
      <h1 style="${H1}">Hi ${name}, this booking is cancelled.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">Booking <strong>${code}</strong> was cancelled. ${reason}.</p>
      ${
        total > 0
          ? `<p style="margin:0 0 8px;line-height:1.6;">A refund of ৳${total} is being arranged to your bKash number.</p>${goodwillLine}`
          : `<p style="margin:0 0 8px;line-height:1.6;">No refund is due under the cancellation policy for this booking.</p>`
      }
      ${button(input.url, "Open the booking")}
      <p style="margin:0;line-height:1.6;">If anything here doesn't make sense, reply to this email and a human will help.</p>
    `),
    text: `Hi ${input.name},\n\nBooking ${input.bookingCode} was cancelled. ${input.reason}.\n\n${total > 0 ? `A refund of ৳${total} is being arranged to your bKash number.${input.goodwill > 0 ? ` That includes ৳${input.goodwill} goodwill.` : ""}\n\n` : "No refund is due under the cancellation policy.\n\n"}Open the booking: ${input.url}\n`,
  };
}

/**
 * The tutor's copy says what happens to their money, not the student's refund
 * (the original single template told tutors a refund was coming to them).
 */
function bookingCancelledTutorEmail(input: {
  name: string;
  bookingCode: string;
  reason: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const code = escapeHtml(input.bookingCode);
  const reason = escapeHtml(input.reason);
  const money =
    "If any payout is due to you under the policy, it will appear on the booking and be sent by bKash.";

  return {
    subject: `Booking cancelled (${input.bookingCode})`,
    html: layout(`
      <h1 style="${H1}">Hi ${name}, this booking is cancelled.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">Booking <strong>${code}</strong> was cancelled. ${reason}.</p>
      <p style="margin:0 0 8px;line-height:1.6;">${money}</p>
      ${button(input.url, "Open the booking")}
      <p style="margin:0;line-height:1.6;">If anything here doesn't make sense, reply to this email and a human will help.</p>
    `),
    text: `Hi ${input.name},\n\nBooking ${input.bookingCode} was cancelled. ${input.reason}.\n\n${money}\n\nOpen the booking: ${input.url}\n`,
  };
}

export function bookingRescheduledEmail(input: {
  name: string;
  bookingCode: string;
  courseName: string;
  oldStartLabel: string;
  newStartLabel: string;
  note: string;
  recipient: "student" | "tutor";
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const studentLine =
    "If the new time doesn't work for you, reply to this email or contact support and we'll refund you in full instead.";
  const tutorLine = "Please be there on time. The Meet link stays the same.";
  const extra = input.recipient === "student" ? studentLine : tutorLine;

  return {
    subject: `New time for ${input.courseName} (${input.bookingCode})`,
    html: layout(`
      <h1 style="${H1}">Hi ${name}, your session has a new time.</h1>
      <p style="margin:0 0 8px;line-height:1.6;"><strong>${escapeHtml(input.courseName)}</strong> moved from ${escapeHtml(input.oldStartLabel)} to <strong>${escapeHtml(input.newStartLabel)}</strong> (Dhaka time).</p>
      <p style="margin:0 0 8px;line-height:1.6;">${escapeHtml(input.note)}</p>
      <p style="margin:0 0 8px;line-height:1.6;">${extra}</p>
      ${button(input.url, "Open the booking")}
    `),
    text: `Hi ${input.name},\n\n${input.courseName} moved from ${input.oldStartLabel} to ${input.newStartLabel} (Dhaka time).\n\n${input.note}\n\n${extra}\n\nOpen the booking: ${input.url}\n`,
  };
}

export function refundIssuedEmail(input: {
  name: string;
  bookingCode: string;
  amount: number;
  kind: "SESSION" | "GOODWILL";
  trxId: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const kindLabel =
    input.kind === "GOODWILL" ? "goodwill refund" : "refund";

  return {
    subject: `Your ৳${input.amount} itakitaa ${kindLabel} is on its way`,
    html: layout(`
      <h1 style="${H1}">Refund sent, ${name}.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">We've sent ৳${input.amount} to your bKash number for booking <strong>${escapeHtml(input.bookingCode)}</strong>.</p>
      <p style="margin:0 0 8px;line-height:1.6;">Transaction ID: <strong>${escapeHtml(input.trxId)}</strong></p>
      <p style="margin:0;line-height:1.6;">bKash usually delivers within a few minutes. If it hasn't arrived by tomorrow, reply to this email and we'll chase it with you.</p>
    `),
    text: `Refund sent.\n\nWe've sent ৳${input.amount} to your bKash number for booking ${input.bookingCode}.\nTransaction ID: ${input.trxId}\n\nbKash usually delivers within a few minutes. If it hasn't arrived by tomorrow, reply to this email.\n`,
  };
}

export function payoutSentEmail(input: {
  name: string;
  bookingCode: string;
  amount: number;
  trxId: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");

  return {
    subject: `Your ৳${input.amount} itakitaa payout is on its way`,
    html: layout(`
      <h1 style="${H1}">Payout sent, ${name}.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">We've sent ৳${input.amount} to your bKash number for booking <strong>${escapeHtml(input.bookingCode)}</strong>.</p>
      <p style="margin:0 0 8px;line-height:1.6;">Transaction ID: <strong>${escapeHtml(input.trxId)}</strong></p>
      <p style="margin:0;line-height:1.6;">Thank you for the care you put into teaching. If anything looks wrong, reply to this email.</p>
    `),
    text: `Payout sent.\n\nWe've sent ৳${input.amount} to your bKash number for booking ${input.bookingCode}.\nTransaction ID: ${input.trxId}\n\nThank you for teaching with itakitaa.\n`,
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
      <h1 style="${H1}">Hi ${name}, a small fix needed.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">We reviewed your profile and can't approve it just yet. Here's what our team noticed:</p>
      <p style="margin:0 0 12px;padding:14px 16px;${NOTE_BOX}">${reason}</p>
      <p style="margin:0 0 8px;line-height:1.6;">This is normal — most profiles need one small tweak. Update what you can and submit again whenever you're ready.</p>
      ${button(input.url, "Update my profile")}
      <p style="margin:0;line-height:1.6;">If something in this note doesn't make sense, reply and we'll explain.</p>
    `),
    text: `Hi ${input.name},\n\nWe reviewed your itakitaa profile and can't approve it just yet.\n\nWhat we noticed:\n${input.reason}\n\nUpdate your profile and submit again: ${input.url}\n\nQuestions? Reply to this email.\n`,
  };
}

export function tutorChangesAskedEmail(input: {
  name: string;
  items: ReadonlyArray<{ label: string; note: string }>;
  message?: string | null;
  live: boolean;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const after = input.live
    ? "Your profile is still live. Make the changes and send them for review."
    : "Make the changes and submit your profile again.";
  const list = input.items
    .map((i) => `<p style="margin:0 0 8px;line-height:1.6;"><strong>${escapeHtml(i.label)}</strong><br>${escapeHtml(i.note)}</p>`)
    .join("");
  const message = input.message ? `<p style="margin:0;line-height:1.6;">${escapeHtml(input.message)}</p>` : "";
  return {
    subject: "Please update your itakitaa profile",
    html: layout(`
      <h1 style="${H1}">Hi ${name}, a few changes please.</h1>
      <div style="margin:0 0 12px;padding:14px 16px;${NOTE_BOX}">${list}${message}</div>
      <p style="margin:0 0 8px;line-height:1.6;">${after}</p>
      ${button(input.url, "Update my profile")}
    `),
    text: `Hi ${input.name},\n\nPlease update your itakitaa profile:\n\n${input.items.map((i) => `${i.label}: ${i.note}`).join("\n")}${input.message ? `\n\n${input.message}` : ""}\n\n${after}\n${input.url}\n`,
  };
}

export function tutorEditApprovedEmail(input: {
  name: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  return {
    subject: "Your profile changes are live",
    html: layout(`
      <h1 style="${H1}">Hi ${name}, your changes are live.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">We reviewed the changes to your tutor profile and approved them. Students now see the new version.</p>
      ${button(input.url, "See my profile")}
    `),
    text: `Hi ${input.name},\n\nWe approved the changes to your itakitaa profile. Students now see the new version.\n\n${input.url}\n`,
  };
}

export function tutorEditRejectedEmail(input: {
  name: string;
  reason: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const reason = escapeHtml(input.reason);
  return {
    subject: "About the changes to your itakitaa profile",
    html: layout(`
      <h1 style="${H1}">Hi ${name}, a small fix needed.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">We couldn't approve your latest profile changes yet. Here's what our team noticed:</p>
      <p style="margin:0 0 12px;padding:14px 16px;${NOTE_BOX}">${reason}</p>
      <p style="margin:0 0 8px;line-height:1.6;">Your profile is still live as it was. Fix this and send your changes again whenever you're ready.</p>
      ${button(input.url, "Update my profile")}
    `),
    text: `Hi ${input.name},\n\nWe couldn't approve your latest profile changes yet.\n\nWhat we noticed:\n${input.reason}\n\nYour profile is still live as it was. Send your changes again: ${input.url}\n`,
  };
}

export function meetLinkChangedEmail(input: {
  name: string;
  courseName: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const course = escapeHtml(input.courseName);
  return {
    subject: "Your class has a new Meet link",
    html: layout(`
      <h1 style="${H1}">Hi ${name}, your class link changed.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">Your tutor moved <strong>${course}</strong> to a new Google Meet room. Join from your booking page, not from an older email.</p>
      ${button(input.url, "Open my booking")}
    `),
    text: `Hi ${input.name},\n\nYour tutor moved ${input.courseName} to a new Google Meet room. Join from your booking page, not from an older email:\n${input.url}\n`,
  };
}

export function tutorSuspendedEmail(input: {
  name: string;
  reason: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const reason = escapeHtml(input.reason);
  return {
    subject: "Your itakitaa tutor profile is paused",
    html: layout(`
      <h1 style="${H1}">Hi ${name}, your profile is paused.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">Students can't find or book you for now. Sessions already booked are handled by our team. The reason:</p>
      <p style="margin:0 0 12px;padding:14px 16px;${NOTE_BOX}">${reason}</p>
      <p style="margin:0;line-height:1.6;">If you think this is a mistake, reply to this email and tell us what happened.</p>
    `),
    text: `Hi ${input.name},\n\nYour itakitaa tutor profile is paused. Students can't find or book you for now.\n\nThe reason:\n${input.reason}\n\nIf you think this is a mistake, reply to this email.\n`,
  };
}

export function tutorReinstatedEmail(input: {
  name: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  return {
    subject: "Your itakitaa tutor profile is live again",
    html: layout(`
      <h1 style="${H1}">Hi ${name}, you're back.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">Your tutor profile is visible again and students can book you. Check your availability so the right times show.</p>
      ${button(input.url, "Check my availability")}
    `),
    text: `Hi ${input.name},\n\nYour itakitaa tutor profile is visible again and students can book you.\n\nCheck your availability: ${input.url}\n`,
  };
}

export function reportAlertAdminEmail(input: {
  bookingCode: string;
  categoryLabel: string;
  reporterName: string;
  reportedName: string;
  details: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const code = escapeHtml(input.bookingCode);
  const category = escapeHtml(input.categoryLabel);
  const reporter = escapeHtml(input.reporterName);
  const reported = escapeHtml(input.reportedName);
  const details = input.details ? escapeHtml(input.details) : "";

  return {
    subject: `Safety report: ${input.bookingCode} (${input.categoryLabel})`,
    html: layout(`
      <h1 style="${H1}">A booking chat was reported</h1>
      <p style="margin:0 0 8px;line-height:1.6;"><strong>${reporter}</strong> reported <strong>${reported}</strong> on booking <strong>${code}</strong>.</p>
      <p style="margin:0 0 8px;line-height:1.6;">Category: ${category}</p>
      ${details ? `<p style="margin:0 0 8px;padding:12px 14px;${NOTE_BOX}">${details}</p>` : ""}
      <p style="margin:0 0 8px;line-height:1.6;">Read the full chat transcript before deciding anything. Reports are not automatic punishment.</p>
      ${button(input.url, "Open the report queue")}
    `),
    text: `Safety report\n\n${input.reporterName} reported ${input.reportedName} on booking ${input.bookingCode}.\nCategory: ${input.categoryLabel}\n${input.details ? `\nNote: ${input.details}\n` : ""}\nRead the transcript before deciding anything: ${input.url}\n`,
  };
}

export function flagAlertAdminEmail(input: {
  bookingCode: string;
  senderName: string;
  flagSummary: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const code = escapeHtml(input.bookingCode);
  const sender = escapeHtml(input.senderName);
  const summary = escapeHtml(input.flagSummary);

  return {
    subject: `Chat flag: ${input.bookingCode} (${input.flagSummary})`,
    html: layout(`
      <h1 style="${H1}">A message matched a safety keyword</h1>
      <p style="margin:0 0 8px;line-height:1.6;"><strong>${sender}</strong> sent a message on booking <strong>${code}</strong> that matched: ${summary}.</p>
      <p style="margin:0 0 8px;line-height:1.6;">This is advisory only. Read the message in context; a student may be mentioning bKash for a legitimate refund question.</p>
      ${button(input.url, "Open flagged messages")}
    `),
    text: `Chat flag\n\n${input.senderName} sent a message on booking ${input.bookingCode} that matched: ${input.flagSummary}.\n\nThis is advisory only. Read the message in context: ${input.url}\n`,
  };
}

export function heldReviewAdminEmail(input: {
  bookingCode: string;
  studentName: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const code = escapeHtml(input.bookingCode);
  const student = escapeHtml(input.studentName);

  return {
    subject: `Review held: ${input.bookingCode} (phone number)`,
    html: layout(`
      <h1 style="${H1}">A review was held</h1>
      <p style="margin:0 0 8px;line-height:1.6;"><strong>${student}</strong> left a review on booking <strong>${code}</strong> with a phone number in it. It is not public and does not count towards the rating.</p>
      <p style="margin:0 0 8px;line-height:1.6;">Unhiding it publishes the note as written, number included.</p>
      ${button(input.url, "Open reviews")}
    `),
    text: `Review held\n\n${input.studentName} left a review on booking ${input.bookingCode} with a phone number in it. It is not public and does not count towards the rating.\n\nUnhiding it publishes the note as written, number included: ${input.url}\n`,
  };
}

export function reminder24hEmail(input: {
  name: string;
  otherName: string;
  courseName: string;
  startAtLabel: string;
  meetLink: string | null;
  url: string;
  /** A group-class tutor: no single person to message, link to their classes. */
  groupTutor?: boolean;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const otherName = escapeHtml(input.otherName);
  const courseName = escapeHtml(input.courseName);
  const startAtLabel = escapeHtml(input.startAtLabel);
  const meet = input.meetLink
    ? `<p style="margin:0 0 8px;line-height:1.6;">Join here: <a href="${escapeHtml(input.meetLink)}">${escapeHtml(input.meetLink)}</a></p>`
    : `<p style="margin:0 0 8px;line-height:1.6;">Your meeting link isn't on file yet. Open the booking page${input.groupTutor ? "" : ` or message ${otherName} in the chat`}.</p>`;

  return {
    subject: `Tomorrow: ${input.courseName} with ${input.otherName}`,
    html: layout(`
      <h1 style="${H1}">Your session is tomorrow, ${name}.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">You're meeting ${otherName} for ${courseName} at ${startAtLabel} (Dhaka time).</p>
      ${meet}
      ${button(input.url, input.groupTutor ? "Open your classes" : "Open your booking")}
      <p style="margin:0;line-height:1.6;">Join a minute early so you can settle in. If plans change, open the booking page so the time can be handled properly.</p>
    `),
    text: `Your session is tomorrow.\n\nYou're meeting ${input.otherName} for ${input.courseName} at ${input.startAtLabel} (Dhaka time).\n\n${input.meetLink ? `Join here: ${input.meetLink}\n\n` : "Your meeting link isn't on file yet. Open the booking page or message them in the chat.\n\n"}${input.groupTutor ? "Open your classes" : "Open your booking"}: ${input.url}\n\nJoin a minute early. If plans change, open the booking page.\n`,
  };
}

export function reminder2hEmail(input: {
  name: string;
  otherName: string;
  courseName: string;
  startAtLabel: string;
  meetLink: string | null;
  url: string;
  /** A group-class tutor: no single person to message, link to their classes. */
  groupTutor?: boolean;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const otherName = escapeHtml(input.otherName);
  const courseName = escapeHtml(input.courseName);
  const startAtLabel = escapeHtml(input.startAtLabel);
  const meet = input.meetLink
    ? `<p style="margin:0 0 8px;line-height:1.6;">Join here: <a href="${escapeHtml(input.meetLink)}">${escapeHtml(input.meetLink)}</a></p>`
    : `<p style="margin:0 0 8px;line-height:1.6;">Your meeting link isn't on file yet. Open the booking page now so you're not hunting for it at the last minute.</p>`;

  return {
    subject: `In 2 hours: ${input.courseName} with ${input.otherName}`,
    html: layout(`
      <h1 style="${H1}">See you soon, ${name}.</h1>
      <p style="margin:0 0 8px;line-height:1.6;">Your session with ${otherName} for ${courseName} starts at ${startAtLabel} (Dhaka time), about two hours from now.</p>
      ${meet}
      ${button(input.url, input.groupTutor ? "Open your classes" : "Open your booking")}
      <p style="margin:0;line-height:1.6;">${input.groupTutor ? "Join a minute early. If something stops you, contact the itakitaa team straight away so your students can be told." : `Join a minute early. If you can't make it, message ${otherName} in the booking chat as soon as you can.`}</p>
    `),
    text: `See you soon.\n\nYour session with ${input.otherName} for ${input.courseName} starts at ${input.startAtLabel} (Dhaka time), about two hours from now.\n\n${input.meetLink ? `Join here: ${input.meetLink}\n\n` : "Your meeting link isn't on file yet. Open the booking page now.\n\n"}${input.groupTutor ? "Open your classes" : "Open your booking"}: ${input.url}\n\n${input.groupTutor ? "Join a minute early. If something stops you, contact the itakitaa team straight away so your students can be told." : "Join a minute early. If you can't make it, message them in the booking chat."}\n`,
  };
}

export function completionPromptEmail(input: {
  name: string;
  otherName: string;
  courseName: string;
  endedAtLabel: string;
  autoReleaseAtLabel: string;
  role: "STUDENT" | "TUTOR";
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const otherName = escapeHtml(input.otherName);
  const courseName = escapeHtml(input.courseName);
  const endedAtLabel = escapeHtml(input.endedAtLabel);
  const autoReleaseAtLabel = escapeHtml(input.autoReleaseAtLabel);
  if (input.role === "STUDENT") {
    return {
      subject: `Did your ${input.courseName} class happen?`,
      html: layout(`
        <h1 style="${H1}">Did your class happen, ${name}?</h1>
        <p style="margin:0 0 8px;line-height:1.6;">Your ${courseName} class with ${otherName} was due to end at ${endedAtLabel} (Dhaka time). Please tell us whether it took place.</p>
        <p style="margin:0 0 8px;line-height:1.6;">If it didn't, or something went wrong, tell us and we'll hold the payment while we sort out a refund or a new time. We won't share who raised it with the other person.</p>
        <p style="margin:0 0 8px;line-height:1.6;">If we don't hear from you by ${autoReleaseAtLabel} (Dhaka time), we'll take it as a yes and pay your tutor.</p>
        ${button(input.url, "Yes or no, tell us here")}
      `),
      text: `Did your class happen?\n\nYour ${input.courseName} class with ${input.otherName} was due to end at ${input.endedAtLabel} (Dhaka time). Please tell us whether it took place.\n\nIf it didn't, or something went wrong, tell us and we'll hold the payment while we sort out a refund or a new time.\n\nIf we don't hear from you by ${input.autoReleaseAtLabel} (Dhaka time), we'll take it as a yes and pay your tutor.\n\n${input.url}\n`,
    };
  }

  return {
    subject: `How did ${input.courseName} go?`,
    html: layout(`
      <h1 style="${H1}">How did it go, ${name}?</h1>
      <p style="margin:0 0 8px;line-height:1.6;">Your ${courseName} session with ${otherName} ended at ${endedAtLabel} (Dhaka time). Confirm it happened so your payout can be prepared.</p>
      <p style="margin:0 0 8px;line-height:1.6;">Your payout is released automatically on ${autoReleaseAtLabel} (Dhaka time) if you opened the class with the Join button on the booking page, or as soon as the student confirms. If we didn't see you join and the student doesn't answer, our team checks the class first.</p>
      <p style="margin:0 0 8px;line-height:1.6;">If something went wrong, tell us instead. Payouts pause while a person reviews a concern.</p>
      ${button(input.url, "Confirm or raise a concern")}
    `),
    text: `How did it go?\n\nYour ${input.courseName} session with ${input.otherName} ended at ${input.endedAtLabel} (Dhaka time). Confirm it happened so your payout can be prepared.\n\nYour payout is released automatically on ${input.autoReleaseAtLabel} (Dhaka time) if you opened the class with the Join button on the booking page, or as soon as the student confirms. If we didn't see you join and the student doesn't answer, our team checks the class first.\n\nIf something went wrong, tell us instead.\n\n${input.url}\n`,
  };
}

export function reviewRequestEmail(input: {
  name: string;
  tutorName: string;
  courseName: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const tutorName = escapeHtml(input.tutorName);
  const courseName = escapeHtml(input.courseName);

  return {
    subject: `How was ${input.courseName} with ${input.tutorName}?`,
    html: layout(`
      <h1 style="${H1}">One small favour, ${name}?</h1>
      <p style="margin:0 0 8px;line-height:1.6;">Your ${courseName} session with ${tutorName} is complete. A short review helps the next student choose with confidence.</p>
      <p style="margin:0 0 8px;line-height:1.6;">Tell us what worked and what could be better. We only publish reviews from real, completed bookings, and we never write them ourselves.</p>
      ${button(input.url, "Leave a review")}
      <p style="margin:0;line-height:1.6;">No pressure if you'd rather not. Your first name and last initial will show next to your review; your email stays private.</p>
    `),
    text: `One small favour?\n\nYour ${input.courseName} session with ${input.tutorName} is complete. A short review helps the next student choose with confidence.\n\nLeave a review: ${input.url}\n\nWe only publish reviews from real, completed bookings. Your first name and last initial will show next to your review; your email stays private. No pressure if you'd rather not.\n`,
  };
}

export function tutorWarningEmail(input: {
  name: string;
  reason: string;
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const reason = escapeHtml(input.reason);

  return {
    subject: "A warning about your itakitaa account",
    html: layout(`
      <h1 style="${H1}">Hi ${name}, a note from our team.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">A person on our team reviewed a recent concern and recorded a warning on your account. Here is what we saw:</p>
      <p style="margin:0 0 12px;padding:14px 16px;${NOTE_BOX}">${reason}</p>
      <p style="margin:0 0 8px;line-height:1.6;">This is a warning, not a suspension. Please take it seriously: repeated issues can lead to limits on your account.</p>
      <p style="margin:0 0 8px;line-height:1.6;">If you think we've misunderstood something, reply to this email. A human will read it.</p>
      ${button(input.url, "Open your dashboard")}
    `),
    text: `Hi ${input.name},\n\nA person on our team reviewed a recent concern and recorded a warning on your itakitaa account.\n\nWhat we saw:\n${input.reason}\n\nThis is a warning, not a suspension. Repeated issues can lead to limits on your account.\n\nIf you think we've misunderstood something, reply to this email.\n\n${input.url}\n`,
  };
}

export function materialsAddedEmail(input: {
  name: string;
  tutorName: string;
  courseName: string;
  fileNames: string[];
  url: string;
}): { subject: string; html: string; text: string } {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const tutorName = escapeHtml(input.tutorName);
  const courseName = escapeHtml(input.courseName);
  const files = input.fileNames.slice(0, 10);
  const list = files
    .map((file) => `<li style="margin:0 0 4px;">${escapeHtml(file)}</li>`)
    .join("");

  return {
    subject: `New class materials for ${input.courseName}`,
    html: layout(`
      <h1 style="${H1}">New materials from ${tutorName}</h1>
      <p style="margin:0 0 8px;line-height:1.6;">Hi ${name}, your tutor shared ${files.length === 1 ? "a file" : "files"} for your ${courseName} session:</p>
      <ul style="margin:0 0 8px;padding-left:20px;line-height:1.6;">${list}</ul>
      <p style="margin:0 0 8px;line-height:1.6;">You can open them any time from your booking page.</p>
      ${button(input.url, "View materials")}
    `),
    text: `New materials from ${input.tutorName}\n\nYour tutor shared files for your ${input.courseName} session:\n${files.map((file) => `- ${file}`).join("\n")}\n\nOpen them from your booking page: ${input.url}\n`,
  };
}
