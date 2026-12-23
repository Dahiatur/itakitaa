"use client";

import { Bell, CalendarBlank, ChatCircle, ClipboardText, CurrencyCircleDollar, User, WarningCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cx } from "@/components/kit";
import { notificationTime, type NotificationFeed, type NotificationKind } from "@/lib/notifications";

const POLL_MS = 120_000;

const ICONS: Record<NotificationKind, typeof Bell> = {
  booking: CalendarBlank,
  money: CurrencyCircleDollar,
  chat: ChatCircle,
  alert: WarningCircle,
  account: User,
  todo: ClipboardText,
};

/** The bell beside the account button: what happened, and what needs you. */
export function NotificationBell() {
  const pathname = usePathname() || "/";
  const [feed, setFeed] = useState<NotificationFeed | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // Chats already opened in this tab, so leaving one doesn't bring its badge back.
  const readChats = useRef(new Set<string>());
  const panelId = useId();

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const body = await response.json();
      if (!body.ok) throw new Error();
      const next = body.data as NotificationFeed;
      for (const item of next.items) {
        const key = `${item.id}|${item.at}`;
        if (item.kind !== "chat") continue;
        if (item.href === `${window.location.pathname}#chat`) readChats.current.add(key);
        if (readChats.current.has(key)) item.unread = false;
      }
      next.unread = next.items.filter((item) => item.unread).length;
      // A slow, older response must not overwrite a newer one.
      setFeed((current) => (current && current.asOf > next.asOf ? current : next));
      setFailed(false);
      return next;
    } catch {
      setFailed(true);
      return null;
    }
  }, []);

  // Opening marks what is on screen as seen. The dots stay until the next refresh.
  const openPanel = async () => {
    setOpen(true);
    const fresh = await load();
    if (!fresh) return;
    setSeen(fresh.asOf);
    void fetch("/api/notifications/seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ asOf: fresh.asOf }),
    }).catch(() => {});
  };

  // On arrival, on every page change, when the tab comes back, and now and then.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load, pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const items = feed?.items ?? [];
  // To-dos keep counting until they're done; events stop once seen.
  const todos = items.filter((item) => item.at === null).length;
  const count = feed ? (seen === feed.asOf ? todos : feed.unread) : 0;

  return (
    <div ref={root} className="sm:relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={count ? `Notifications, ${count} new` : "Notifications"}
        onClick={() => (open ? setOpen(false) : void openPanel())}
        className="relative flex size-11 items-center justify-center rounded-full text-ink hover:bg-panel focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint"
      >
        <Bell aria-hidden weight={open ? "fill" : "regular"} className="size-6" />
        {count > 0 ? (
          <span
            aria-hidden
            className="absolute right-0.5 top-0.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-margin px-1 text-[0.6875rem] font-bold leading-none text-white ring-2 ring-paper"
          >
            {count > 9 ? "9+" : count}
          </span>
        ) : null}
      </button>
      {open ? (
        // On phones it spans the header; from `sm` it hangs under the bell.
        <div
          id={panelId}
          role="dialog"
          aria-label="Notifications"
          className="absolute inset-x-3 top-[calc(100%+0.25rem)] z-50 rounded-card border border-rule bg-paper p-2 shadow-lift motion-safe:animate-[reveal-up_220ms_var(--ease-out)_both] sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.5rem)] sm:w-96"
        >
          <p className="px-3 py-2 font-display font-bold">Notifications</p>
          <div className="max-h-[min(28rem,65dvh)] overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-3 pb-4 text-small text-muted">
                {feed ? "You're all caught up." : failed ? "Couldn't load notifications. Close and try again." : "Loading…"}
              </p>
            ) : (
              <ul className="space-y-1">
                {items.map((item) => {
                  const Icon = ICONS[item.kind];
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cx(
                          "flex min-h-11 items-start gap-3 rounded-[0.625rem] px-3 py-2.5 hover:bg-panel",
                          item.unread && "bg-ballpoint-soft",
                        )}
                      >
                        <Icon aria-hidden weight="bold" className="mt-0.5 size-5 shrink-0 text-ballpoint" />
                        <span className="min-w-0">
                          <span className="block text-small font-semibold text-ink">{item.title}</span>
                          {item.detail ? <span className="block text-small text-muted">{item.detail}</span> : null}
                          {item.at ? (
                            <span className="block text-xs text-muted">{notificationTime(new Date(item.at))}</span>
                          ) : null}
                        </span>
                        {item.unread ? <span className="sr-only">New</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
