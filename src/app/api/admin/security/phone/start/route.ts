import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { adminCodeSchema } from "@/lib/validation/admin";
import { startPhoneChange } from "@/server/services/admin-two-factor-service";

export const dynamic = "force-dynamic";

/** Moving to a new phone, step one: a code from the old phone, then a new QR (D080). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("overview.view");
    const { code } = adminCodeSchema.parse(await readJson(request));
    const details = await startPhoneChange(admin.id, code);
    return jsonOk({ qrDataUrl: details.qrDataUrl, secretForTyping: details.secretForTyping });
  } catch (error) {
    return handleApiError(error);
  }
}
