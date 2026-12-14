"use client";

import type PusherType from "pusher-js";
import Link from "next/link";
import {
  type FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  CHAT_MESSAGE_MAX_LENGTH,
  CHAT_POLL_INTERVAL_MS,
  CHAT_REPORT_MAX_LENGTH,
  chatReportCategories,
  chatReportCategoryLabels,
  type ChatReportCategory,
} from "@/config/chat";
import { postJson } from "@/lib/client-api";
import { chatSendNudge } from "@/lib/flags";
import type { ChatMessageDto } from "@/types/chat";

type MessagesResponse = {
  messages: ChatMessageDto[];
  chat: { writable: boolean; closedAt: string | null };
};

type SendResponse = { message: ChatMessageDto };

type ReportResponse = { reportId: string; message: string };

const messageTime = new Intl.DateTimeFormat("en-BD", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Dhaka",
});

const closedDate = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

function mergeMessages(
  current: ChatMessageDto[],
  incoming: ChatMessageDto[],
): ChatMessageDto[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) {
    byId.set(message.id, message);
  }

  return [...byId.values()].sort((a, b) => {
    const byTime = a.createdAt.localeCompare(b.createdAt);
    return byTime !== 0 ? byTime : a.id.localeCompare(b.id);
  });
}

export function ChatPanel(props: {
  bookingId: string;
  channelName: string;
  currentUserId: string;
  otherName: string;
  initialMessages: ChatMessageDto[];
  initialWritable: boolean;
  closedAtIso: string | null;
  pusher: { key: string; cluster: string } | null;
}) {
  const [messages, setMessages] = useState(props.initialMessages);
  const [writable, setWritable] = useState(props.initialWritable);
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nudgeFor, setNudgeFor] = useState<string | null>(null);
  const [liveState, setLiveState] = useState<"connecting" | "live" | "polling">(
    props.pusher ? "connecting" : "polling",
  );
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] =
    useState<ChatReportCategory>("HARASSMENT");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportConfirmation, setReportConfirmation] = useState<string | null>(
    null,
  );

  const listRef = useRef<HTMLDivElement>(null);
  const previousCount = useRef(props.initialMessages.length);
  const pusherConnected = useRef(false);
  const pusherKey = props.pusher?.key ?? null;
  const pusherCluster = props.pusher?.cluster ?? null;

  useEffect(() => {
    const element = listRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, []);

  useEffect(() => {
    if (messages.length <= previousCount.current) {
      previousCount.current = messages.length;
      return;
    }

    previousCount.current = messages.length;
    const element = listRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    let disposed = false;
    let pusherClient: PusherType | null = null;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let reading = false;
    pusherConnected.current = false;

    async function readMessages() {
      if (disposed || reading) return;
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }

      reading = true;
      try {
        const response = await fetch(
          `/api/bookings/${props.bookingId}/messages`,
          { cache: "no-store" },
        );
        if (disposed || response.status === 410) {
          if (response.status === 410) setWritable(false);
          return;
        }
        if (!response.ok) return;

        const payload = (await response.json().catch(() => null)) as
          | { ok: true; data: MessagesResponse }
          | { ok: false }
          | null;
        if (disposed || !payload?.ok) return;

        setMessages((current) =>
          mergeMessages(current, payload.data.messages),
        );
        setWritable(payload.data.chat.writable);
      } catch {
        // The next poll or reload will catch up. Messages are already saved.
      } finally {
        reading = false;
      }
    }

    function schedulePoll() {
      if (disposed) return;
      // Poll fast until Pusher actually connects; slow down once live.
      const delay = pusherConnected.current
        ? CHAT_POLL_INTERVAL_MS * 4
        : CHAT_POLL_INTERVAL_MS;
      pollTimer = setTimeout(async () => {
        await readMessages();
        schedulePoll();
      }, delay);
    }

    if (pusherKey && pusherCluster) {
      import("pusher-js")
        .then(({ default: Pusher }) => {
          if (disposed) return;

          const client = new Pusher(pusherKey, {
            cluster: pusherCluster,
            channelAuthorization: {
              endpoint: "/api/chat/auth",
              transport: "ajax",
            },
          });
          pusherClient = client;

          const channel = client.subscribe(props.channelName);
          channel.bind("new-message", (data: unknown) => {
            const payload = data as { message?: ChatMessageDto } | null;
            if (!payload?.message) return;
            setMessages((current) =>
              mergeMessages(current, [payload.message as ChatMessageDto]),
            );
          });

          client.connection.bind(
            "state_change",
            (states: { current: string }) => {
              if (disposed) return;
              const connected = states.current === "connected";
              pusherConnected.current = connected;
              setLiveState(
                connected
                  ? "live"
                  : states.current === "connecting" ||
                      states.current === "initialized"
                    ? "connecting"
                    : "polling",
              );
            },
          );
        })
        .catch(() => {
          if (!disposed) {
            pusherConnected.current = false;
            setLiveState("polling");
          }
        });
    }

    // Pusher gets a slower safety poll. Without it, polling is the transport.
    schedulePoll();

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void readMessages();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      disposed = true;
      if (pollTimer) clearTimeout(pollTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      pusherClient?.disconnect();
    };
  }, [props.bookingId, props.channelName, pusherKey, pusherCluster]);

  useEffect(() => {
    if (!reportOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReportOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reportOpen]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!writable || sending) return;

    const text = content.trim();
    if (!text) {
      setError("Please type a message first.");
      return;
    }

    // D066: say what will be hidden before it goes, like Airbnb and Upwork do.
    if (chatSendNudge(text, props.otherName || "your tutor")) {
      setNudgeFor(text);
      return;
    }

    await deliver(text);
  }

  async function deliver(text: string) {
    if (!writable || sending) return;
    setSending(true);
    setError(null);
    setNudgeFor(null);

    const result = await postJson<SendResponse>(
      `/api/bookings/${props.bookingId}/messages`,
      { content: text },
    );

    setSending(false);

    if (!result.ok) {
      setError(result.error.message);
      if (
        result.error.code === "CHAT_READ_ONLY" ||
        result.error.code === "CHAT_CLOSED"
      ) {
        setWritable(false);
      }
      return;
    }

    setMessages((current) => mergeMessages(current, [result.data.message]));
    setContent("");
  }

  async function sendReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reportSending) return;

    setReportSending(true);
    setReportError(null);

    const result = await postJson<ReportResponse>(
      `/api/bookings/${props.bookingId}/report`,
      { category: reportCategory, details: reportDetails },
    );

    setReportSending(false);

    if (!result.ok) {
      setReportError(result.error.message);
      return;
    }

    setReportOpen(false);
    setReportDetails("");
    setReportConfirmation(result.data.message);
  }

  const otherName = props.otherName || "your tutor";
  const remaining = CHAT_MESSAGE_MAX_LENGTH - content.length;
  const nudge = nudgeFor ? chatSendNudge(nudgeFor, otherName) : null;

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-base font-bold">Chat with {otherName}</h2>
          <p className="mt-1 text-xs text-muted">
            Keep messages about the session. Chats are stored in case support
            needs to review them.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="pill bg-cream text-muted">
            {liveState === "live"
              ? "Live"
              : liveState === "connecting"
                ? "Connecting"
                : "Refreshes every 8s"}
          </span>
          <button
            type="button"
            onClick={() => {
              setReportError(null);
              setReportOpen(true);
            }}
            className="text-xs font-semibold text-danger hover:underline"
          >
            Report
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 border-b border-line bg-brand-soft/40 px-4 py-2.5 text-xs leading-5 text-ink sm:px-5">
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="mt-0.5 h-4 w-4 shrink-0 text-brand-dark"
          fill="currentColor"
        >
          <path d="M10 1.5 3 4.3v5.2c0 4.2 2.9 8 7 9 4.1-1 7-4.8 7-9V4.3L10 1.5Zm3.2 6.3-4 4.4a.8.8 0 0 1-1.1 0L6.4 10.5a.8.8 0 1 1 1.1-1.1l1.2 1.1 3.4-3.8a.8.8 0 0 1 1.1 1.1Z" />
        </svg>
        <p>
          <span className="font-semibold">
            Stay protected: chat and pay only on itakitaa.
          </span>{" "}
          Phone numbers, emails and outside links are hidden automatically.
          Refunds and support only cover sessions booked and paid here.
        </p>
      </div>

      <div
        ref={listRef}
        className="max-h-104 min-h-48 space-y-3 overflow-y-auto bg-cream/40 px-3 py-4 sm:px-4"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-paper px-4 py-8 text-center text-sm leading-6 text-muted">
            No messages yet. Introduce yourself and share what you&apos;d like
            to cover.
          </div>
        ) : (
          messages.map((message) => {
            const isOwn = message.sender.id === props.currentUserId;
            return (
              <div
                key={message.id}
                className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                    isOwn
                      ? "rounded-br-md bg-brand text-white"
                      : "rounded-bl-md border border-line bg-paper text-ink"
                  }`}
                >
                  <p className="whitespace-pre-wrap wrap-break-word">
                    {message.content}
                  </p>
                </div>
                {message.hidden.length > 0 ? (
                  <p className="mt-1 px-1 text-[11px] text-muted">
                    {isOwn
                      ? `Contact details were hidden from ${otherName}.`
                      : "itakitaa hid contact details in this message."}
                  </p>
                ) : null}
                <p className="mt-1 px-1 text-[11px] text-muted">
                  {isOwn ? "You" : message.sender.name} ·{" "}
                  {messageTime.format(new Date(message.createdAt))}
                </p>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-line p-3 sm:p-4">
        {reportConfirmation ? (
          <div className="success-box mb-3 text-sm">{reportConfirmation}</div>
        ) : null}

        {!writable ? (
          <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
            This booking has ended, so the chat is now closed.
            {props.closedAtIso
              ? ` You can read it until ${closedDate.format(
                  new Date(props.closedAtIso),
                )}, then it closes for privacy.`
              : ""}
          </div>
        ) : (
          <form onSubmit={sendMessage}>
            <label htmlFor="chat-message" className="sr-only">
              Message
            </label>
            <textarea
              id="chat-message"
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                if (error) setError(null);
                if (nudgeFor) setNudgeFor(null);
              }}
              rows={2}
              maxLength={CHAT_MESSAGE_MAX_LENGTH}
              placeholder={`Message ${otherName} about this session…`}
              className="field min-h-20 resize-y"
            />

            {error ? (
              <p className="mt-1.5 text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}

            {nudge ? (
              <div
                role="alert"
                className="mt-2 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-3 text-sm leading-6"
              >
                <p className="font-semibold text-ink">{nudge.title}</p>
                <p className="mt-0.5 text-muted">{nudge.body}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNudgeFor(null);
                      document.getElementById("chat-message")?.focus();
                    }}
                    className="btn-primary min-h-10 px-4 py-2 text-sm"
                  >
                    Edit message
                  </button>
                  <button
                    type="button"
                    onClick={() => void deliver(nudgeFor as string)}
                    disabled={sending}
                    className="btn-secondary min-h-10 px-4 py-2 text-sm"
                  >
                    Send anyway
                  </button>
                </div>
              </div>
            ) : null}

            <div className="mt-2 flex items-center justify-between gap-3">
              <span
                className={`text-xs ${
                  remaining < 100 ? "text-danger" : "text-muted"
                }`}
              >
                {remaining} characters left
              </span>
              <button
                type="submit"
                className="btn-primary min-h-10 px-4 py-2 text-sm"
                disabled={sending || content.trim().length === 0}
              >
                {sending ? "Sending…" : "Send"}
              </button>
            </div>
          </form>
        )}
      </div>

      {reportOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setReportOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-title"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-paper p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="report-title" className="text-lg font-bold">
                  Report this chat
                </h3>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Our team will review the conversation. Your report is kept
                  confidential.
                </p>
                <p className="mt-2 text-xs leading-5 text-muted">
                  Reports are handled under the{" "}
                  <Link
                    href="/policies/academic-integrity"
                    className="font-semibold text-brand hover:text-brand-dark"
                  >
                    Academic Integrity Policy
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/policies/privacy"
                    className="font-semibold text-brand hover:text-brand-dark"
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="min-h-9 rounded-lg px-2 text-lg text-muted hover:text-ink"
                aria-label="Close report dialog"
              >
                ×
              </button>
            </div>

            <form onSubmit={sendReport} className="mt-4 space-y-4">
              <fieldset>
                <legend className="text-sm font-semibold">
                  What happened?
                </legend>
                <div className="mt-2 space-y-2">
                  {chatReportCategories.map((category) => (
                    <label
                      key={category}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2.5 text-sm hover:bg-cream"
                    >
                      <input
                        type="radio"
                        name="report-category"
                        value={category}
                        checked={reportCategory === category}
                        onChange={() => setReportCategory(category)}
                        className="mt-1 accent-brand"
                      />
                      <span>{chatReportCategoryLabels[category]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="report-details"
                  className="text-sm font-semibold"
                >
                  Anything else we should know?{" "}
                  <span className="font-normal text-muted">(optional)</span>
                </label>
                <textarea
                  id="report-details"
                  value={reportDetails}
                  onChange={(event) => setReportDetails(event.target.value)}
                  rows={3}
                  maxLength={CHAT_REPORT_MAX_LENGTH}
                  className="field mt-1.5 min-h-20"
                  placeholder="A short description is enough."
                />
              </div>

              {reportError ? (
                <p className="text-sm text-danger" role="alert">
                  {reportError}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="btn-secondary min-h-10 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary min-h-10 px-4 py-2 text-sm"
                  disabled={reportSending}
                >
                  {reportSending ? "Sending…" : "Send report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
