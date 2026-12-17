import Link from "next/link";
import { NotePencil } from "@phosphor-icons/react/dist/ssr";

const noteDate = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export type SessionNoteCardNote = {
  topics: string;
  progress: string | null;
  homework: string | null;
  nextSteps: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function noteSections(note: SessionNoteCardNote) {
  return [
    { label: "What we covered", body: note.topics },
    ...(note.progress ? [{ label: "How it went", body: note.progress }] : []),
    ...(note.homework ? [{ label: "Homework", body: note.homework }] : []),
    ...(note.nextSteps ? [{ label: "Next time", body: note.nextSteps }] : []),
  ];
}

/** The tutor's session note, as the student sees it (D069). */
export function SessionNoteCard(props: {
  note: SessionNoteCardNote;
  tutorName: string;
  /** Students only: a nudge to share notes with a parent. */
  parentLink?: "add" | "on" | null;
}) {
  const edited = props.note.updatedAt.getTime() - props.note.createdAt.getTime() > 60_000;
  return (
    <section id="notes" className="card scroll-mt-24 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <NotePencil aria-hidden weight="bold" className="size-5 text-ballpoint" />
          Notes from {props.tutorName.split(/\s+/)[0]}
        </h2>
        <span className="text-xs text-muted">
          {noteDate.format(props.note.createdAt)}
          {edited ? " · edited" : ""}
        </span>
      </div>
      <dl className="mt-3 space-y-3">
        {noteSections(props.note).map((section) => (
          <div key={section.label}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
              {section.label}
            </dt>
            <dd className="mt-1 whitespace-pre-wrap wrap-break-word rounded-xl border border-rule bg-cream/60 px-3.5 py-2.5 text-sm leading-6">
              {section.body}
            </dd>
          </div>
        ))}
      </dl>
      {props.parentLink === "add" ? (
        <p className="mt-4 text-sm text-muted">
          Want a parent to see these too?{" "}
          <Link href="/account/parent" className="font-semibold text-brand hover:text-brand-dark">
            Add them
          </Link>
          .
        </p>
      ) : props.parentLink === "on" ? (
        <p className="mt-4 text-xs text-muted">A copy went to your parent too.</p>
      ) : null}
    </section>
  );
}
