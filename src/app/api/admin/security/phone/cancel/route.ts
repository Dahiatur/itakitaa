import { assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { cancelPhoneChange } from "@/server/services/admin-two-factor-service";

export const dynamic = "force-dynamic";

/** Drops a phone change that was started but not confirmed (D080). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("overview.view");
    await cancelPhoneChange(admin.id);
    return jsonOk({ message: "Phone change cancelled. Your current phone still works." });
  } catch (error) {
    return handleApiError(error);
  }
}
