import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { adminInviteSchema } from "@/lib/validation/admin";
import { sendAdminInvite } from "@/server/services/admin-team-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("team.manage");
    const input = adminInviteSchema.parse(await readJson(request));
    return jsonOk(await sendAdminInvite(admin.id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
