/**
 * Guided no-show decision (D062). Reads the evidence the platform already
 * records (Meet-link clicks and chat) and suggests which owner rule applies:
 *
 * - student absent, tutor present: no refund, tutor paid as for a completed
 *   session;
 * - tutor absent: full refund (plus goodwill) or a new time, for 1-on-1 and
 *   group seats alike.
 *
 * The suggestion never moves money by itself. The admin confirms it, and
 * choosing the other party needs a written reason (checked on the server).
 */

export type NoShowParty = "STUDENT" | "TUTOR";
export type AttendanceRole = "STUDENT" | "TUTOR";

/** A Meet-link click counts from this many minutes before the start. */
export const JOIN_WINDOW_EARLY_MINUTES = 15;
/** Chat counts as evidence from this many minutes before the start. */
export const CHAT_WINDOW_EARLY_MINUTES = 60;
/** A reason for going against the suggestion must be at least this long. */
export const NO_SHOW_OVERRIDE_NOTE_MIN_LENGTH = 10;

export type AttendanceInput = {
  startAt: Date;
  endAt: Date;
  now: Date;
  joinLogs: readonly { role: AttendanceRole; clickedAt: Date }[];
  messages: readonly { role: AttendanceRole; createdAt: Date }[];
};

export type NoShowVerdict =
  | "NOT_STARTED"
  | "TUTOR_ABSENT"
  | "STUDENT_ABSENT"
  | "BOTH_JOINED"
  | "NO_EVIDENCE";

export type AttendanceAssessment = {
  verdict: NoShowVerdict;
  /** The party the evidence points to, or null when it doesn't point anywhere. */
  suggestedParty: NoShowParty | null;
  studentFirstJoin: Date | null;
  tutorFirstJoin: Date | null;
  studentMessages: number;
  tutorMessages: number;
  /** One plain sentence for the admin. */
  summary: string;
};

function firstInWindow(
  dates: readonly Date[],
  from: number,
  to: number,
): Date | null {
  let first: Date | null = null;
  for (const date of dates) {
    const t = date.getTime();
    if (t < from || t > to) continue;
    if (!first || t < first.getTime()) first = date;
  }
  return first;
}

function countInWindow(dates: readonly Date[], from: number, to: number): number {
  return dates.filter((d) => d.getTime() >= from && d.getTime() <= to).length;
}

export function assessAttendance(input: AttendanceInput): AttendanceAssessment {
  const start = input.startAt.getTime();
  const end = input.endAt.getTime();
  const joinFrom = start - JOIN_WINDOW_EARLY_MINUTES * 60_000;
  const chatFrom = start - CHAT_WINDOW_EARLY_MINUTES * 60_000;

  const clicks = (role: AttendanceRole) =>
    input.joinLogs.filter((l) => l.role === role).map((l) => l.clickedAt);
  const sent = (role: AttendanceRole) =>
    input.messages.filter((m) => m.role === role).map((m) => m.createdAt);

  const studentFirstJoin = firstInWindow(clicks("STUDENT"), joinFrom, end);
  const tutorFirstJoin = firstInWindow(clicks("TUTOR"), joinFrom, end);
  const studentMessages = countInWindow(sent("STUDENT"), chatFrom, end);
  const tutorMessages = countInWindow(sent("TUTOR"), chatFrom, end);

  const base = {
    studentFirstJoin,
    tutorFirstJoin,
    studentMessages,
    tutorMessages,
  };

  if (input.now.getTime() < start) {
    return {
      ...base,
      verdict: "NOT_STARTED",
      suggestedParty: null,
      summary:
        "The session hasn't started yet, so nobody can have missed it. Wait until after the start time.",
    };
  }

  if (studentFirstJoin && tutorFirstJoin) {
    return {
      ...base,
      verdict: "BOTH_JOINED",
      suggestedParty: null,
      summary:
        "Both people opened the Meet link during the session. This doesn't look like a no-show; if they disagree about what happened, treat it as a dispute.",
    };
  }

  if (tutorFirstJoin && !studentFirstJoin) {
    return {
      ...base,
      verdict: "STUDENT_ABSENT",
      suggestedParty: "STUDENT",
      summary:
        "The tutor opened the Meet link and the student didn't. Under the rules the student gets no refund and the tutor is paid in full.",
    };
  }

  if (studentFirstJoin && !tutorFirstJoin) {
    return {
      ...base,
      verdict: "TUTOR_ABSENT",
      suggestedParty: "TUTOR",
      summary:
        "The student opened the Meet link and the tutor didn't. Under the rules the student gets a full refund or a new time.",
    };
  }

  return {
    ...base,
    verdict: "NO_EVIDENCE",
    suggestedParty: null,
    summary:
      "Neither person opened the Meet link through itakitaa, so the records don't show who missed it. Ask both of them before deciding.",
  };
}

/**
 * Server-side check before a no-show is recorded: going against the evidence,
 * or deciding without any, needs a written reason.
 */
export function noShowNeedsReason(
  assessment: Pick<AttendanceAssessment, "suggestedParty">,
  party: NoShowParty,
): boolean {
  return assessment.suggestedParty !== party;
}
