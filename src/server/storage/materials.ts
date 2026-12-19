import {
  MATERIAL_LINK_SECONDS,
  MATERIAL_MAX_BYTES,
  MATERIAL_ROOT,
} from "@/lib/materials";
import { requireStorageDriver, storageDriver } from "@/server/storage";
import { readLocalObject, writeLocalObject } from "@/server/storage/local";
import { buildR2PostPolicy, buildR2SignedGetUrl } from "@/server/storage/r2";

/**
 * Storage for class materials (D067). Uploads go straight from the browser to
 * R2 with a signed POST policy (Vercel functions can't take 20 MB bodies).
 * Downloads are short-lived signed links; the public media URL is never used.
 */

export type MaterialUploadTicket = {
  mode: "local" | "r2";
  uploadUrl: string;
  key: string;
  fields: Record<string, string>;
};

export function materialUploadTicket(input: {
  key: string;
  contentType: string;
  localUploadUrl: string;
}): MaterialUploadTicket {
  if (requireStorageDriver() === "r2") {
    const policy = buildR2PostPolicy({
      key: input.key,
      kind: "video",
      contentType: input.contentType,
      maxBytes: MATERIAL_MAX_BYTES,
    });
    return {
      mode: "r2",
      uploadUrl: policy.uploadUrl,
      key: input.key,
      fields: policy.fields,
    };
  }
  return { mode: "local", uploadUrl: input.localUploadUrl, key: input.key, fields: {} };
}

/** Reads an uploaded file back so the server can check and scan it. */
export async function readMaterialObject(key: string): Promise<Uint8Array | null> {
  if (requireStorageDriver() !== "r2") {
    const data = await readLocalObject(key);
    return data ? new Uint8Array(data) : null;
  }

  const response = await fetch(
    buildR2SignedGetUrl({ key, expiresInSeconds: 60 }),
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
    key,
    expiresInSeconds: MATERIAL_LINK_SECONDS,
    downloadName: fileName,
  });
}
