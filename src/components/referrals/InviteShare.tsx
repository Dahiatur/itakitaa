"use client";

import { ShareNetwork, WhatsappLogo } from "@phosphor-icons/react";
import { CopyButton } from "@/components/kit";

/** The code, the link and quick ways to send them (D070). */
export function InviteShare(props: { code: string; link: string; message: string }) {
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border-2 border-dashed border-ballpoint/40 bg-paper px-4 py-3">
        <span className="font-mono text-[1.5rem] font-bold tracking-wider">{props.code}</span>
        <CopyButton value={props.code} label="Copy code" />
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-card border border-rule bg-cream/60 px-3 py-2">
        <span className="min-w-0 flex-1 truncate font-mono text-small text-muted">{props.link}</span>
        <CopyButton value={props.link} label="Copy link" />
      </div>
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(props.message)}`}
          target="_blank"
          rel="noreferrer"
          className="btn-primary inline-flex items-center gap-2"
        >
          <WhatsappLogo aria-hidden weight="bold" className="size-5" />
          Send on WhatsApp
        </a>
        {canShare ? (
          <button
            type="button"
            className="btn-secondary inline-flex items-center gap-2"
            onClick={() => {
              void navigator.share({ text: props.message }).catch(() => {});
            }}
          >
            <ShareNetwork aria-hidden weight="bold" className="size-5" />
            More ways to share
          </button>
        ) : null}
      </div>
    </div>
  );
}
