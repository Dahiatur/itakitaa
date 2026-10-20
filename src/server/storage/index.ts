import { randomUUID } from "crypto";
import { ApiError } from "@/lib/api";
import { getR2Config, getStorageDriverName } from "@/lib/env";
import {
  buildMediaKey,
  contentTypeForExtension,
  extensionForContentType,
  isOwnedMediaKey,
  isSafeMediaKey,
  uploadKindFromKey,
  validateUpload,
  type UploadKind,
} from "@/lib/upload-rules";
import { writeLocalObject } from "@/server/storage/local";
import { buildR2PostPolicy } from "@/server/storage/r2";
import { looksLikeAllowedFile } from "@/server/storage/verify";

export type UploadTicket = {
  mode: "local" | "r2";
  uploadUrl: string;
  key: string;
  previewUrl: string;
  maxBytes: number;
  fields: Record<string, string>;
};

export function getMediaUrl(key: string | null | undefined): string | null {
  if (!key || !isSafeMediaKey(key)) return null;

  if (getStorageDriverName() === "r2") {
    return `${getR2Config().publicBaseUrl}/${key}`;
  }

  return `/api/media/${key}`;
}

export async function createUploadTicket(input: {
  userId: string;
  kind: UploadKind;
  contentType: string;
  size: number;
}): Promise<UploadTicket> {
  const problem = validateUpload(input.kind, {
    type: input.contentType,
    size: input.size,
  });
  if (problem) {
    throw new ApiError("INVALID_UPLOAD", problem, 400, {
      file: problem,
    });
  }

  const key = buildMediaKey({
    userId: input.userId,
    kind: input.kind,
    contentType: input.contentType,
    id: randomUUID(),
  });

  if (getStorageDriverName() === "r2") {
    const policy = buildR2PostPolicy({
      key,
      kind: input.kind,
      contentType: input.contentType,
    });
    return {
      mode: "r2",
      uploadUrl: policy.uploadUrl,
      key,
      previewUrl: policy.publicUrl,
      maxBytes: input.size,
      fields: policy.fields,
    };
  }

  return {
    mode: "local",
    uploadUrl: "/api/tutor/media/local",
    key,
    previewUrl: `/api/media/${key}`,
    maxBytes: input.size,
    fields: {},
  };
}

export async function storeLocalUpload(input: {
  userId: string;
  key: string;
  contentType: string;
  data: Buffer;
}): Promise<{ key: string; previewUrl: string }> {
  if (getStorageDriverName() !== "local") {
    throw new ApiError(
      "UPLOAD_MODE_MISMATCH",
      "This upload path is only available in local development.",
      400,
    );
  }

  const kind = uploadKindFromKey(input.key, input.userId);
  if (!kind || !isOwnedMediaKey(input.key, input.userId, kind)) {
    throw new ApiError(
      "INVALID_UPLOAD_KEY",
      "That upload link didn't match your account. Please try the upload again.",
      400,
    );
  }

  const problem = validateUpload(kind, {
    type: input.contentType,
    size: input.data.length,
  });
  if (problem) {
    throw new ApiError("INVALID_UPLOAD", problem, 400, { file: problem });
  }

  const extension = input.key.split(".").pop()?.toLowerCase() || "";
  if (extensionForContentType(input.contentType) !== extension) {
    throw new ApiError(
      "INVALID_UPLOAD",
      "That file doesn't match the upload link. Please try again.",
      400,
    );
  }

  if (!looksLikeAllowedFile(kind, input.data)) {
    throw new ApiError(
      "INVALID_UPLOAD",
      "That file doesn't look like a real photo or video. Please choose another one.",
      400,
      { file: "That file doesn't look like a real photo or video." },
    );
  }

  await writeLocalObject(input.key, input.data);

  return {
    key: input.key,
    previewUrl: `/api/media/${input.key}`,
  };
}

export function contentTypeForKey(key: string): string {
  const extension = key.split(".").pop()?.toLowerCase() || "";
  return contentTypeForExtension(extension) || "application/octet-stream";
}
