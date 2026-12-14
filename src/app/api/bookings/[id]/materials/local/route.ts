import { ApiError, assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { getStorageDriverName } from "@/lib/env";
import { MATERIAL_MAX_BYTES, isOwnedMaterialKey } from "@/lib/materials";
import { writeLocalMaterial } from "@/server/storage/materials";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Development only: stands in for the direct R2 upload (D067). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    if (getStorageDriverName() !== "local") {
      throw new ApiError("NOT_FOUND", "Not found.", 404);
    }
    const user = await requireVerifiedUser();
    const form = await request.formData();
    const key = String(form.get("key") || "");
    const file = form.get("file");
    if (!(file instanceof File) || !isOwnedMaterialKey(key, user.id)) {
      throw new ApiError("INVALID_UPLOAD", "We didn't receive that file. Please choose it again.", 400);
    }
    if (file.size > MATERIAL_MAX_BYTES) {
      throw new ApiError("INVALID_UPLOAD", "That file is too large.", 413);
    }
    await writeLocalMaterial(key, new Uint8Array(await file.arrayBuffer()));
    return jsonOk({ key });
  } catch (error) {
    return handleApiError(error);
  }
}
