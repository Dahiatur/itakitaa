import { getStorageDriverName } from "@/lib/env";
import { MATERIAL_ROOT } from "@/lib/materials";
import { isSafeMediaKey } from "@/lib/upload-rules";
import { readLocalObject } from "@/server/storage/local";
import { contentTypeForKey } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Development-only media server for the local disk driver. Production must use
 * R2, so this route simply 404s when the driver is not local.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key: keyParts } = await params;
  if (getStorageDriverName() !== "local") {
    return new Response("Not found", { status: 404 });
  }

  const key = (keyParts || []).join("/");
  // Class materials are private and go through their own checked route.
  if (!isSafeMediaKey(key) || key.startsWith(`${MATERIAL_ROOT}/`)) {
    return new Response("Not found", { status: 404 });
  }

  const data = await readLocalObject(key);
  if (!data) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(data), {
    status: 200,
    headers: {
      "Content-Type": contentTypeForKey(key),
      "Content-Length": String(data.length),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
