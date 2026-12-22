import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { adminCodeSchema } from "@/lib/validation/admin";
import { confirmPhoneChange } from "@/server/services/admin-two-factor-service";

export const dynamic = "force-dynamic";

/** Moving to a new phone, step two: a code from the new phone swaps it in (D080). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("overview.view");
    const { code } = adminCodeSchema.parse(await readJson(request));
    return jsonOk(await confirmPhoneChange(admin.id, code));
  } catch (error) {
    return handleApiError(error);
  }
}
