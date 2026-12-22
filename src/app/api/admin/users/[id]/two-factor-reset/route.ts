import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { twoFactorResetSchema } from "@/lib/validation/admin";
import { resetTwoFactorFor } from "@/server/services/admin-two-factor-service";

export const dynamic = "force-dynamic";

/** An owner resets another admin's two-factor login (D080). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("security.manage");
    const input = twoFactorResetSchema.parse(await readJson(request));
    return jsonOk(await resetTwoFactorFor(admin.id, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
