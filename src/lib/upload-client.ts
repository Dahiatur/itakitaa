"use client";

import type { UploadKind } from "@/lib/upload-rules";

type UploadTicket = {
  mode: "local" | "r2";
  uploadUrl: string;
  key: string;
  previewUrl: string;
  maxBytes: number;
  fields: Record<string, string>;
};

type ApiPayload<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

export type UploadResult =
  | { ok: true; key: string; previewUrl: string }
  | { ok: false; message: string };

function friendlyUploadError(status: number): string {
  if (status === 413) {
    return "That file is too large. Please pick a smaller one.";
  }
  return "We couldn't finish the upload. Check your connection and try again.";
}

export async function uploadTutorMedia(
  file: File,
  kind: UploadKind,
): Promise<UploadResult> {
  let ticketPayload: ApiPayload<UploadTicket>;
  try {
    const response = await fetch("/api/tutor/media/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        contentType: file.type,
        size: file.size,
      }),
    });
    ticketPayload = (await response.json()) as ApiPayload<UploadTicket>;
  } catch {
    return {
      ok: false,
      message:
        "We couldn't reach itakitaa. Check your connection and try again.",
    };
  }

  if (!ticketPayload.ok) {
    return { ok: false, message: ticketPayload.error.message };
  }

  const ticket = ticketPayload.data;

  try {
    if (ticket.mode === "local") {
      const form = new FormData();
      form.append("key", ticket.key);
      form.append("file", file);

      const response = await fetch(ticket.uploadUrl, {
        method: "POST",
        body: form,
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | ApiPayload<{ key: string; previewUrl: string }>
          | null;
        return {
          ok: false,
          message:
            payload && !payload.ok
              ? payload.error.message
              : friendlyUploadError(response.status),
        };
      }

      return {
        ok: true,
        key: ticket.key,
        previewUrl: ticket.previewUrl,
      };
    }

    const form = new FormData();
    for (const [name, value] of Object.entries(ticket.fields)) {
      form.append(name, value);
    }
    form.append("file", file);

    const response = await fetch(ticket.uploadUrl, {
      method: "POST",
      body: form,
    });

    if (!response.ok) {
      return { ok: false, message: friendlyUploadError(response.status) };
    }

    return {
      ok: true,
      key: ticket.key,
      previewUrl: ticket.previewUrl,
    };
  } catch {
    return {
      ok: false,
      message:
        "The upload didn't go through. Check your connection and try again.",
    };
  }
}
