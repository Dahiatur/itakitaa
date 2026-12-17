/**
 * Class materials (D067): files a tutor shares with the students of one
 * booking or group class. Pure rules, shared by the browser and the server.
 */
import { MEGABYTE } from "@/lib/upload-rules";

export const MATERIAL_MAX_BYTES = 20 * MEGABYTE;
export const MATERIAL_MAX_MEGABYTES = 20;
/** Files a session (or a whole group class) can hold at once. */
export const MATERIALS_PER_SESSION = 10;
/** How long a download link stays valid. */
export const MATERIAL_LINK_SECONDS = 5 * 60;

export const MATERIAL_ROOT = "class-materials";

type MaterialType = {
  extension: string;
  label: string;
  /** Text can be read out of the file and checked for contact details. */
  scannable: boolean;
};

export const MATERIAL_TYPES: Record<string, MaterialType> = {
  "application/pdf": { extension: "pdf", label: "PDF", scannable: true },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": {
    extension: "pptx",
    label: "PowerPoint",
    scannable: true,
  },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    extension: "docx",
    label: "Word",
    scannable: true,
  },
  "image/jpeg": { extension: "jpg", label: "Image", scannable: false },
  "image/png": { extension: "png", label: "Image", scannable: false },
  "image/webp": { extension: "webp", label: "Image", scannable: false },
};

/** For the file picker's `accept` attribute. */
export const MATERIAL_ACCEPT = [
  ...Object.keys(MATERIAL_TYPES),
  ".pdf",
  ".pptx",
  ".docx",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
].join(",");

const EXTENSION_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Browsers on some phones send an empty or generic type for Office files, so
 * fall back to the file name's extension.
 */
export function materialContentType(input: {
  type?: string | null;
  name?: string | null;
}): string | null {
  const type = (input.type || "").toLowerCase().trim();
  if (type in MATERIAL_TYPES) return type;
  const extension = (input.name || "").split(".").pop()?.toLowerCase() || "";
  return EXTENSION_TYPES[extension] ?? null;
}

/** A plain-language problem, or null when the file can be uploaded. */
export function validateMaterial(input: {
  type?: string | null;
  name?: string | null;
  size?: number | null;
}): string | null {
  const contentType = materialContentType(input);
  if (!contentType) {
    return "Please upload a PDF, PowerPoint (.pptx), Word (.docx) or image (JPG, PNG, WebP).";
  }
  const size = typeof input.size === "number" ? input.size : 0;
  if (!size) return "That file looks empty. Please choose another one.";
  if (size > MATERIAL_MAX_BYTES) {
    return `That file is too large. Please keep it under ${MATERIAL_MAX_MEGABYTES} MB.`;
  }
  return null;
}

/** Keeps the name readable but safe to show and to put in a download header. */
export function cleanMaterialFileName(name: string, contentType: string): string {
  const extension = MATERIAL_TYPES[contentType]?.extension ?? "file";
  const base = name
    .replace(/\.[^.]+$/, "")
    .normalize("NFKC")
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${base || "class-material"}.${extension}`;
}

export function buildMaterialKey(input: {
  tutorUserId: string;
  id: string;
  contentType: string;
}): string {
  const extension = MATERIAL_TYPES[input.contentType]?.extension;
  if (!extension) throw new Error("Unsupported material type.");
  return `${MATERIAL_ROOT}/${input.tutorUserId}/${input.id}.${extension}`;
}

export function isOwnedMaterialKey(key: string, tutorUserId: string): boolean {
  const parts = key.split("/");
  return (
    parts.length === 3 &&
    parts[0] === MATERIAL_ROOT &&
    parts[1] === tutorUserId &&
    /^[a-f0-9-]{36}\.(pdf|pptx|docx|jpg|png|webp)$/.test(parts[2])
  );
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MEGABYTE) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / MEGABYTE).toFixed(1)} MB`;
}

/** Bookings whose people can see and add materials. */
export const MATERIAL_BOOKING_STATUSES = [
  "CONFIRMED",
  "COMPLETION_PENDING",
  "COMPLETED",
  "DISPUTED",
] as const;

export function bookingAllowsMaterials(status: string): boolean {
  return (MATERIAL_BOOKING_STATUSES as readonly string[]).includes(status);
}
