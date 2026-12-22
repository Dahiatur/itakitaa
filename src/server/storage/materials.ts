import {
  MATERIAL_LINK_SECONDS,
  MATERIAL_MAX_BYTES,
  MATERIAL_ROOT,
} from "@/lib/materials";
import { ApiError } from "@/lib/api";
import { getR2PrivateBucket } from "@/lib/env";
import { requireStorageDriver, storageDriver } from "@/server/storage";
import { readLocalObject, writeLocalObject } from "@/server/storage/local";
import { buildR2SignedPutUrl, buildR2SignedGetUrl } from "@/server/storage/r2";

/**
 * Storage for class materials (D067). Uploads go straight from the browser to
 * R2 with a presigned PUT (Vercel functions can't take 20 MB bodies). Files live
 * in a private bucket and are downloaded through short-lived signed links.
 */

export type MaterialUploadTicket = {
  mode: "local" | "r2";
  uploadUrl: string;
  key: string;
  /** Headers to send with an R2 PUT; empty for local uploads. */
  headers: Record<string, string>;
};

function privateBucket(): string {
  const bucket = getR2PrivateBucket();
  if (!bucket) {
    throw new ApiError(
      "STORAGE_UNAVAILABLE",
      "File sharing is paused for a little while. Please try again later.",
      503,
    );
  }
  return bucket;
}

export function materialUploadTicket(input: {
  key: string;
  contentType: string;
  size: number;
  localUploadUrl: string;
}): MaterialUploadTicket {
  if (requireStorageDriver() === "r2") {
    const signed = buildR2SignedPutUrl({
      bucket: privateBucket(),
      key: input.key,
      contentType: input.contentType,
      size: input.size,
    });
    return { mode: "r2", key: input.key, ...signed };
  }
  return { mode: "local", uploadUrl: input.localUploadUrl, key: input.key, headers: {} };
}

/** Reads an uploaded file back so the server can check and scan it. */
export async function readMaterialObject(key: string): Promise<Uint8Array | null> {
  if (requireStorageDriver() !== "r2") {
    const data = await readLocalObject(key);
    return data ? new Uint8Array(data) : null;
  }

  const response = await fetch(
    buildR2SignedGetUrl({ bucket: privateBucket(), key, expiresInSeconds: 60 }),
    { cache: "no-store" },
  );
  if (!response.ok) return null;
  const length = Number(response.headers.get("content-length") || 0);
  if (length > MATERIAL_MAX_BYTES) return null;
  return new Uint8Array(await response.arrayBuffer());
}

export async function writeLocalMaterial(key: string, data: Uint8Array) {
  if (storageDriver() !== "local" || !key.startsWith(`${MATERIAL_ROOT}/`)) {
    throw new Error("Local material uploads only work in development.");
  }
  await writeLocalObject(key, Buffer.from(data));
}

/**
 * Where to send someone who is allowed to download the file: a signed R2
 * link in production, or null in development (the route streams it).
 */
export function materialDownloadUrl(key: string, fileName: string): string | null {
  if (requireStorageDriver() !== "r2") return null;
  return buildR2SignedGetUrl({
    bucket: privateBucket(),
    key,
    expiresInSeconds: MATERIAL_LINK_SECONDS,
    downloadName: fileName,
  });
}
