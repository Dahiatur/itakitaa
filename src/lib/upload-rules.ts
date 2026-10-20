export type UploadKind = "photo" | "video";

export const MEGABYTE = 1024 * 1024;

export const PHOTO_MAX_BYTES = 5 * MEGABYTE;
export const VIDEO_MAX_BYTES = 50 * MEGABYTE;

export const PHOTO_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const VIDEO_CONTENT_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export type PhotoContentType = (typeof PHOTO_CONTENT_TYPES)[number];
export type VideoContentType = (typeof VIDEO_CONTENT_TYPES)[number];

const EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

const ALLOWED_EXTENSIONS: Record<UploadKind, string[]> = {
  photo: ["jpg", "png", "webp"],
  video: ["mp4", "webm", "mov"],
};

const MEDIA_ROOT = "tutor-media";

export function maxBytesFor(kind: UploadKind): number {
  return kind === "photo" ? PHOTO_MAX_BYTES : VIDEO_MAX_BYTES;
}

export function maxMegabytesFor(kind: UploadKind): number {
  return kind === "photo" ? 5 : 50;
}

export function uploadKindLabel(kind: UploadKind): string {
  return kind === "photo" ? "photo" : "video";
}

/**
 * Returns a warm, plain-language problem, or null when the file is acceptable.
 * Kept isomorphic so the browser can fail fast and the server can re-check.
 */
export function validateUpload(
  kind: UploadKind,
  input: { type?: string | null; size?: number | null },
): string | null {
  const type = (input.type || "").toLowerCase().trim();
  const size = typeof input.size === "number" ? input.size : 0;

  if (kind === "photo") {
    if (!(PHOTO_CONTENT_TYPES as readonly string[]).includes(type)) {
      return "That photo needs to be a JPG, PNG, or WebP image.";
    }
    if (!size) {
      return "That photo looks empty. Please choose another file.";
    }
    if (size > PHOTO_MAX_BYTES) {
      return "That photo is a little too big — please keep it under 5 MB.";
    }
    return null;
  }

  if (!(VIDEO_CONTENT_TYPES as readonly string[]).includes(type)) {
    return "That video needs to be an MP4, WebM, or MOV file. Please don't upload a web page or document.";
  }
  if (!size) {
    return "That video looks empty. Please choose another file.";
  }
  if (size > VIDEO_MAX_BYTES) {
    return "That video is a little too big — please keep it under 50 MB.";
  }
  return null;
}

export function extensionForContentType(contentType: string): string | null {
  return EXTENSION_BY_CONTENT_TYPE[contentType.toLowerCase().trim()] || null;
}

export function contentTypeForExtension(extension: string): string | null {
  return CONTENT_TYPE_BY_EXTENSION[extension.toLowerCase().trim()] || null;
}

export function buildMediaKey(input: {
  userId: string;
  kind: UploadKind;
  contentType: string;
  id: string;
}): string {
  const extension = extensionForContentType(input.contentType);
  if (!extension) {
    throw new Error("Unsupported media type.");
  }
  return `${MEDIA_ROOT}/${input.userId}/${input.kind}/${input.id}.${extension}`;
}

export function uploadKindFromKey(
  key: string,
  userId: string,
): UploadKind | null {
  if (!isSafeMediaKey(key)) return null;
  const parts = key.split("/");
  if (parts.length !== 4) return null;
  if (parts[0] !== MEDIA_ROOT || parts[1] !== userId) return null;
  if (parts[2] !== "photo" && parts[2] !== "video") return null;
  return parts[2];
}

export function isOwnedMediaKey(
  key: string,
  userId: string,
  kind: UploadKind,
): boolean {
  if (!isSafeMediaKey(key)) return false;
  const parts = key.split("/");
  if (parts.length !== 4) return false;
  if (parts[0] !== MEDIA_ROOT || parts[1] !== userId) return false;
  if (parts[2] !== kind) return false;

  const extension = parts[3].split(".").pop()?.toLowerCase() || "";
  if (!ALLOWED_EXTENSIONS[kind].includes(extension)) return false;
  return /^[a-z0-9][a-z0-9-]*\.[a-z0-9]+$/i.test(parts[3]);
}

export function isSafeMediaKey(key: string): boolean {
  if (!key || key.length > 300) return false;
  if (key.includes("..") || key.includes("\\") || key.includes("\0")) {
    return false;
  }
  return /^[a-zA-Z0-9/._-]+$/.test(key);
}
