import type { NoShowVerdict } from "@/lib/no-show";
import { JOIN_WINDOW_EARLY_MINUTES } from "@/lib/no-show";
import type { AttendanceEvidence } from "@/server/services/attendance-queries";

const time = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const VERDICT: Record<NoShowVerdict, { label: string; tone: string }> = {
  STUDENT_ABSENT: { label: "Student didn't join", tone: "border-accent/30 bg-accent-soft/60" },
  TUTOR_ABSENT: { label: "Tutor didn't join", tone: "border-danger/30 bg-danger-soft/60" },
  BOTH_JOINED: { label: "Both joined", tone: "border-brand/30 bg-brand-soft/60" },
  NO_EVIDENCE: { label: "No join records", tone: "border-line bg-cream" },
  NOT_STARTED: { label: "Not started yet", tone: "border-line bg-cream" },
};

function relative(at: Date, startAt: Date): string {
  const minutes = Math.round((at.getTime() - startAt.getTime()) / 60_000);
  if (minutes === 0) return "at the start";
  const abs = Math.abs(minutes);
  const span = abs >= 120 ? `${Math.round(abs / 60)} h` : `${abs} min`;
  return minutes < 0 ? `${span} before the start` : `${span} after the start`;
}

function Presence({
  who,
  name,
  first,
  messages,
  startAt,
}: {
  who: string;
  name: string;
  first: Date | null;
  messages: number;
  startAt: Date;
}) {
  return (
    <div className="rounded-xl border border-line bg-paper px-3 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{who}</p>
      <p className="mt-0.5 font-semibold">{name}</p>
      <p className={`mt-2 text-sm ${first ? "text-brand-dark" : "text-danger"}`}>
        {first ? `Opened the Meet link ${relative(first, startAt)}` : "Never opened the Meet link in time"}
      </p>
      <p className="mt-1 text-xs text-muted">
        {messages === 0
          ? "No chat messages around the session"
          : `${messages} chat message${messages === 1 ? "" : "s"} around the session`}
      </p>
    </div>
  );
}

/**
 * What the platform's own records say about who turned up (D062). Used on the
 * guided no-show page and in dispute cases.
 */
export function AdminAttendanceEvidence({
  evidence,
  startAt,
  studentName,
  tutorName,
  isGroupSeat,
}: {
  evidence: AttendanceEvidence;
  startAt: Date;
  studentName: string;
  tutorName: string;
  isGroupSeat: boolean;
}) {
  const { assessment, joins } = evidence;
  const verdict = VERDICT[assessment.verdict];

  return (
    <section className="card p-5">
      <h2 className="text-base font-bold">What the records show</h2>
      <div className={`mt-3 rounded-xl border px-3 py-3 ${verdict.tone}`}>
        <p className="text-sm font-bold">{verdict.label}</p>
        <p className="mt-1 text-sm leading-6">{assessment.summary}</p>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Presence
          who="Student"
          name={studentName}
          first={assessment.studentFirstJoin}
          messages={assessment.studentMessages}
          startAt={startAt}
        />
        <Presence
          who="Tutor"
          name={tutorName}
          first={assessment.tutorFirstJoin}
          messages={assessment.tutorMessages}
          startAt={startAt}
        />
      </div>

      <h3 className="mt-5 text-sm font-semibold">Every Meet-link click</h3>
      {joins.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-line bg-cream/60 px-3 py-3 text-sm leading-6 text-muted">
          No clicks recorded on this booking.
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5 text-sm">
          {joins.map((log) => (
            <li
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
            >
              <span>
                <strong>{log.name}</strong>{" "}
                <span className="text-muted">
                  ({log.role === "STUDENT" ? "student" : "tutor"}
                  {log.otherSeat ? ", from another seat in this class" : ""})
                </span>
              </span>
              <span className="text-xs text-muted">
                {time.format(log.clickedAt)} · {relative(log.clickedAt, startAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs leading-5 text-muted">
        A click counts from {JOIN_WINDOW_EARLY_MINUTES} minutes before the start
        until the end. It shows the link was opened, not how long anyone stayed,
        so read the chat too.
        {isGroupSeat
          ? " In a group class the tutor's click on any seat counts for every seat."
          : ""}
      </p>
    </section>
  );
}
