import { assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { revokeAdminInvite } from "@/server/services/admin-team-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("team.manage");
    return jsonOk(await revokeAdminInvite(admin.id, id));
  } catch (error) {
    return handleApiError(error);
  }
}
