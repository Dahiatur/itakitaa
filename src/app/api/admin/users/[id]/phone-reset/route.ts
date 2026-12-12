import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { phoneResetSchema } from "@/lib/validation/admin";
import { resetPhoneVerification } from "@/server/services/people-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("users.manage");
    const { reason } = phoneResetSchema.parse(await readJson(request));
    return jsonOk(await resetPhoneVerification(admin.id, id, reason));
  } catch (error) {
    return handleApiError(error);
  }
}
