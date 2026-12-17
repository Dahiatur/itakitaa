import { chatReportCategoryLabels } from "@/config/chat";
import { FLAG_TYPE_LABEL } from "@/lib/flags";
import type {
  AdminChatMessage,
  AdminChatReport,
} from "@/server/services/chat-service";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export function AdminChatTranscript({
  messages,
  reports,
}: {
  messages: AdminChatMessage[];
  reports: AdminChatReport[];
}) {
  return (
    <section id="chat" className="card scroll-mt-24 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">Chat transcript</h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Admin read-only. Messages are never edited or deleted. You see the
            original text; participants see contact details hidden.
          </p>
        </div>
        <span className="pill bg-cream text-muted">
          {messages.length} message{messages.length === 1 ? "" : "s"}
        </span>
      </div>

      {reports.length > 0 ? (
        <div className="mt-4 space-y-2">
          <h3 className="text-sm font-semibold">Reports on this booking</h3>
          {reports.map((report) => (
            <div
              key={report.id}
              className="rounded-xl border border-danger/20 bg-danger-soft/50 px-3 py-2.5 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {chatReportCategoryLabels[report.category]}
                </span>
                <span className="pill bg-paper text-muted">
                  {report.status.toLowerCase()}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {report.reporter.name} reported {report.reportedUser.name} ·{" "}
                {dateTime.format(report.createdAt)}
              </p>
              {report.details ? (
                <p className="mt-2 whitespace-pre-wrap wrap-break-word leading-6">
                  {report.details}
                </p>
              ) : (
                <p className="mt-2 text-muted">No note was added.</p>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {messages.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-line bg-cream/60 px-4 py-6 text-center text-sm text-muted">
          No messages on this booking yet.
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {messages.map((message) => {
            const held = message.heldAt !== null && message.releasedAt === null;
            return (
              <li
                key={message.id}
                className="rounded-xl border border-line bg-cream/50 px-3 py-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink">
                    {message.sender.name}{" "}
                    <span className="font-normal text-muted">
                      ({message.sender.role.toLowerCase()})
                    </span>
                  </span>
                  <time className="text-muted">
                    {dateTime.format(message.createdAt)}
                  </time>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap wrap-break-word text-sm leading-6">
                  {message.content}
                </p>
                {held ? (
                  <p className="mt-1.5 rounded-lg bg-paper px-2.5 py-1.5 text-xs leading-5 text-muted">
                    <span className="font-semibold text-danger">Held.</span>{" "}
                    Only the sender can see this message. Release it from
                    Flagged messages if it is fine.
                  </p>
                ) : message.releasedAt ? (
                  <p className="mt-1.5 text-xs text-muted">
                    Held, then released by an admin.
                  </p>
                ) : null}
                {message.flags.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {message.flags.map((flag) => (
                      <span
                        key={flag.id}
                        className="pill bg-danger-soft text-danger"
                      >
                        {FLAG_TYPE_LABEL[flag.type]}:{" "}
                        {flag.matchedText ?? "matched"}
                      </span>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
