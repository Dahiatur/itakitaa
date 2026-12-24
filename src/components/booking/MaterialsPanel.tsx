"use client";

import {
  DownloadSimple,
  FileDoc,
  FileImage,
  FilePdf,
  FilePpt,
  Paperclip,
  Trash,
  UploadSimple,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { deleteJson, postJson } from "@/lib/client-api";
import {
  MATERIAL_ACCEPT,
  MATERIAL_MAX_MEGABYTES,
  MATERIALS_PER_SESSION,
  formatFileSize,
  materialContentType,
  validateMaterial,
} from "@/lib/materials";

export type MaterialItem = {
  id: string;
  fileName: string;
  kind: string;
  sizeBytes: number;
  createdAt: string;
};

type Ticket = {
  mode: "local" | "r2";
  uploadUrl: string;
  key: string;
  headers: Record<string, string>;
};

const addedAt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Dhaka",
});

function KindIcon({ kind }: { kind: string }) {
  const className = "h-6 w-6";
  if (kind === "PDF") return <FilePdf aria-hidden="true" className={className} />;
  if (kind === "PowerPoint") return <FilePpt aria-hidden="true" className={className} />;
  if (kind === "Word") return <FileDoc aria-hidden="true" className={className} />;
  return <FileImage aria-hidden="true" className={className} />;
}

export function MaterialsPanel(props: {
  bookingId: string;
  canUpload: boolean;
  isGroupClass: boolean;
  initialMaterials: MaterialItem[];
}) {
  const [materials, setMaterials] = useState(props.initialMaterials);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<"uploading" | "checking" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const base = `/api/bookings/${props.bookingId}/materials`;
  const full = materials.length >= MATERIALS_PER_SESSION;

  function pick(next: File | null) {
    setNotice(null);
    setFile(next);
    setError(next ? validateMaterial(next) : null);
  }

  async function upload() {
    if (!file || busy) return;
    const problem = validateMaterial(file);
    if (problem) return setError(problem);

    setBusy("uploading");
    setError(null);
    const fileName = file.name;

    const start = await postJson<Ticket>(base, {
      step: "start",
      fileName,
      contentType: materialContentType(file) ?? file.type,
      size: file.size,
    });
    if (!start.ok) {
      setBusy(null);
      return setError(start.error.message);
    }

    try {
      let response: Response;
      if (start.data.mode === "local") {
        const form = new FormData();
        form.append("key", start.data.key);
        form.append("file", file);
        response = await fetch(start.data.uploadUrl, { method: "POST", body: form });
      } else {
        const { uploadUrl, headers } = start.data;
        response = await fetch(uploadUrl, { method: "PUT", headers, body: file });
      }
      if (!response.ok) throw new Error(String(response.status));
    } catch {
      setBusy(null);
      return setError("The upload didn't go through. Check your connection and try again.");
    }

    setBusy("checking");
    const finish = await postJson<{ material: MaterialItem }>(base, {
      step: "finish",
      key: start.data.key,
      fileName,
    });
    setBusy(null);
    if (!finish.ok) return setError(finish.error.message);

    setMaterials((current) => [finish.data.material, ...current]);
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
    setNotice(
      props.isGroupClass
        ? "Shared with every student in this class. We've emailed them."
        : "Shared with your student. We've emailed them.",
    );
  }

  async function remove(id: string) {
    setRemovingId(id);
    setError(null);
    setNotice(null);
    const result = await deleteJson(`${base}/${id}`);
    setRemovingId(null);
    if (!result.ok) return setError(result.error.message);
    setMaterials((current) => current.filter((item) => item.id !== id));
  }

  return (
    <section id="materials" className="card scroll-mt-24 p-0">
      <header className="flex items-start gap-3 border-b border-rule px-4 py-3 sm:px-5">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ballpoint-soft text-ballpoint">
          <Paperclip aria-hidden="true" className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-body font-bold">Class materials</h2>
          <p className="text-small text-muted">
            {props.canUpload
              ? props.isGroupClass
                ? "Slides, notes and worksheets you share here go to every student in this class."
                : "Share slides, notes and worksheets with your student, before or after the session."
              : "Slides, notes and worksheets from your tutor appear here."}
          </p>
        </div>
      </header>

      {materials.length === 0 ? (
        <p className="px-4 py-5 text-small text-muted sm:px-5">
          {props.canUpload ? "Nothing shared yet." : "Your tutor hasn't shared any files yet. We'll email you when they do."}
        </p>
      ) : (
        <ul className="divide-y divide-rule">
          {materials.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card bg-panel text-ballpoint-dark">
                <KindIcon kind={item.kind} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-medium">{item.fileName}</p>
                <p className="text-small text-muted">
                  {item.kind} · {formatFileSize(item.sizeBytes)} · {addedAt.format(new Date(item.createdAt))}
                </p>
              </div>
              <a
                href={`${base}/${item.id}`}
                className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ballpoint hover:bg-ballpoint-soft"
                aria-label={`Download ${item.fileName}`}
              >
                <DownloadSimple aria-hidden="true" className="h-5 w-5" weight="bold" />
              </a>
              {props.canUpload ? (
                <button
                  type="button"
                  onClick={() => void remove(item.id)}
                  disabled={removingId !== null}
                  className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-margin-soft hover:text-margin-text disabled:opacity-50"
                  aria-label={`Remove ${item.fileName}`}
                >
                  <Trash aria-hidden="true" className="h-5 w-5" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {props.canUpload ? (
        <div className="border-t border-rule px-4 py-4 sm:px-5">
          {/* Outside the full check: removing a file can fail at the limit too. */}
          {error ? (
            <p className="mb-3 text-small text-margin-text" role="alert">{error}</p>
          ) : null}
          {notice ? (
            <p className="success-box mb-3 text-small" role="status">{notice}</p>
          ) : null}
          {full ? (
            <p className="text-small text-muted">
              This session has {MATERIALS_PER_SESSION} files, the most it can hold. Remove one to add another.
            </p>
          ) : (
            <>
              <label
                htmlFor="material-file"
                className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-card border border-dashed border-rule bg-panel px-4 py-4 text-center hover:border-ballpoint"
              >
                <UploadSimple aria-hidden="true" className="h-6 w-6 text-ballpoint" />
                <span className="text-small font-semibold text-ink">
                  {file ? file.name : "Choose a file"}
                </span>
                <span className="text-[12px] text-muted">
                  {file
                    ? formatFileSize(file.size)
                    : `PDF, PowerPoint, Word or image · up to ${MATERIAL_MAX_MEGABYTES} MB`}
                </span>
              </label>
              <input
                ref={inputRef}
                id="material-file"
                type="file"
                accept={MATERIAL_ACCEPT}
                className="sr-only"
                onChange={(event) => pick(event.target.files?.[0] ?? null)}
              />

              <button
                type="button"
                onClick={() => void upload()}
                disabled={!file || Boolean(busy) || Boolean(error && file && validateMaterial(file))}
                className="btn-primary mt-3 w-full sm:w-auto"
              >
                {busy === "uploading"
                  ? "Uploading…"
                  : busy === "checking"
                    ? "Sharing…"
                    : "Share file"}
              </button>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
