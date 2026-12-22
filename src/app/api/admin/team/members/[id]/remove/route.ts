import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { adminRemoveSchema } from "@/lib/validation/admin";
import { removeAdmin } from "@/server/services/admin-team-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("team.manage");
    const input = adminRemoveSchema.parse(await readJson(request));
    return jsonOk(await removeAdmin(admin.id, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
