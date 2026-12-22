"use client";

import { useId, useRef, useState } from "react";
import { uploadTutorMedia } from "@/lib/upload-client";
import {
  maxMegabytesFor,
  validateUpload,
  type UploadKind,
} from "@/lib/upload-rules";
import { ProtectedVideo } from "@/components/kit/ProtectedVideo";

const ACCEPT: Record<UploadKind, string> = {
  photo: "image/jpeg,image/png,image/webp",
  video: "video/mp4,video/webm,video/quicktime",
};

export function MediaUploadField(props: {
  kind: UploadKind;
  label: string;
  hint: string;
  valueKey: string | null;
  valueUrl: string | null;
  disabled?: boolean;
  onChange: (value: { key: string | null; url: string | null }) => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);

    const problem = validateUpload(props.kind, {
      type: file.type,
      size: file.size,
    });
    if (problem) {
      setError(problem);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setUploading(true);
    const result = await uploadTutorMedia(file, props.kind);
    setUploading(false);

    if (inputRef.current) inputRef.current.value = "";

    if (!result.ok) {
      setError(result.message);
      return;
    }

    props.onChange({ key: result.key, url: result.previewUrl });
  }

  function remove() {
    setError(null);
    props.onChange({ key: null, url: null });
  }

  return (
    <div>
      <label htmlFor={inputId} className="label">
        {props.label}
      </label>

      {props.valueUrl ? (
        <div className="mb-3 flex flex-col gap-3">
          {props.kind === "photo" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={props.valueUrl}
              alt="Your profile photo"
              className="h-24 w-24 rounded-full border border-line object-cover"
            />
          ) : (
            <ProtectedVideo
              src={props.valueUrl}
              preload="metadata"
              className="w-full max-w-md rounded-xl border border-line bg-black"
            />
          )}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ACCEPT[props.kind]}
          className="sr-only"
          disabled={props.disabled || uploading}
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        <label
          htmlFor={inputId}
          className={`btn-secondary min-h-10 cursor-pointer px-3 py-2 text-sm ${
            props.disabled || uploading ? "opacity-60" : ""
          }`}
        >
          {uploading
            ? "Uploading…"
            : props.valueKey
              ? props.kind === "photo"
                ? "Choose another photo"
                : "Choose another video"
              : props.kind === "photo"
                ? "Upload photo"
                : "Upload video"}
        </label>

        {props.valueKey ? (
          <button
            type="button"
            onClick={remove}
            disabled={props.disabled || uploading}
            className="btn-ghost min-h-10 px-3 py-2 text-sm"
          >
            Remove
          </button>
        ) : null}
      </div>

      <p className="mt-1.5 text-xs leading-5 text-muted">
        {props.hint} Up to {maxMegabytesFor(props.kind)} MB.
      </p>

      {error ? <p className="mt-1 text-sm text-danger">{error}</p> : null}
    </div>
  );
}
