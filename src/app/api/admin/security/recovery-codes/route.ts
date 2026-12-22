import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { adminCodeSchema } from "@/lib/validation/admin";
import { regenerateRecoveryCodes } from "@/server/services/admin-two-factor-service";

export const dynamic = "force-dynamic";

/** New recovery codes for the signed-in admin (D080). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("overview.view");
    const { code } = adminCodeSchema.parse(await readJson(request));
    return jsonOk(await regenerateRecoveryCodes(admin.id, code));
  } catch (error) {
    return handleApiError(error);
  }
}
