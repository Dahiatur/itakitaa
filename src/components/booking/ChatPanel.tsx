"use client";

import type PusherType from "pusher-js";
import Link from "next/link";
import {
  ArrowDown,
  DotsThreeVertical,
  Flag,
  LockSimple,
  PaperPlaneRight,
  ShieldCheck,
  X,
} from "@phosphor-icons/react";
import {
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Avatar } from "@/components/kit";
import {
  CHAT_MESSAGE_MAX_LENGTH,
  CHAT_POLL_INTERVAL_MS,
  CHAT_REPORT_MAX_LENGTH,
  chatReportCategories,
  chatReportCategoryLabels,
  type ChatReportCategory,
} from "@/config/chat";
import { buildChatRows, splitMessageParts } from "@/lib/chat-view";
import { postJson } from "@/lib/client-api";
import { chatSendNudge } from "@/lib/flags";
import type { ChatMessageDto } from "@/types/chat";

type MessagesResponse = {
  messages: ChatMessageDto[];
  chat: { writable: boolean; closedAt: string | null };
};

type SendResponse = { message: ChatMessageDto };

type ReportResponse = { reportId: string; message: string };

/** A message on screen: saved, or still on its way to the server. */
type PanelMessage = ChatMessageDto & { pending?: boolean };

const messageTime = new Intl.DateTimeFormat("en-BD", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Dhaka",
});

const closedDate = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

/** How close to the bottom still counts as "reading the latest". */
const NEAR_BOTTOM_PX = 120;
/** The counter appears only when it starts to matter. */
const COUNTER_FROM = 200;
const COMPOSER_MAX_HEIGHT_PX = 144;

const STARTERS = {
  student: [
    "Hello! Here's what I'd like to cover in this session:",
    "Should I prepare anything before the session?",
    "I'm finding this topic difficult:",
  ],
  tutor: [
    "Hello! Which topics would you like to focus on?",
    "Please share your class notes or the questions you're stuck on.",
    "Please join the session a few minutes early.",
  ],
} as const;

function mergeMessages(
  current: PanelMessage[],
  incoming: PanelMessage[],
): PanelMessage[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) {
    byId.set(message.id, message);
  }

  return [...byId.values()].sort((a, b) => {
    const byTime = a.createdAt.localeCompare(b.createdAt);
    return byTime !== 0 ? byTime : a.id.localeCompare(b.id);
  });
}

function MessageText({ content, own }: { content: string; own: boolean }) {
  return (
    <>
      {splitMessageParts(content).map((part, index) => {
        if (part.kind === "hidden") {
          return (
            <span
              key={index}
              className={`mx-0.5 inline-flex items-center gap-1 rounded-full px-2 py-px align-baseline text-[13px] font-medium ${
                own
                  ? "bg-paper/20 text-paper"
                  : "bg-ballpoint-soft text-ballpoint-dark"
              }`}
            >
              <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" weight="fill" />
              {part.text}
            </span>
          );
        }
        if (part.kind === "link") {
          return (
            <a
              key={index}
              href={part.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={`break-words underline underline-offset-2 ${
                own ? "text-paper" : "text-ballpoint hover:text-ballpoint-dark"
              }`}
            >
              {part.text}
            </a>
          );
        }
        return <span key={index}>{part.text}</span>;
      })}
    </>
  );
}

export function ChatPanel(props: {
  bookingId: string;
  channelName: string;
  currentUserId: string;
  viewerRole: "student" | "tutor";
  otherName: string;
  otherPhotoUrl: string | null;
  /** Course and session time, shown under the name. */
  contextLine: string;
  initialMessages: ChatMessageDto[];
  initialWritable: boolean;
  closedAtIso: string | null;
  pusher: { key: string; cluster: string } | null;
}) {
  const [messages, setMessages] = useState<PanelMessage[]>(
    props.initialMessages,
  );
  const [writable, setWritable] = useState(props.initialWritable);
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nudgeFor, setNudgeFor] = useState<string | null>(null);
  const [liveState, setLiveState] = useState<"connecting" | "live" | "polling">(
    props.pusher ? "connecting" : "polling",
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [unseen, setUnseen] = useState(0);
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
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const forceScroll = useRef(true);
  const previousCount = useRef(props.initialMessages.length);
  const pusherConnected = useRef(false);
  const pusherKey = props.pusher?.key ?? null;
  const pusherCluster = props.pusher?.cluster ?? null;

  const otherName = props.otherName || "your tutor";
  const otherFirstName = otherName.split(/\s+/)[0] || otherName;

  const rows = useMemo(
    () => buildChatRows(messages, new Date()),
    [messages],
  );

  // Follow new messages only when the reader is already at the bottom, or
  // sent the message themselves. Otherwise offer a "new messages" button.
  useLayoutEffect(() => {
    const element = listRef.current;
    const added = messages.length - previousCount.current;
    previousCount.current = messages.length;
    if (!element) return;

    if (forceScroll.current || nearBottom.current) {
      element.scrollTop = element.scrollHeight;
      forceScroll.current = false;
      setUnseen(0);
    } else if (added > 0) {
      setUnseen((count) => count + added);
    }
  }, [messages]);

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
    if (!reportOpen && !menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setReportOpen(false);
        setMenuOpen(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [reportOpen, menuOpen]);

  // The composer grows with its text up to about six lines.
  useLayoutEffect(() => {
    const element = composerRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, COMPOSER_MAX_HEIGHT_PX)}px`;
  }, [content]);

  function onListScroll() {
    const element = listRef.current;
    if (!element) return;
    nearBottom.current =
      element.scrollHeight - element.scrollTop - element.clientHeight <
      NEAR_BOTTOM_PX;
    if (nearBottom.current && unseen > 0) setUnseen(0);
  }

  function jumpToLatest() {
    const element = listRef.current;
    if (!element) return;
    element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
    setUnseen(0);
  }

  async function sendMessage(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!writable || sending) return;

    const text = content.trim();
    if (!text) return;

    // D066: say what will be hidden before it goes, like Airbnb and Upwork do.
    if (chatSendNudge(text, otherFirstName)) {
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

    // Show the message at once; the saved copy replaces it.
    const tempId = `pending-${Date.now()}`;
    forceScroll.current = true;
    setMessages((current) =>
      mergeMessages(current, [
        {
          id: tempId,
          content: text,
          hidden: [],
          createdAt: new Date().toISOString(),
          sender: { id: props.currentUserId, name: "You" },
          pending: true,
        },
      ]),
    );
    setContent("");

    const result = await postJson<SendResponse>(
      `/api/bookings/${props.bookingId}/messages`,
      { content: text },
    );

    setSending(false);
    setMessages((current) => current.filter((message) => message.id !== tempId));

    if (!result.ok) {
      setError(result.error.message);
      setContent(text);
      if (
        result.error.code === "CHAT_READ_ONLY" ||
        result.error.code === "CHAT_CLOSED"
      ) {
        setWritable(false);
      }
      return;
    }

    forceScroll.current = true;
    setMessages((current) => mergeMessages(current, [result.data.message]));
    composerRef.current?.focus();
  }

  function onComposerKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends on a keyboard; on phones Enter stays a new line.
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      window.matchMedia("(pointer: fine)").matches
    ) {
      event.preventDefault();
      void sendMessage();
    }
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

  const remaining = CHAT_MESSAGE_MAX_LENGTH - content.length;
  const nudge = nudgeFor ? chatSendNudge(nudgeFor, otherFirstName) : null;
  const canSend = writable && !sending && content.trim().length > 0;

  return (
    <section
      aria-label={`Chat with ${otherName}`}
      className="card flex h-[min(42rem,calc(100svh-9rem))] min-h-[30rem] flex-col overflow-hidden p-0"
    >
      {/* Header: who you're talking to and about what. */}
      <header className="flex items-center gap-3 border-b border-rule px-4 py-3 sm:px-5">
        <Avatar
          name={otherName}
          photoUrl={props.otherPhotoUrl}
          className="h-10 w-10 rounded-full text-small"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-body font-bold leading-tight">
            {otherName}
          </h2>
          <p className="truncate text-small text-muted">{props.contextLine}</p>
        </div>
        <span
          className="hidden items-center gap-1.5 text-small text-muted sm:inline-flex"
          title={
            liveState === "live"
              ? "New messages arrive instantly"
              : "New messages appear within a few seconds"
          }
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              liveState === "live" ? "bg-ballpoint" : "bg-rule"
            }`}
          />
          {liveState === "live" ? "Live" : liveState === "connecting" ? "Connecting" : "Auto-updating"}
        </span>
        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-label="Chat options"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="press flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-panel hover:text-ink"
          >
            <DotsThreeVertical aria-hidden="true" className="h-5 w-5" weight="bold" />
          </button>
          {menuOpen ? (
            <div
              role="menu"
              className="absolute right-0 top-12 z-20 w-60 overflow-hidden rounded-card border border-rule bg-paper py-1 shadow-lift"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setReportError(null);
                  setReportOpen(true);
                }}
                className="flex min-h-11 w-full items-center gap-2.5 px-4 text-left text-small font-semibold text-margin-text hover:bg-margin-soft"
              >
                <Flag aria-hidden="true" className="h-4 w-4" />
                Report a problem
              </button>
              <Link
                role="menuitem"
                href="/policies/terms"
                className="flex min-h-11 w-full items-center gap-2.5 px-4 text-small text-ink hover:bg-panel"
              >
                <ShieldCheck aria-hidden="true" className="h-4 w-4 text-muted" />
                Chat safety rules
              </Link>
            </div>
          ) : null}
        </div>
      </header>

      {/* Safety note, always visible but quiet. */}
      <div className="flex items-center gap-2 border-b border-rule bg-panel px-4 py-2 text-small leading-snug text-muted sm:px-5">
        <ShieldCheck
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-ballpoint"
          weight="fill"
        />
        <p>
          Keep chat and payments on itakitaa. Phone numbers, emails and outside
          links are hidden for safety.
        </p>
      </div>

      {/* Conversation */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={listRef}
          onScroll={onListScroll}
          className="h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
          aria-live="polite"
          aria-relevant="additions"
        >
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <Avatar
                name={otherName}
                photoUrl={props.otherPhotoUrl}
                className="h-14 w-14 rounded-full text-body"
              />
              <p className="mt-3 font-display text-body font-bold">
                Say hello to {otherFirstName}
              </p>
              <p className="mt-1 max-w-xs text-small text-muted">
                {props.viewerRole === "student"
                  ? "Share what you'd like to cover so your tutor can prepare."
                  : "Ask what your student would like to cover so you can prepare."}
              </p>
              {writable ? (
                <div className="mt-4 flex max-w-md flex-wrap justify-center gap-2">
                  {STARTERS[props.viewerRole].map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => {
                        setContent(starter + " ");
                        composerRef.current?.focus();
                      }}
                      className="press min-h-11 rounded-full border border-rule bg-paper px-3.5 py-2 text-left text-small text-ink hover:border-ballpoint hover:text-ballpoint"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <ol className="flex flex-col">
              {rows.map((row) => {
                if (row.kind === "day") {
                  return (
                    <li
                      key={row.key}
                      className="my-3 flex justify-center first:mt-0"
                    >
                      <span className="rounded-full bg-panel px-3 py-1 text-[12px] font-semibold text-muted">
                        {row.label}
                      </span>
                    </li>
                  );
                }

                const { message, first, last } = row;
                const own = message.sender.id === props.currentUserId;
                // Bubbles in one run sit close, with tight corners on the
                // sender's side, like most messaging apps.
                const corner = own
                  ? `rounded-br-md ${first ? "" : "rounded-tr-md"}`
                  : `rounded-bl-md ${first ? "" : "rounded-tl-md"}`;

                return (
                  <li
                    key={row.key}
                    className={`flex items-end gap-2 ${own ? "justify-end" : "justify-start"} ${
                      first ? "mt-3" : "mt-0.5"
                    }`}
                  >
                    {!own ? (
                      <span className="w-8 shrink-0">
                        {last ? (
                          <Avatar
                            name={otherName}
                            photoUrl={props.otherPhotoUrl}
                            className="h-8 w-8 rounded-full text-[12px]"
                          />
                        ) : null}
                      </span>
                    ) : null}
                    <div
                      className={`flex max-w-[80%] flex-col sm:max-w-[70%] ${
                        own ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`rounded-2xl px-3.5 py-2 text-body leading-relaxed ${corner} ${
                          own
                            ? "bg-ballpoint text-paper"
                            : "bg-panel text-ink"
                        } ${message.pending ? "opacity-70" : ""}`}
                      >
                        <p className="whitespace-pre-wrap wrap-break-word">
                          <MessageText content={message.content} own={own} />
                        </p>
                      </div>
                      {last ? (
                        <p className="mt-1 px-1 text-[12px] text-muted">
                          {message.pending
                            ? "Sending…"
                            : messageTime.format(new Date(message.createdAt))}
                          {!message.pending && message.hidden.length > 0
                            ? own
                              ? ` · Contact details hidden from ${otherFirstName}`
                              : " · Contact details hidden"
                            : ""}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {unseen > 0 ? (
          <button
            type="button"
            onClick={jumpToLatest}
            className="press absolute bottom-3 left-1/2 inline-flex min-h-10 -translate-x-1/2 items-center gap-1.5 rounded-full bg-ink px-4 text-small font-semibold text-paper shadow-lift"
          >
            <ArrowDown aria-hidden="true" className="h-4 w-4" weight="bold" />
            {unseen === 1 ? "1 new message" : `${unseen} new messages`}
          </button>
        ) : null}
      </div>

      {/* Composer */}
      <div className="border-t border-rule bg-paper px-3 pb-3 pt-2.5 sm:px-4">
        {reportConfirmation ? (
          <div className="success-box mb-2.5 flex items-start justify-between gap-3 text-small">
            <span>{reportConfirmation}</span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setReportConfirmation(null)}
              className="shrink-0"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {!writable ? (
          <div className="flex items-start gap-2.5 rounded-card bg-panel px-4 py-3 text-small leading-relaxed text-muted">
            <LockSimple aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              This booking has ended, so the chat is closed.
              {props.closedAtIso
                ? ` You can read it until ${closedDate.format(
                    new Date(props.closedAtIso),
                  )}.`
                : ""}
            </p>
          </div>
        ) : (
          <form onSubmit={sendMessage}>
            {nudge ? (
              <div
                role="alert"
                className="mb-2.5 rounded-card border border-highlighter-ink/25 bg-highlighter-soft px-3.5 py-3 text-small leading-relaxed"
              >
                <p className="font-semibold text-ink">{nudge.title}</p>
                <p className="mt-0.5 text-muted">{nudge.body}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNudgeFor(null);
                      composerRef.current?.focus();
                    }}
                    className="btn-primary min-h-11 px-4 py-2 text-small"
                  >
                    Edit message
                  </button>
                  <button
                    type="button"
                    onClick={() => void deliver(nudgeFor as string)}
                    disabled={sending}
                    className="btn-secondary min-h-11 px-4 py-2 text-small"
                  >
                    Send anyway
                  </button>
                </div>
              </div>
            ) : null}

            {error ? (
              <p className="mb-2 text-small text-margin-text" role="alert">
                {error}
              </p>
            ) : null}

            <div className="flex items-end gap-2">
              <label htmlFor="chat-message" className="sr-only">
                Message {otherName}
              </label>
              <textarea
                ref={composerRef}
                id="chat-message"
                value={content}
                onChange={(event) => {
                  setContent(event.target.value);
                  if (error) setError(null);
                  if (nudgeFor) setNudgeFor(null);
                }}
                onKeyDown={onComposerKeyDown}
                rows={1}
                maxLength={CHAT_MESSAGE_MAX_LENGTH}
                placeholder={`Message ${otherFirstName}…`}
                className="block max-h-36 min-h-12 flex-1 resize-none rounded-3xl border border-rule bg-panel px-4 py-3 text-body leading-snug text-ink placeholder:text-muted focus:border-ballpoint focus:bg-paper focus:outline-none focus:ring-2 focus:ring-ballpoint/20"
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={!canSend}
                className="press flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ballpoint text-paper transition-colors hover:bg-ballpoint-dark disabled:bg-rule disabled:text-muted"
              >
                <PaperPlaneRight aria-hidden="true" className="h-5 w-5" weight="fill" />
              </button>
            </div>
            <div
              className={`mt-1.5 items-center justify-between gap-3 px-2 text-[12px] text-muted ${
                remaining < COUNTER_FROM ? "flex" : "hidden sm:flex"
              }`}
            >
              <span className="hidden sm:inline">
                Enter to send · Shift + Enter for a new line
              </span>
              {remaining < COUNTER_FROM ? (
                <span
                  className={`ml-auto ${remaining < 50 ? "text-margin-text" : ""}`}
                >
                  {remaining} characters left
                </span>
              ) : null}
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
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-rule bg-paper p-5 shadow-lift"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="report-title" className="font-display text-title font-bold">
                  Report a problem
                </h3>
                <p className="mt-1 text-small leading-relaxed text-muted">
                  Our team will review the conversation. Your report is kept
                  confidential.
                </p>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">
                  Reports are handled under the{" "}
                  <Link
                    href="/policies/academic-integrity"
                    className="font-semibold text-ballpoint hover:text-ballpoint-dark"
                  >
                    Academic Integrity Policy
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/policies/privacy"
                    className="font-semibold text-ballpoint hover:text-ballpoint-dark"
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-panel hover:text-ink"
                aria-label="Close report dialog"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={sendReport} className="mt-4 space-y-4">
              <fieldset>
                <legend className="text-small font-semibold">
                  What happened?
                </legend>
                <div className="mt-2 space-y-2">
                  {chatReportCategories.map((category) => (
                    <label
                      key={category}
                      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-card border border-rule px-3 py-2 text-small has-checked:border-ballpoint has-checked:bg-ballpoint-soft hover:bg-panel"
                    >
                      <input
                        type="radio"
                        name="report-category"
                        value={category}
                        checked={reportCategory === category}
                        onChange={() => setReportCategory(category)}
                        className="accent-ballpoint"
                      />
                      <span>{chatReportCategoryLabels[category]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div>
                <label htmlFor="report-details" className="text-small font-semibold">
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
                <p className="text-small text-margin-text" role="alert">
                  {reportError}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="btn-secondary min-h-11 px-4 py-2 text-small"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn min-h-11 bg-margin px-4 py-2 text-small text-white hover:bg-margin-text"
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
