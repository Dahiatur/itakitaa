import { getAppUrl } from "@/lib/env";
import { sendTrackedEmail, type DbClient } from "@/lib/email/tracked";
import { H1, NOTE_BOX, button, escapeHtml, layout } from "@/lib/email/templates";
import { PAYOUT_CHANGE_HOLD_HOURS, PAYOUT_CONFIRM_LINK_HOURS, maskBkashNumber } from "@/lib/payouts";

/**
 * Emails for the tutor's payout number and weekly payouts (D081).
 */

type Template = { subject: string; html: string; text: string };

const firstName = (name: string) => name.split(" ")[0] || "there";

export function payoutNumberConfirmEmail(input: {
  name: string;
  maskedNumber: string;
  url: string;
  replacesNumber: boolean;
}): Template {
  const name = escapeHtml(firstName(input.name));
  const hold = input.replacesNumber
    ? `To keep your earnings safe, payouts wait ${PAYOUT_CHANGE_HOLD_HOURS} hours after a new number is confirmed.`
    : "Your payouts will go to this number from the next weekly batch.";
  return {
    subject: "Confirm your itakitaa payout number",
    html: layout(`
      <h1 style="${H1}">Confirm your payout number, ${name}.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">You asked us to send your payouts to the bKash number <strong>${escapeHtml(input.maskedNumber)}</strong>. Please confirm it's yours.</p>
      ${button(input.url, "Confirm my payout number")}
      <p style="margin:0 0 8px;line-height:1.6;">${hold} The link works for ${PAYOUT_CONFIRM_LINK_HOURS} hours.</p>
      <p style="margin:0;line-height:1.6;">Didn't ask for this? Don't click the link, change your password, and reply to this email so we can look.</p>
    `),
    text: `Hi ${firstName(input.name)},\n\nYou asked us to send your payouts to the bKash number ${input.maskedNumber}. Confirm it here:\n${input.url}\n\n${hold} The link works for ${PAYOUT_CONFIRM_LINK_HOURS} hours.\n\nDidn't ask for this? Don't click the link, change your password, and reply to this email.\n`,
  };
}

export function payoutNumberChangedEmail(input: {
  name: string;
  oldMasked: string;
  newMasked: string;
}): Template {
  const name = escapeHtml(firstName(input.name));
  return {
    subject: "Your itakitaa payout number changed",
    html: layout(`
      <h1 style="${H1}">Your payout number changed, ${name}.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">Payouts now go to <strong>${escapeHtml(input.newMasked)}</strong> instead of ${escapeHtml(input.oldMasked)}. For your safety, the next payout waits ${PAYOUT_CHANGE_HOLD_HOURS} hours.</p>
      <p style="margin:0;padding:14px 16px;${NOTE_BOX}">If this wasn't you, reply to this email straight away. We'll stop the payout and help you secure your account.</p>
    `),
    text: `Hi ${firstName(input.name)},\n\nPayouts now go to ${input.newMasked} instead of ${input.oldMasked}. For your safety, the next payout waits ${PAYOUT_CHANGE_HOLD_HOURS} hours.\n\nIf this wasn't you, reply to this email straight away.\n`,
  };
}

export function payoutNumberMissingEmail(input: { name: string; url: string }): Template {
  const name = escapeHtml(firstName(input.name));
  return {
    subject: "Add your bKash number so we can pay you",
    html: layout(`
      <h1 style="${H1}">Where should we send your earnings, ${name}?</h1>
      <p style="margin:0 0 12px;line-height:1.6;">We now pay tutors once a week, every Sunday, to a bKash number you confirm. You have earnings coming, so please add yours. It takes a minute.</p>
      ${button(input.url, "Add my bKash number")}
      <p style="margin:0;line-height:1.6;">Your earnings are safe in the meantime and go out in the first weekly batch after you've added it.</p>
    `),
    text: `Hi ${firstName(input.name)},\n\nWe now pay tutors once a week, every Sunday, to a bKash number you confirm. You have earnings coming, so please add yours:\n${input.url}\n\nYour earnings are safe in the meantime.\n`,
  };
}

export function payoutBatchSentEmail(input: {
  name: string;
  amount: number;
  trxId: string;
  maskedNumber: string;
  classes: { code: string; label: string; amount: number }[];
}): Template {
  const name = escapeHtml(firstName(input.name));
  const rows = input.classes
    .map(
      (c) =>
        `<tr><td style="padding:6px 0;border-bottom:1px solid #dde3f6;">${escapeHtml(c.label)} <span style="color:#545a74;">(${escapeHtml(c.code)})</span></td><td style="padding:6px 0;border-bottom:1px solid #dde3f6;text-align:right;white-space:nowrap;">৳${c.amount}</td></tr>`,
    )
    .join("");
  const textRows = input.classes.map((c) => `- ${c.label} (${c.code}): ৳${c.amount}`).join("\n");
  const count = input.classes.length;
  return {
    subject: `Your weekly itakitaa payout: ৳${input.amount}`,
    html: layout(`
      <h1 style="${H1}">Payout sent, ${name}.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">We've sent <strong>৳${input.amount}</strong> to your bKash number ${escapeHtml(input.maskedNumber)} for ${count} class${count === 1 ? "" : "es"}.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border-collapse:collapse;font-size:15px;">${rows}
        <tr><td style="padding:8px 0;font-weight:700;">Total</td><td style="padding:8px 0;text-align:right;font-weight:700;">৳${input.amount}</td></tr>
      </table>
      <p style="margin:0 0 8px;line-height:1.6;">Transaction ID: <strong>${escapeHtml(input.trxId)}</strong></p>
      <p style="margin:0;line-height:1.6;">Thank you for the care you put into teaching. If anything looks wrong, reply to this email.</p>
    `),
    text: `Payout sent.\n\nWe've sent ৳${input.amount} to your bKash number ${input.maskedNumber} for ${count} class${count === 1 ? "" : "es"}:\n${textRows}\n\nTransaction ID: ${input.trxId}\n\nThank you for teaching with itakitaa.\n`,
  };
}

export function payoutsPageUrl(): string {
  return `${getAppUrl()}/tutor/payouts`;
}

export async function sendPayoutNumberConfirmEmail(input: {
  changeId: string;
  user: { id: string; name: string; email: string };
  newNumber: string;
  token: string;
  replacesNumber: boolean;
  client?: DbClient;
}) {
  const url = `${getAppUrl()}/payout-number/confirm?token=${encodeURIComponent(input.token)}`;
  const template = payoutNumberConfirmEmail({
    name: input.user.name,
    maskedNumber: maskBkashNumber(input.newNumber),
    url,
    replacesNumber: input.replacesNumber,
  });
  return sendTrackedEmail({
    dedupeKey: `payout-number:${input.changeId}:confirm`,
    type: "PAYOUT_NUMBER_CONFIRM",
    to: input.user.email,
    userId: input.user.id,
    ...template,
    client: input.client,
  });
}

export async function sendPayoutNumberChangedEmail(input: {
  changeId: string;
  user: { id: string; name: string; email: string };
  oldNumber: string;
  newNumber: string;
  client?: DbClient;
}) {
  const template = payoutNumberChangedEmail({
    name: input.user.name,
    oldMasked: maskBkashNumber(input.oldNumber),
    newMasked: maskBkashNumber(input.newNumber),
  });
  return sendTrackedEmail({
    dedupeKey: `payout-number:${input.changeId}:changed`,
    type: "PAYOUT_NUMBER_CHANGED",
    to: input.user.email,
    userId: input.user.id,
    ...template,
    client: input.client,
  });
}

export async function sendPayoutNumberMissingEmail(input: {
  tutorId: string;
  user: { id: string; name: string; email: string };
  client?: DbClient;
}) {
  const template = payoutNumberMissingEmail({ name: input.user.name, url: payoutsPageUrl() });
  return sendTrackedEmail({
    // Once per tutor: the dashboard banner keeps reminding after that.
    dedupeKey: `payout-number:${input.tutorId}:missing`,
    type: "PAYOUT_NUMBER_MISSING",
    to: input.user.email,
    userId: input.user.id,
    ...template,
    client: input.client,
  });
}

export async function sendPayoutBatchSentEmail(input: {
  transferId: string;
  user: { id: string; name: string; email: string };
  amount: number;
  trxId: string;
  toNumber: string;
  classes: { code: string; label: string; amount: number }[];
  client?: DbClient;
}) {
  const template = payoutBatchSentEmail({
    name: input.user.name,
    amount: input.amount,
    trxId: input.trxId,
    maskedNumber: maskBkashNumber(input.toNumber),
    classes: input.classes,
  });
  return sendTrackedEmail({
    dedupeKey: `payout-transfer:${input.transferId}:sent`,
    type: "PAYOUT_BATCH_SENT",
    to: input.user.email,
    userId: input.user.id,
    ...template,
    client: input.client,
  });
}
