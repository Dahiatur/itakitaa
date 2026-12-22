import { randomUUID } from "crypto";
import { ApiError } from "@/lib/api";
import {
  getR2Config,
  getStorageDriverName,
  type StorageDriverName,
} from "@/lib/env";
import { logger } from "@/lib/logger";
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
import { buildR2SignedPutUrl } from "@/server/storage/r2";
import { looksLikeAllowedFile } from "@/server/storage/verify";

export type UploadTicket = {
  mode: "local" | "r2";
  uploadUrl: string;
  key: string;
  previewUrl: string;
  maxBytes: number;
  /** Headers to send with an R2 PUT; empty for local uploads. */
  headers: Record<string, string>;
};

let reportedMissingStorage = false;

/**
 * The storage driver in use, or null when file storage isn't set up (local
 * disk in production, or R2 settings missing). Pages must keep working then,
 * so callers fall back instead of crashing (D079). Logged once per instance.
 */
export function storageDriver(): StorageDriverName | null {
  try {
    const driver = getStorageDriverName();
    if (driver === "r2") getR2Config();
    return driver;
  } catch (error) {
    if (!reportedMissingStorage) {
      reportedMissingStorage = true;
      logger.error("File storage is not set up", error);
    }
    return null;
  }
}

/** For uploads and downloads: the driver, or a warm 503 when storage is off. */
export function requireStorageDriver(): StorageDriverName {
  const driver = storageDriver();
  if (!driver) {
    throw new ApiError(
      "STORAGE_UNAVAILABLE",
      "File uploads are paused for a little while. Please try again later.",
      503,
    );
  }
  return driver;
}

export function getMediaUrl(key: string | null | undefined): string | null {
  if (!key || !isSafeMediaKey(key)) return null;

  const driver = storageDriver();
  if (!driver) return null;
  if (driver === "r2") {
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

  if (requireStorageDriver() === "r2") {
    const signed = buildR2SignedPutUrl({
      bucket: getR2Config().bucket,
      key,
      contentType: input.contentType,
      size: input.size,
    });
    return {
      mode: "r2",
      uploadUrl: signed.uploadUrl,
      key,
      previewUrl: `${getR2Config().publicBaseUrl}/${key}`,
      maxBytes: input.size,
      headers: signed.headers,
    };
  }

  return {
    mode: "local",
    uploadUrl: "/api/tutor/media/local",
    key,
    previewUrl: `/api/media/${key}`,
    maxBytes: input.size,
    headers: {},
  };
}

export async function storeLocalUpload(input: {
  userId: string;
  key: string;
  contentType: string;
  data: Buffer;
}): Promise<{ key: string; previewUrl: string }> {
  if (storageDriver() !== "local") {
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
