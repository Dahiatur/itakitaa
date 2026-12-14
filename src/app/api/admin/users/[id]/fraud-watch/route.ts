import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { fraudWatchSchema } from "@/lib/validation/admin";
import { setFraudWatch } from "@/server/services/people-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("safety.manage");
    const input = fraudWatchSchema.parse(await readJson(request));
    return jsonOk(await setFraudWatch(admin.id, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
