import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { readLocalObject } from "@/server/storage/local";
import { materialDownloadUrl } from "@/server/storage/materials";
import {
  getMaterialForDownload,
  removeMaterial,
} from "@/server/services/materials-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string; materialId: string }> };

/**
 * Checks who is asking, then sends them to a link that works for five
 * minutes. The file's storage address is never shown on a page (D067).
 */
export async function GET(_request: Request, { params }: Params) {
  const { id, materialId } = await params;
  try {
    const user = await requireVerifiedUser();
    const material = await getMaterialForDownload({
      bookingId: id,
      materialId,
      user,
    });

    const signed = materialDownloadUrl(material.key, material.fileName);
    if (signed) {
      return NextResponse.redirect(signed, {
        status: 303,
        headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
      });
    }

    const data = await readLocalObject(material.key);
    if (!data) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": material.contentType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(material.fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const { id, materialId } = await params;
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();
    await removeMaterial({ bookingId: id, materialId, userId: user.id });
    return jsonOk({ removed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
