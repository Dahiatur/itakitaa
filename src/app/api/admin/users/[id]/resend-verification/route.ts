import { assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { adminResendVerification } from "@/server/services/people-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("users.manage");
    return jsonOk(await adminResendVerification(admin.id, id));
  } catch (error) {
    return handleApiError(error);
  }
}
