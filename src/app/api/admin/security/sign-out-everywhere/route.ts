import { assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { signOutEverywhere } from "@/server/services/admin-two-factor-service";

export const dynamic = "force-dynamic";

/** Ends every login of the signed-in admin, this one included (D080). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("overview.view");
    await signOutEverywhere(admin.id);
    return jsonOk({ message: "Signed out everywhere." });
  } catch (error) {
    return handleApiError(error);
  }
}
