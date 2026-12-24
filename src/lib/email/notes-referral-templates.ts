import {
  H1,
  NOTE_BOX,
  IGNORE_NOTE,
  button,
  escapeHtml,
  layout,
} from "@/lib/email/templates";

/**
 * Session notes, parent confirmation and referral reward emails (D069, D070).
 * Same shell as every other email.
 */

type Email = { subject: string; html: string; text: string };

export type NoteForEmail = {
  topics: string;
  progress: string | null;
  homework: string | null;
  nextSteps: string | null;
};

function noteSections(note: NoteForEmail): Array<{ label: string; body: string }> {
  return [
    { label: "What we covered", body: note.topics },
    ...(note.progress ? [{ label: "How it went", body: note.progress }] : []),
    ...(note.homework ? [{ label: "Homework", body: note.homework }] : []),
    ...(note.nextSteps ? [{ label: "Next time", body: note.nextSteps }] : []),
  ];
}

function multiline(value: string): string {
  return escapeHtml(value).replaceAll("\n", "<br />");
}

export function sessionNotesEmail(input: {
  to: "student" | "parent";
  greetingName: string;
  studentFirstName: string;
  tutorName: string;
  courseName: string;
  sessionDate: string;
  note: NoteForEmail;
  url: string;
  /** Parent emails only: one click to stop these emails. */
  stopUrl?: string;
}): Email {
  const greeting = escapeHtml(input.greetingName.split(" ")[0] || "there");
  const tutor = escapeHtml(input.tutorName);
  const course = escapeHtml(input.courseName);
  const student = escapeHtml(input.studentFirstName);
  const date = escapeHtml(input.sessionDate);
  const sections = noteSections(input.note);
  const forParent = input.to === "parent";

  const intro = forParent
    ? `${tutor} wrote these notes after ${student}'s ${course} session on ${date}.`
    : `${tutor} wrote these notes after your ${course} session on ${date}. They're saved on your booking page too.`;

  const subject = forParent
    ? `${input.studentFirstName}'s ${input.courseName} session: notes from ${input.tutorName}`
    : `Your notes from ${input.courseName} with ${input.tutorName}`;

  const html = layout(`
      <h1 style="${H1}">Hi ${greeting}, here's how it went.</h1>
      <p style="margin:0 0 16px;line-height:1.6;">${intro}</p>
      ${sections
        .map(
          (section) => `<p style="margin:0 0 4px;font-size:13px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#545a74;">${escapeHtml(section.label)}</p>
      <p style="margin:0 0 16px;padding:12px 14px;${NOTE_BOX}">${multiline(section.body)}</p>`,
        )
        .join("\n      ")}
      ${forParent ? "" : button(input.url, "Open your booking")}
      ${
        forParent
          ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.6;color:#545a74;">You get these because ${student} added you on itakitaa and you confirmed. <a href="${escapeHtml(input.stopUrl ?? "")}" style="color:#545a74;">Stop these emails</a>.</p>`
          : `<p style="margin:0;font-size:13px;line-height:1.6;color:#545a74;">Questions about the notes? Ask ${tutor} in the booking chat.</p>`
      }
    `);

  const text = [
    `Hi ${input.greetingName.split(" ")[0] || "there"}, here's how it went.`,
    "",
    forParent
      ? `${input.tutorName} wrote these notes after ${input.studentFirstName}'s ${input.courseName} session on ${input.sessionDate}.`
      : `${input.tutorName} wrote these notes after your ${input.courseName} session on ${input.sessionDate}.`,
    "",
    ...sections.flatMap((section) => [`${section.label}:`, section.body, ""]),
    forParent
      ? `Stop these emails: ${input.stopUrl ?? ""}`
      : `Open your booking: ${input.url}`,
    "",
  ].join("\n");

  return { subject, html, text };
}

export function parentConfirmEmail(input: {
  parentName: string;
  studentName: string;
  confirmUrl: string;
  days: number;
}): Email {
  const parent = escapeHtml(input.parentName.split(" ")[0] || "there");
  const student = escapeHtml(input.studentName);

  return {
    subject: `${input.studentName} would like to share their tutoring notes with you`,
    html: layout(`
      <h1 style="${H1}">Hi ${parent},</h1>
      <p style="margin:0 0 12px;line-height:1.6;">${student} studies with tutors on itakitaa and added you to receive a short note after each session: what was covered, how it went, any homework and what comes next.</p>
      <p style="margin:0 0 12px;line-height:1.6;">We only send these once you confirm. You can stop them with one click at any time.</p>
      ${button(input.confirmUrl, "Yes, send me the notes")}
      <p style="margin:0;font-size:13px;line-height:1.6;color:#545a74;">This link works for ${input.days} days. If you don't know ${student}, ignore this email and nothing more will arrive.</p>
    `, IGNORE_NOTE),
    text: `Hi ${input.parentName.split(" ")[0] || "there"},\n\n${input.studentName} studies with tutors on itakitaa and added you to receive a short note after each session: what was covered, how it went, any homework and what comes next.\n\nWe only send these once you confirm: ${input.confirmUrl}\n\nThis link works for ${input.days} days. If you don't know ${input.studentName}, ignore this email and nothing more will arrive.\n`,
  };
}

export function referralRewardEmail(input: {
  name: string;
  friendFirstName: string;
  amount: number;
  expiresOn: string;
  url: string;
}): Email {
  const name = escapeHtml(input.name.split(" ")[0] || "there");
  const friend = escapeHtml(input.friendFirstName);

  return {
    subject: `You've earned ৳${input.amount} off your next session`,
    html: layout(`
      <h1 style="${H1}">Thanks for spreading the word, ${name}.</h1>
      <p style="margin:0 0 12px;line-height:1.6;">${friend} just finished their first session on itakitaa, so ৳${input.amount} comes off your next booking. It's applied automatically when you book; there's nothing to type.</p>
      <p style="margin:0 0 12px;line-height:1.6;">Use it by ${escapeHtml(input.expiresOn)}.</p>
      ${button(input.url, "Book a session")}
    `),
    text: `Thanks for spreading the word.\n\n${input.friendFirstName} just finished their first session on itakitaa, so ৳${input.amount} comes off your next booking. It's applied automatically when you book.\n\nUse it by ${input.expiresOn}.\n\nBook a session: ${input.url}\n`,
  };
}
